-- Blocco 3: provenienza (lotto e fornitore) delle righe preparate. Solo tracciabilità: mai stock_lots né inventory_movements.
CREATE TABLE public.order_preparation_line_lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  order_id uuid NOT NULL REFERENCES public.purchase_orders(id),
  item_id uuid REFERENCES public.purchase_order_items(id),
  added_line_id uuid REFERENCES public.order_preparation_added_lines(id),
  stock_lot_id uuid REFERENCES public.stock_lots(id),
  quantity numeric CHECK (quantity IS NULL OR (quantity > 0 AND quantity < 'Infinity'::numeric)),
  unit_code text,
  supplier_record_id uuid REFERENCES public.supplier_records(id),
  supplier_name text,
  lot_code text,
  producer_name text,
  producer_lot_code text,
  is_proposed boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT preparation_line_lots_one_line CHECK ((item_id IS NULL) <> (added_line_id IS NULL)),
  CONSTRAINT preparation_line_lots_some_origin CHECK (stock_lot_id IS NOT NULL OR supplier_record_id IS NOT NULL OR nullif(btrim(supplier_name),'') IS NOT NULL OR nullif(btrim(lot_code),'') IS NOT NULL)
);
CREATE INDEX order_preparation_line_lots_company_idx ON public.order_preparation_line_lots(company_id);
CREATE INDEX order_preparation_line_lots_order_idx ON public.order_preparation_line_lots(order_id);
CREATE INDEX order_preparation_line_lots_item_idx ON public.order_preparation_line_lots(item_id);
CREATE INDEX order_preparation_line_lots_added_idx ON public.order_preparation_line_lots(added_line_id);
CREATE INDEX order_preparation_line_lots_lot_idx ON public.order_preparation_line_lots(stock_lot_id);
CREATE INDEX order_preparation_line_lots_supplier_idx ON public.order_preparation_line_lots(supplier_record_id);
GRANT SELECT ON public.order_preparation_line_lots TO authenticated;
GRANT ALL ON public.order_preparation_line_lots TO service_role;
ALTER TABLE public.order_preparation_line_lots ENABLE ROW LEVEL SECURITY;
CREATE POLICY preparation_line_lots_read ON public.order_preparation_line_lots FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));

-- Riga di preparazione → azienda che prepara, prodotto del fornitore e unità. NULL se la riga non è dell'ordine.
CREATE FUNCTION public._preparation_line_origin_context(_order_id uuid, _line_id uuid, _added boolean)
RETURNS TABLE(found boolean, product_id uuid, unit_code text, state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT true, al.product_id, coalesce(al.prepared_unit_code, al.unit_code), al.state
    FROM public.order_preparation_added_lines al
   WHERE coalesce(_added,false) AND al.id=_line_id AND al.order_id=_order_id AND al.removed_at IS NULL
  UNION ALL
  SELECT true, l.b2b_item_id, coalesce(pl.unit_code, nullif(btrim(i.purchase_unit_code),'')), coalesce(pl.state,'pending')
    FROM public.purchase_order_items i
    LEFT JOIN public.product_supplier_links l ON l.id=i.product_supplier_link_id
    LEFT JOIN public.order_preparation_lines pl ON pl.item_id=i.id
   WHERE NOT coalesce(_added,false) AND i.id=_line_id AND i.order_id=_order_id;
$$;
REVOKE ALL ON FUNCTION public._preparation_line_origin_context(uuid,uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._preparation_line_origin_context(uuid,uuid,boolean) TO service_role;

CREATE FUNCTION public._preparation_line_lots_json(_line_id uuid, _added boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('lotId',x.stock_lot_id,'supplierId',x.supplier_record_id,'supplierName',x.supplier_name,'code',x.lot_code,
           'producer',x.producer_name,'producerLotCode',x.producer_lot_code,'quantity',x.quantity,'unit',x.unit_code,'proposed',x.is_proposed) ORDER BY x.created_at, x.id),'[]'::jsonb)
    FROM public.order_preparation_line_lots x
   WHERE CASE WHEN coalesce(_added,false) THEN x.added_line_id=_line_id ELSE x.item_id=_line_id END;
$$;
REVOKE ALL ON FUNCTION public._preparation_line_lots_json(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._preparation_line_lots_json(uuid,boolean) TO service_role;

-- Scelta a mano: sostituisce la provenienza della riga. Tutti i controlli prima della prima scrittura.
CREATE FUNCTION public.save_preparation_line_lots(_order_id uuid, _line_id uuid, _added boolean, _lots jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; o public.purchase_orders; ctx record; e jsonb; lot public.stock_lots; sup_id uuid; sup_name text; code text; q numeric; rows jsonb := '[]'::jsonb; before jsonb; after jsonb; n int;
BEGIN
  c := public.order_supplier_company(_order_id);
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
  IF o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
  SELECT * INTO ctx FROM public._preparation_line_origin_context(_order_id,_line_id,_added);
  IF ctx.found IS NOT TRUE THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  IF _lots IS NULL OR jsonb_typeof(_lots) <> 'array' THEN RAISE EXCEPTION 'PREP_INVALID_ORIGIN'; END IF;
  n := jsonb_array_length(_lots);
  IF n > 8 THEN RAISE EXCEPTION 'PREP_INVALID_ORIGIN'; END IF;
  FOR e IN SELECT * FROM jsonb_array_elements(_lots) LOOP
    IF jsonb_typeof(e) <> 'object' THEN RAISE EXCEPTION 'PREP_INVALID_ORIGIN'; END IF;
    lot := NULL; sup_id := NULL;
    sup_name := nullif(btrim(e->>'supplierName'),''); code := nullif(btrim(e->>'code'),'');
    q := (e->>'quantity')::numeric;
    IF q IS NOT NULL AND (q <= 0 OR q >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
    IF length(coalesce(sup_name,'')) > 80 OR length(coalesce(code,'')) > 40 THEN RAISE EXCEPTION 'PREP_INVALID_ORIGIN'; END IF;
    IF nullif(e->>'lotId','') IS NOT NULL THEN
      SELECT * INTO lot FROM public.stock_lots s WHERE s.id=(e->>'lotId')::uuid AND s.company_id=c;
      IF lot.id IS NULL OR (ctx.product_id IS NOT NULL AND lot.product_id <> ctx.product_id) THEN RAISE EXCEPTION 'PREP_INVALID_LOT'; END IF;
      sup_id := lot.supplier_record_id; code := lot.internal_code;
      SELECT r.legal_name INTO sup_name FROM public.supplier_records r WHERE r.id=lot.supplier_record_id;
    ELSIF nullif(e->>'supplierId','') IS NOT NULL THEN
      SELECT r.id, r.legal_name INTO sup_id, sup_name FROM public.supplier_records r WHERE r.id=(e->>'supplierId')::uuid AND r.buyer_company_id=c;
      IF sup_id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_ORIGIN'; END IF;
    END IF;
    IF lot.id IS NULL AND sup_id IS NULL AND sup_name IS NULL AND code IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_ORIGIN'; END IF;
    rows := rows || jsonb_build_object('lot',lot.id,'sup',sup_id,'name',sup_name,'code',code,'prod',lot.producer_name,'plot',lot.producer_lot_code,'q',q);
  END LOOP;
  before := public._preparation_line_lots_json(_line_id,_added);
  -- Prima scrittura: da qui in poi solo eccezioni.
  INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT (order_id) DO NOTHING;
  DELETE FROM public.order_preparation_line_lots x WHERE CASE WHEN coalesce(_added,false) THEN x.added_line_id=_line_id ELSE x.item_id=_line_id END;
  INSERT INTO public.order_preparation_line_lots(company_id,order_id,item_id,added_line_id,stock_lot_id,quantity,unit_code,supplier_record_id,supplier_name,lot_code,producer_name,producer_lot_code,is_proposed,created_by,created_at)
  SELECT c,o.id,CASE WHEN coalesce(_added,false) THEN NULL ELSE _line_id END,CASE WHEN coalesce(_added,false) THEN _line_id END,
         (r.v->>'lot')::uuid,(r.v->>'q')::numeric,ctx.unit_code,(r.v->>'sup')::uuid,r.v->>'name',r.v->>'code',r.v->>'prod',r.v->>'plot',false,auth.uid(),now() + (r.ord * interval '1 microsecond')
    FROM jsonb_array_elements(rows) WITH ORDINALITY AS r(v,ord);
  after := public._preparation_line_lots_json(_line_id,_added);
  INSERT INTO public.order_preparation_events(order_id,company_id,item_id,added_line_id,action,actor_user_id,assigned_member_id,before_data,after_data)
  VALUES(o.id,c,CASE WHEN coalesce(_added,false) THEN NULL ELSE _line_id END,CASE WHEN coalesce(_added,false) THEN _line_id END,'lots',auth.uid(),NULL,jsonb_build_object('lots',before),jsonb_build_object('lots',after));
  RETURN jsonb_build_object('ok',true,'count',n);
END $$;
REVOKE ALL ON FUNCTION public.save_preparation_line_lots(uuid,uuid,boolean,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_preparation_line_lots(uuid,uuid,boolean,jsonb) TO authenticated, service_role;

-- Proposta automatica alla conferma del peso: solo se nessuno ha mai scelto e c'è un lotto disponibile. Mai un errore che blocchi.
CREATE FUNCTION public.propose_preparation_line_lot(_order_id uuid, _line_id uuid, _added boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; o public.purchase_orders; ctx record; lot public.stock_lots; sup_name text; after jsonb;
BEGIN
  c := public.order_supplier_company(_order_id);
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
  IF o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RETURN jsonb_build_object('proposed',false); END IF;
  SELECT * INTO ctx FROM public._preparation_line_origin_context(_order_id,_line_id,_added);
  IF ctx.found IS NOT TRUE OR ctx.product_id IS NULL OR ctx.state <> 'confirmed' THEN RETURN jsonb_build_object('proposed',false); END IF;
  IF EXISTS (SELECT 1 FROM public.order_preparation_line_lots x WHERE CASE WHEN coalesce(_added,false) THEN x.added_line_id=_line_id ELSE x.item_id=_line_id END)
     OR EXISTS (SELECT 1 FROM public.order_preparation_events ev WHERE ev.order_id=_order_id AND ev.action='lots' AND CASE WHEN coalesce(_added,false) THEN ev.added_line_id=_line_id ELSE ev.item_id=_line_id END)
  THEN RETURN jsonb_build_object('proposed',false); END IF;
  SELECT * INTO lot FROM public.stock_lots s WHERE s.company_id=c AND s.product_id=ctx.product_id AND s.status='disponibile' ORDER BY s.entered_at, s.id LIMIT 1;
  IF lot.id IS NULL THEN RETURN jsonb_build_object('proposed',false); END IF;
  SELECT r.legal_name INTO sup_name FROM public.supplier_records r WHERE r.id=lot.supplier_record_id;
  INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT (order_id) DO NOTHING;
  INSERT INTO public.order_preparation_line_lots(company_id,order_id,item_id,added_line_id,stock_lot_id,quantity,unit_code,supplier_record_id,supplier_name,lot_code,producer_name,producer_lot_code,is_proposed,created_by)
  VALUES(c,o.id,CASE WHEN coalesce(_added,false) THEN NULL ELSE _line_id END,CASE WHEN coalesce(_added,false) THEN _line_id END,lot.id,NULL,ctx.unit_code,lot.supplier_record_id,sup_name,lot.internal_code,lot.producer_name,lot.producer_lot_code,true,auth.uid());
  after := public._preparation_line_lots_json(_line_id,_added);
  INSERT INTO public.order_preparation_events(order_id,company_id,item_id,added_line_id,action,actor_user_id,assigned_member_id,before_data,after_data)
  VALUES(o.id,c,CASE WHEN coalesce(_added,false) THEN NULL ELSE _line_id END,CASE WHEN coalesce(_added,false) THEN _line_id END,'lots_auto',auth.uid(),NULL,jsonb_build_object('lots','[]'::jsonb),jsonb_build_object('lots',after));
  RETURN jsonb_build_object('proposed',true);
END $$;
REVOKE ALL ON FUNCTION public.propose_preparation_line_lot(uuid,uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.propose_preparation_line_lot(uuid,uuid,boolean) TO authenticated, service_role;

-- Lettura per il popup: provenienze salvate, lotti disponibili e fornitori. Se fallisce, la Preparazione funziona come prima.
CREATE FUNCTION public.preparation_lot_bundle(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  SELECT company_id INTO c FROM public.company_members WHERE id=_member_id AND user_id=auth.uid() AND status='attivo';
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  RETURN (
    WITH open_orders AS (
      SELECT o.id FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id=o.relation_id
       WHERE r.seller_company_id=c AND r.status='attivo' AND o.sent_at IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')),
    prods AS (
      SELECT DISTINCT l.b2b_item_id AS pid FROM public.purchase_order_items i JOIN open_orders oo ON oo.id=i.order_id
        JOIN public.product_supplier_links l ON l.id=i.product_supplier_link_id WHERE l.b2b_item_id IS NOT NULL
      UNION
      SELECT DISTINCT al.product_id FROM public.order_preparation_added_lines al JOIN open_orders oo ON oo.id=al.order_id WHERE al.removed_at IS NULL)
    SELECT jsonb_build_object(
      'lines',coalesce((SELECT jsonb_object_agg(g.line_id, public._preparation_line_lots_json(g.line_id,g.added)) FROM (
          SELECT DISTINCT coalesce(x.item_id,x.added_line_id) AS line_id, x.added_line_id IS NOT NULL AS added
            FROM public.order_preparation_line_lots x JOIN open_orders oo ON oo.id=x.order_id WHERE x.company_id=c) g),'{}'::jsonb),
      'lots',coalesce((SELECT jsonb_object_agg(p.pid, p.lots) FROM (
          SELECT pr.pid, jsonb_agg(jsonb_build_object('id',s.id,'supplierId',s.supplier_record_id,'supplierName',r.legal_name,'code',s.internal_code,
                   'producer',s.producer_name,'producerLotCode',s.producer_lot_code,'enteredAt',s.entered_at) ORDER BY s.entered_at, s.id) AS lots
            FROM prods pr JOIN public.stock_lots s ON s.product_id=pr.pid AND s.company_id=c AND s.status='disponibile'
            LEFT JOIN public.supplier_records r ON r.id=s.supplier_record_id GROUP BY pr.pid) p),'{}'::jsonb),
      'suppliers',coalesce((SELECT jsonb_object_agg(p.pid, p.list) FROM (
          SELECT q.pid, jsonb_agg(jsonb_build_object('id',q.id,'name',q.name) ORDER BY lower(q.name), q.id) AS list FROM (
            SELECT DISTINCT pr.pid, r.id, r.legal_name AS name FROM prods pr JOIN public.stock_lots s ON s.product_id=pr.pid AND s.company_id=c
              JOIN public.supplier_records r ON r.id=s.supplier_record_id
            UNION
            SELECT DISTINCT pr.pid, r.id, r.legal_name FROM prods pr JOIN public.product_supplier_links k ON k.product_id=pr.pid AND k.company_id=c AND k.is_active
              JOIN public.supplier_records r ON r.id=k.supplier_record_id
             WHERE NOT EXISTS (SELECT 1 FROM public.stock_lots s2 WHERE s2.product_id=pr.pid AND s2.company_id=c AND s2.supplier_record_id IS NOT NULL)) q GROUP BY q.pid) p),'{}'::jsonb),
      'allSuppliers',coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'name',t.legal_name) ORDER BY lower(t.legal_name), t.id) FROM (
          SELECT r.id, r.legal_name FROM public.supplier_records r WHERE r.buyer_company_id=c AND r.status='attivo' ORDER BY lower(r.legal_name), r.id LIMIT 3000) t),'[]'::jsonb)));
END $$;
REVOKE ALL ON FUNCTION public.preparation_lot_bundle(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_lot_bundle(uuid) TO authenticated, service_role;