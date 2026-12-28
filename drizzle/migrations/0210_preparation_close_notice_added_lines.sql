-- Preparazione: avviso riepilogativo alla chiusura e articoli aggiunti dal fornitore. Solo aggiunte; scarico Danea invariato.
ALTER TABLE public.order_preparation_lines ADD COLUMN IF NOT EXISTS close_reason text, ADD COLUMN IF NOT EXISTS close_reason_text text;
ALTER TABLE public.order_preparation_lines ADD CONSTRAINT order_preparation_lines_close_reason_check CHECK (close_reason IS NULL OR close_reason IN ('finito_oggi','non_disponibile','arriva_domani','sostituito','altro'));
ALTER TABLE public.order_preparations ADD COLUMN IF NOT EXISTS customer_message text, ADD COLUMN IF NOT EXISTS customer_notified_at timestamptz;

CREATE TABLE public.order_preparation_added_lines (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL REFERENCES public.purchase_orders(id),
 company_id uuid NOT NULL REFERENCES public.companies(id),
 product_id uuid NOT NULL REFERENCES public.products(id),
 product_name text NOT NULL,
 product_code text,
 requested_quantity numeric NOT NULL CHECK (requested_quantity > 0 AND requested_quantity < 'Infinity'::numeric),
 unit_id uuid,
 unit_code text NOT NULL,
 price_unit_code text,
 prepared_unit_code text,
 prepared_quantity numeric CHECK (prepared_quantity IS NULL OR (prepared_quantity > 0 AND prepared_quantity < 'Infinity'::numeric)),
 effective_weight_kg numeric CHECK (effective_weight_kg IS NULL OR (effective_weight_kg > 0 AND effective_weight_kg < 'Infinity'::numeric)),
 state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','confirmed','missing')),
 outcome text CHECK (outcome IN ('finished','resume','replace')),
 preparer_note text,
 customer_notified_at timestamptz,
 close_reason text CHECK (close_reason IS NULL OR close_reason IN ('finito_oggi','non_disponibile','arriva_domani','sostituito','altro')),
 close_reason_text text,
 version integer NOT NULL DEFAULT 0,
 confirmed_by uuid,
 confirmed_at timestamptz,
 added_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 removed_at timestamptz,
 removed_by uuid,
 CHECK (state <> 'confirmed' OR prepared_quantity IS NOT NULL),
 CHECK (state <> 'missing' OR (prepared_quantity IS NULL AND effective_weight_kg IS NULL))
);
COMMENT ON TABLE public.order_preparation_added_lines IS 'Articoli aggiunti dal fornitore in Preparazione: separati da purchase_order_items, non entrano nello scarico Danea.';
CREATE INDEX preparation_added_lines_order ON public.order_preparation_added_lines(order_id);
CREATE INDEX preparation_added_lines_company ON public.order_preparation_added_lines(company_id);
CREATE INDEX preparation_added_lines_product ON public.order_preparation_added_lines(product_id);
GRANT SELECT ON public.order_preparation_added_lines TO authenticated;
GRANT ALL ON public.order_preparation_added_lines TO service_role;
ALTER TABLE public.order_preparation_added_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY preparation_added_lines_read ON public.order_preparation_added_lines FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));

ALTER TABLE public.order_preparation_events ADD COLUMN IF NOT EXISTS added_line_id uuid REFERENCES public.order_preparation_added_lines(id);
CREATE INDEX preparation_events_added_line ON public.order_preparation_events(added_line_id);

CREATE FUNCTION public.preparation_added_line_complete(_l public.order_preparation_added_lines) RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(CASE WHEN _l.outcome IN ('resume','replace') THEN false WHEN _l.outcome='finished' OR _l.state='missing' THEN true WHEN _l.state IS DISTINCT FROM 'confirmed' THEN false
  WHEN public.preparation_field_mode(_l.unit_code,_l.price_unit_code)='sale-unit' THEN _l.prepared_quantity IS NOT NULL
  ELSE _l.prepared_quantity IS NOT NULL AND _l.prepared_quantity>=_l.requested_quantity AND (public.preparation_field_mode(_l.unit_code,_l.price_unit_code)<>'count-weight' OR _l.effective_weight_kg IS NOT NULL) END,false) $$;
REVOKE ALL ON FUNCTION public.preparation_added_line_complete(public.order_preparation_added_lines) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_added_line_complete(public.order_preparation_added_lines) TO authenticated, service_role;

CREATE FUNCTION public.preparation_catalog_search(_order_id uuid,_query text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; q text := lower(btrim(coalesce(_query,'')));
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',x.id,'name',x.description,'code',x.code,'unit',nullif(btrim(x.danea_um),'')) ORDER BY lower(x.description),x.id)
  FROM (SELECT pr.id,pr.description,pr.code,pr.danea_um FROM public.products pr WHERE pr.company_id=c AND pr.publish_status='pubblicato'
         AND (q='' OR position(q in lower(coalesce(pr.description,'')))>0 OR position(q in lower(coalesce(pr.code,'')))>0)
        ORDER BY lower(pr.description),pr.id LIMIT 30) x),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.preparation_catalog_search(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_catalog_search(uuid,text) TO authenticated, service_role;

CREATE FUNCTION public.manage_preparation_added_line(_order_id uuid,_action text,_source_signature text,_line_id uuid,_line_version integer,_product_id uuid,_quantity numeric,_weight_kg numeric,_unit_code text,_preparer_note text,_notify_customer boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; o public.purchase_orders; p public.order_preparations; pr public.products; a public.order_preparation_added_lines; old_data jsonb; new_data jsonb; q numeric; w numeric; st text; outcome_value text; prev jsonb; u_id uuid; u_code text; found_code text; was_notified boolean;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.supplier_customer_relations r WHERE r.id=o.relation_id AND r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 IF o.danea_exported_at IS NOT NULL OR o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
 IF public.preparation_order_signature(o.id) IS DISTINCT FROM _source_signature THEN RAISE EXCEPTION 'PREP_SOURCE_CHANGED'; END IF;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 IF p.ready_at IS NOT NULL THEN RAISE EXCEPTION 'PREP_READY'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo') THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action NOT IN ('create','remove','confirm','missing','unlock','correct','add','restore','finish','resume','replace','note') THEN RAISE EXCEPTION 'PREP_INVALID_ACTION'; END IF;
 IF _quantity IS NOT NULL AND (_quantity <= 0 OR _quantity >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF _weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF length(coalesce(_preparer_note,'')) > 2000 THEN RAISE EXCEPTION 'PREP_INVALID_NOTE'; END IF;
 IF _action='create' THEN
  SELECT * INTO pr FROM public.products WHERE id=_product_id AND company_id=c;
  IF pr.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_PRODUCT'; END IF;
  IF _quantity IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  u_code := coalesce(nullif(btrim(_unit_code),''),nullif(btrim(pr.danea_um),''));
  IF u_code IS NULL THEN RAISE EXCEPTION 'PREP_UNIT_REQUIRED'; END IF;
  SELECT u.id,u.code INTO u_id,found_code FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo' AND lower(btrim(u.code))=lower(u_code) ORDER BY u.id LIMIT 1;
  u_code := coalesce(found_code,u_code);
  INSERT INTO public.order_preparation_added_lines(order_id,company_id,product_id,product_name,product_code,requested_quantity,unit_id,unit_code,price_unit_code,added_by)
  VALUES(o.id,c,pr.id,coalesce(nullif(btrim(pr.description),''),'Prodotto'),pr.code,_quantity,u_id,u_code,coalesce(nullif(btrim(pr.danea_um),''),u_code),auth.uid()) RETURNING * INTO a;
 ELSE
  SELECT * INTO a FROM public.order_preparation_added_lines WHERE id=_line_id AND order_id=o.id AND removed_at IS NULL FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  IF a.version IS DISTINCT FROM _line_version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
  IF _action='confirm' AND a.state IN ('confirmed','missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='missing' AND a.state='missing' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('correct','add') AND a.state<>'confirmed' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='restore' AND a.state<>'missing' AND a.outcome IS DISTINCT FROM 'finished' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='unlock' AND a.state='pending' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('confirm','correct','add') AND _quantity IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  -- Tutti i rifiuti precedono la prima scrittura.
  old_data := to_jsonb(a); was_notified := a.customer_notified_at IS NOT NULL;
  IF _action='remove' THEN
   UPDATE public.order_preparation_added_lines SET removed_at=now(),removed_by=auth.uid(),version=version+1,updated_at=now() WHERE id=a.id RETURNING * INTO a;
  ELSE
   u_code := CASE WHEN _action='add' AND a.prepared_unit_code IS NOT NULL THEN a.prepared_unit_code WHEN public.preparation_field_mode(a.unit_code,a.price_unit_code)='sale-unit' THEN a.price_unit_code ELSE a.unit_code END;
   IF _action IN ('finish','resume','replace','note') THEN
    q := coalesce(_quantity,a.prepared_quantity); w := CASE WHEN q IS NULL THEN NULL ELSE coalesce(_weight_kg,a.effective_weight_kg) END;
    st := CASE WHEN _action='note' THEN a.state WHEN q IS NOT NULL THEN 'confirmed' WHEN _action='finish' THEN 'missing' ELSE 'pending' END;
    outcome_value := CASE _action WHEN 'finish' THEN 'finished' WHEN 'resume' THEN 'resume' WHEN 'replace' THEN 'replace' ELSE a.outcome END;
   ELSIF _action IN ('confirm','correct') THEN q := _quantity; w := _weight_kg; st := 'confirmed';
   ELSIF _action='add' THEN q := a.prepared_quantity + _quantity; w := CASE WHEN _weight_kg IS NULL THEN a.effective_weight_kg ELSE coalesce(a.effective_weight_kg,0) + _weight_kg END; st := 'confirmed';
   ELSIF _action='missing' THEN q := NULL; w := NULL; st := 'missing';
   ELSIF _action='restore' THEN
    SELECT e.before_data INTO prev FROM public.order_preparation_events e WHERE e.added_line_id=a.id AND e.action IN ('missing','finish') ORDER BY e.created_at DESC, e.id DESC LIMIT 1;
    IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN q := (prev->>'prepared_quantity')::numeric; w := (prev->>'effective_weight_kg')::numeric; st := 'confirmed';
    ELSE q := NULL; w := NULL; st := 'pending'; END IF;
    outcome_value := prev->>'outcome';
   ELSE q := NULL; w := NULL; st := 'pending'; END IF;
   UPDATE public.order_preparation_added_lines SET prepared_quantity=q,effective_weight_kg=w,state=st,outcome=outcome_value,prepared_unit_code=CASE WHEN q IS NULL THEN NULL ELSE u_code END,
     preparer_note=coalesce(_preparer_note,preparer_note),version=version+1,confirmed_by=CASE WHEN st<>'pending' THEN auth.uid() END,confirmed_at=CASE WHEN st<>'pending' THEN now() END,updated_at=now()
    WHERE id=a.id RETURNING * INTO a;
   IF _action='finish' AND coalesce(_notify_customer,false) AND NOT was_notified THEN
    INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(o.company_id,'preparation_line_finished','Preparazione ordine '||coalesce(o.number,''),a.product_name||' (aggiunto dal fornitore)'||CASE WHEN q IS NULL THEN ': oggi non disponibile' ELSE ': quantità preparata '||replace(trim_scale(q)::text,'.',',')||' '||coalesce(u_code,'') END,'/acquisti/ordini',o.id);
    UPDATE public.order_preparation_added_lines SET customer_notified_at=now() WHERE id=a.id RETURNING * INTO a;
   END IF;
  END IF;
 END IF;
 new_data := to_jsonb(a);
 UPDATE public.order_preparations SET version=version+1,updated_at=now() WHERE order_id=o.id;
 INSERT INTO public.order_preparation_events(order_id,company_id,added_line_id,action,actor_user_id,assigned_member_id,before_data,after_data)
 VALUES(o.id,c,a.id,CASE _action WHEN 'create' THEN 'added_create' WHEN 'remove' THEN 'added_remove' ELSE _action END,auth.uid(),p.assigned_member_id,old_data,new_data);
 RETURN jsonb_build_object('ok',true,'id',a.id);
END $$;
REVOKE ALL ON FUNCTION public.manage_preparation_added_line(uuid,text,text,uuid,integer,uuid,numeric,numeric,text,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_preparation_added_line(uuid,text,text,uuid,integer,uuid,numeric,numeric,text,text,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.manage_order_preparation(_order_id uuid, _action text, _source_signature text, _version integer, _item_id uuid, _line_version integer, _assigned_member_id uuid, _quantity numeric, _weight_kg numeric, _unit_code text, _preparer_note text, _notify_customer boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE outcome_value text; mode_value text; previous_outcome text; u_id uuid; u_code text; q numeric; w numeric; st text; prev jsonb; c uuid; o public.purchase_orders; p public.order_preparations; i public.purchase_order_items; ln public.order_preparation_lines; old_data jsonb; new_data jsonb; s text;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.supplier_customer_relations r WHERE r.id=o.relation_id AND r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 IF o.danea_exported_at IS NOT NULL OR o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
 PERFORM 1 FROM public.purchase_order_items WHERE order_id=o.id ORDER BY id FOR UPDATE;
 s := public.preparation_order_signature(o.id);
 IF s IS DISTINCT FROM _source_signature THEN RAISE EXCEPTION 'PREP_SOURCE_CHANGED'; END IF;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 IF p.ready_at IS NOT NULL THEN RAISE EXCEPTION 'PREP_READY'; END IF;
 IF _action NOT IN ('assign','confirm','missing','unlock','ready','correct','add','restore','ready_incomplete','finish','resume','replace','note') THEN RAISE EXCEPTION 'PREP_INVALID_ACTION'; END IF;
 -- Guardie nuove: assegnare ad altri solo l'amministratore; righe e «Pronto» solo chi ha preso l'ordine.
 IF _action='assign' AND NOT public.is_company_admin(c) THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action <> 'assign' AND NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo') THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action IN ('assign','ready','ready_incomplete') AND coalesce(p.version,0) IS DISTINCT FROM _version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
 IF _action='assign' AND _assigned_member_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=_assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
 IF _action IN ('confirm','missing','unlock','correct','add','restore','finish','resume','replace','note') THEN
  SELECT * INTO i FROM public.purchase_order_items WHERE id=_item_id AND order_id=o.id;
  IF i.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  SELECT * INTO ln FROM public.order_preparation_lines WHERE item_id=i.id FOR UPDATE;
  IF coalesce(ln.version,0) IS DISTINCT FROM _line_version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
  IF _action='confirm' AND ln.state IN ('confirmed','missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  -- «Non disponibile» con un tocco anche su una riga già compilata: il dato resta nel registro (before_data).
  IF _action='missing' AND ln.state='missing' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('correct','add') AND (ln.item_id IS NULL OR ln.state<>'confirmed') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='restore' AND (ln.item_id IS NULL OR (ln.state<>'missing' AND ln.outcome IS DISTINCT FROM 'finished')) THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='unlock' AND (ln.item_id IS NULL OR ln.state='pending') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('confirm','correct','add') AND (_quantity IS NULL OR _quantity <= 0 OR _quantity >= 'Infinity'::numeric OR (_weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric))) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  -- U.M. della riga: quella scritta nell'ordine (anche senza id); solo se l'ordine non la indica vale quella scelta dal preparatore
  -- tra le U.M. attive dell'azienda. Un'aggiunta resta sempre nella U.M. già registrata: mai somme tra unità diverse.
  IF _action='add' AND ln.unit_code IS NOT NULL THEN u_code := ln.unit_code; u_id := ln.unit_id;
  ELSIF public.preparation_field_mode(i.purchase_unit_code,i.price_unit_code)='sale-unit' THEN u_code := i.price_unit_code; u_id := i.price_unit_id;
  ELSIF nullif(btrim(i.purchase_unit_code),'') IS NOT NULL THEN u_code := i.purchase_unit_code; u_id := i.purchase_unit_id;
  ELSIF _action IN ('confirm','correct','finish','resume','replace','note') AND nullif(btrim(_unit_code),'') IS NOT NULL THEN
   SELECT u.id,u.code INTO u_id,u_code FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo' AND lower(btrim(u.code))=lower(btrim(_unit_code));
   u_code := coalesce(u_code,nullif(btrim(_unit_code),''));
  ELSE u_code := ln.unit_code; u_id := ln.unit_id; END IF;
  -- Senza sigla si conserva comunque il lavoro: la riga resterà parziale.

 END IF;
 IF _quantity IS NOT NULL AND (_quantity <= 0 OR _quantity >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF _weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF length(coalesce(_preparer_note,'')) > 2000 THEN RAISE EXCEPTION 'PREP_INVALID_NOTE'; END IF;
 IF _action IN ('ready','ready_incomplete') THEN
  IF p.assigned_member_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.purchase_order_items WHERE order_id=o.id) OR (_action='ready' AND (EXISTS(SELECT 1 FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id WHERE x.order_id=o.id AND (pl.item_id IS NULL OR NOT public.preparation_line_complete(pl,x) OR pl.source_signature<>md5(to_jsonb(x)::text))) OR EXISTS(SELECT 1 FROM public.order_preparation_added_lines al WHERE al.order_id=o.id AND al.removed_at IS NULL AND NOT public.preparation_added_line_complete(al)))) THEN RAISE EXCEPTION 'PREP_INCOMPLETE'; END IF;
 END IF;
 -- All rejections above precede the first write; failures below raise and roll back.
 INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT(order_id) DO NOTHING;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 old_data := to_jsonb(p);
 IF _action='assign' THEN
  UPDATE public.order_preparations SET assigned_member_id=_assigned_member_id,version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
 ELSIF _action IN ('ready','ready_incomplete') THEN
  UPDATE public.order_preparations SET ready_at=now(),ready_by=auth.uid(),version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
  -- Chiusura con righe non completate: restano registrate come tali, mai portate a zero.
  IF _action='ready_incomplete' THEN
   new_data := new_data || jsonb_build_object('closed_incomplete', true, 'incomplete_lines', coalesce((
     SELECT jsonb_agg(jsonb_build_object('item_id',x.id,'name',x.product_name,'requested',x.purchase_quantity,'unit_code',x.purchase_unit_code,'prepared',pl.prepared_quantity,'state',coalesce(pl.state,'pending')) ORDER BY x.created_at,x.id)
       FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id
      WHERE x.order_id=o.id AND coalesce(pl.state,'pending')<>'missing' AND (pl.item_id IS NULL OR NOT public.preparation_line_complete(pl,x))),'[]'::jsonb));
  END IF;
 ELSE
  old_data := CASE WHEN ln.item_id IS NULL THEN NULL ELSE to_jsonb(ln) END;
  -- Mai una somma implicita: «add» somma solo su richiesta esplicita, «correct» sostituisce; il dato di prima resta in before_data.
  IF _action IN ('finish','resume','replace','note') THEN
   q := coalesce(_quantity,ln.prepared_quantity); w := coalesce(_weight_kg,ln.effective_weight_kg);
   st := CASE WHEN _action='note' THEN coalesce(ln.state,'pending') WHEN q IS NOT NULL THEN 'confirmed' WHEN _action='finish' THEN 'missing' ELSE 'pending' END;
   outcome_value := CASE _action WHEN 'finish' THEN 'finished' WHEN 'resume' THEN 'resume' WHEN 'replace' THEN 'replace' ELSE ln.outcome END;
  ELSIF _action IN ('confirm','correct') THEN q := _quantity; w := _weight_kg; st := 'confirmed';
  ELSIF _action='add' THEN q := ln.prepared_quantity + _quantity; w := CASE WHEN _weight_kg IS NULL THEN ln.effective_weight_kg ELSE coalesce(ln.effective_weight_kg,0) + _weight_kg END; st := 'confirmed';
  ELSIF _action='missing' THEN q := NULL; w := NULL; st := 'missing';
  ELSIF _action='restore' THEN
   SELECT e.before_data INTO prev FROM public.order_preparation_events e WHERE e.item_id=i.id AND e.action IN ('missing','finish') ORDER BY e.created_at DESC, e.id DESC LIMIT 1;
   IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN q := (prev->>'prepared_quantity')::numeric; w := (prev->>'effective_weight_kg')::numeric; st := 'confirmed';
   ELSE q := NULL; w := NULL; st := 'pending'; END IF;
   outcome_value := prev->>'outcome';
  ELSE q := NULL; w := NULL; st := 'pending'; END IF;
  INSERT INTO public.order_preparation_lines(item_id,order_id,company_id,requested_quantity,unit_id,unit_code,prepared_quantity,effective_weight_kg,state,source_signature,version,confirmed_by,confirmed_at,outcome,preparer_note,customer_notified_at)
  VALUES(i.id,o.id,c,i.purchase_quantity,u_id,u_code,q,w,st,md5(to_jsonb(i)::text),coalesce(ln.version,0)+1,CASE WHEN st<>'pending' THEN auth.uid() END,CASE WHEN st<>'pending' THEN now() END,outcome_value,coalesce(_preparer_note,ln.preparer_note),ln.customer_notified_at)
  ON CONFLICT(item_id) DO UPDATE SET requested_quantity=EXCLUDED.requested_quantity,unit_id=EXCLUDED.unit_id,unit_code=EXCLUDED.unit_code,prepared_quantity=EXCLUDED.prepared_quantity,effective_weight_kg=EXCLUDED.effective_weight_kg,state=EXCLUDED.state,source_signature=EXCLUDED.source_signature,version=EXCLUDED.version,confirmed_by=EXCLUDED.confirmed_by,confirmed_at=EXCLUDED.confirmed_at,outcome=EXCLUDED.outcome,preparer_note=EXCLUDED.preparer_note,customer_notified_at=EXCLUDED.customer_notified_at,updated_at=now()
  RETURNING to_jsonb(order_preparation_lines.*) INTO new_data;
  IF _action='finish' AND coalesce(_notify_customer,false) AND ln.customer_notified_at IS NULL THEN
   INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(o.company_id,'preparation_line_finished','Preparazione ordine '||coalesce(o.number,''),coalesce(i.product_name,'Prodotto')||CASE WHEN q IS NULL THEN ': oggi non disponibile' ELSE ': quantità preparata '||q::text||' '||coalesce(u_code,'') END,'/acquisti/ordini',o.id);
   UPDATE public.order_preparation_lines SET customer_notified_at=now() WHERE item_id=i.id RETURNING to_jsonb(order_preparation_lines.*) INTO new_data;
  END IF;
  UPDATE public.order_preparations SET version=version+1,updated_at=now() WHERE order_id=o.id;
 END IF;
 INSERT INTO public.order_preparation_events(order_id,company_id,item_id,action,actor_user_id,assigned_member_id,before_data,after_data) VALUES(o.id,c,CASE WHEN _action IN ('confirm','missing','unlock','correct','add','restore','finish','resume','replace','note') THEN i.id END,CASE WHEN _action='ready_incomplete' THEN 'ready' ELSE _action END,auth.uid(),CASE WHEN _action='assign' THEN _assigned_member_id ELSE p.assigned_member_id END,old_data,new_data);
 RETURN jsonb_build_object('ok',true);
END $function$;

CREATE OR REPLACE FUNCTION public.preparation_bundle(_member_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; result jsonb;
BEGIN
 SELECT company_id INTO c FROM public.company_members WHERE id=_member_id AND user_id=auth.uid() AND status='attivo';
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 SELECT jsonb_build_object('companyId',c,'actorMemberId',_member_id,'actorIsAdmin',public.is_company_admin(c),'units',coalesce((SELECT jsonb_agg(u.code ORDER BY lower(u.code)) FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo'),'[]'::jsonb),'members', coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore')) ORDER BY m.id) FROM public.company_members m LEFT JOIN public.profiles p ON p.user_id=m.user_id WHERE m.company_id=c AND m.status='attivo' AND EXISTS (SELECT 1 FROM public.company_member_roles mr WHERE mr.member_id=m.id AND mr.company_id=c AND mr.role IN ('amministratore','operatore'))),'[]'::jsonb), 'orders',coalesce((
 SELECT jsonb_agg(jsonb_build_object('id',o.id,'number',o.number,'customer',coalesce(b.legal_name,'Cliente'),'deliveryDate',o.delivery_date,'timeFrom',o.delivery_time_from,'timeTo',o.delivery_time_to,'address',o.delivery_address_text,'notes',coalesce(o.supplier_notes,o.notes),'exportedAt',o.danea_exported_at,'status',o.status,'sourceSignature',public.preparation_order_signature(o.id),'version',coalesce(op.version,0),'assignedMemberId',op.assigned_member_id,'readyAt',op.ready_at,'customerMessage',op.customer_message,'customerNotifiedAt',op.customer_notified_at,
 'lines',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.product_name,'code',i.product_code,'requested',i.purchase_quantity,'unitId',coalesce(i.purchase_unit_id,pl.unit_id),'unit',coalesce(pl.unit_code,nullif(btrim(i.purchase_unit_code),'')),'orderUnit',nullif(btrim(i.purchase_unit_code),''),'priceUnit',i.price_unit_code,'notes',i.notes,'outcome',pl.outcome,'preparerNote',pl.preparer_note,'customerNotifiedAt',pl.customer_notified_at,'closeReason',pl.close_reason,'closeReasonText',pl.close_reason_text,'added',false,'sellerProductId',l.b2b_item_id,'prepared',pl.prepared_quantity,'weight',pl.effective_weight_kg,'state',coalesce(pl.state,'pending'),'version',coalesce(pl.version,0),'confirmedBy',pl.confirmed_by,'confirmedAt',pl.confirmed_at,'sourceChanged',pl.item_id IS NOT NULL AND pl.source_signature <> md5(to_jsonb(i)::text)) ORDER BY i.created_at,i.id) FROM public.purchase_order_items i LEFT JOIN public.product_supplier_links l ON l.id=i.product_supplier_link_id LEFT JOIN public.order_preparation_lines pl ON pl.item_id=i.id WHERE i.order_id=o.id),'[]'::jsonb) || coalesce((SELECT jsonb_agg(jsonb_build_object('id',al.id,'name',al.product_name,'code',al.product_code,'requested',al.requested_quantity,'unitId',al.unit_id,'unit',coalesce(al.prepared_unit_code,al.unit_code),'orderUnit',al.unit_code,'priceUnit',al.price_unit_code,'notes',NULL,'outcome',al.outcome,'preparerNote',al.preparer_note,'customerNotifiedAt',al.customer_notified_at,'closeReason',al.close_reason,'closeReasonText',al.close_reason_text,'added',true,'sellerProductId',al.product_id,'prepared',al.prepared_quantity,'weight',al.effective_weight_kg,'state',al.state,'version',al.version,'confirmedBy',al.confirmed_by,'confirmedAt',al.confirmed_at,'sourceChanged',false) ORDER BY al.created_at,al.id) FROM public.order_preparation_added_lines al WHERE al.order_id=o.id AND al.removed_at IS NULL),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'itemId',coalesce(e.item_id,e.added_line_id),'action',e.action,'actorUserId',e.actor_user_id,'actor',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore'),'assignedMemberId',e.assigned_member_id,'before',e.before_data,'after',e.after_data,'at',e.created_at) ORDER BY e.created_at DESC,e.id) FROM public.order_preparation_events e LEFT JOIN public.profiles p ON p.user_id=e.actor_user_id WHERE e.order_id=o.id),'[]'::jsonb))
   || jsonb_build_object('stage',st.stage,'hasDdt',st.has_ddt,'hopperEligible',st.hopper_eligible) ORDER BY o.delivery_date NULLS LAST,o.sent_at DESC)
 FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id=o.relation_id LEFT JOIN public.companies b ON b.id=o.company_id LEFT JOIN public.order_preparations op ON op.order_id=o.id
 LEFT JOIN LATERAL public._order_preparation_stage(c, ARRAY[o.id]) st ON true
 WHERE r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled AND o.sent_at IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')
 ),'[]'::jsonb)) INTO result;
 RETURN result;
END $function$;

-- Chiusura con avviso riepilogativo: una sola notifica al cliente, mai le righe già avvisate.
CREATE FUNCTION public.close_order_preparation_notify(_order_id uuid,_source_signature text,_version integer,_notices jsonb,_message text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; o public.purchase_orders; n jsonb; i public.purchase_order_items; ln public.order_preparation_lines; a public.order_preparation_added_lines; body_lines text[] := ARRAY[]::text[]; sent jsonb := '[]'::jsonb;
 reason text; rtext text; label text; line_text text; msg text := nullif(btrim(coalesce(_message,'')),''); assigned uuid;
BEGIN
 IF _notices IS NOT NULL AND jsonb_typeof(_notices)<>'array' THEN RAISE EXCEPTION 'PREP_INVALID_NOTICE'; END IF;
 IF length(coalesce(msg,''))>500 THEN RAISE EXCEPTION 'PREP_INVALID_NOTE'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(_notices,'[]'::jsonb)) x WHERE jsonb_typeof(x)<>'object' OR coalesce(x->>'itemId','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' OR (x->>'reason' IS NOT NULL AND x->>'reason' NOT IN ('finito_oggi','non_disponibile','arriva_domani','sostituito','altro')) OR length(coalesce(x->>'text',''))>120) THEN RAISE EXCEPTION 'PREP_INVALID_NOTICE'; END IF;
 -- Autorizzazione, blocchi, versione e chiusura: la stessa regola di «Chiudi comunque l'ordine».
 PERFORM public.manage_order_preparation(_order_id,'ready_incomplete',_source_signature,_version,NULL,NULL,NULL,NULL,NULL,NULL,NULL,false);
 c := public.order_supplier_company(_order_id);
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id;
 SELECT assigned_member_id INTO assigned FROM public.order_preparations WHERE order_id=o.id;
 FOR n IN SELECT x FROM jsonb_array_elements(coalesce(_notices,'[]'::jsonb)) x LOOP
  reason := n->>'reason'; rtext := CASE WHEN reason='altro' THEN nullif(btrim(coalesce(n->>'text','')),'') END;
  label := CASE reason WHEN 'finito_oggi' THEN 'Finito oggi' WHEN 'non_disponibile' THEN 'Non disponibile' WHEN 'arriva_domani' THEN 'Arriva domani' WHEN 'sostituito' THEN 'Sostituito' WHEN 'altro' THEN coalesce(rtext,'Altro') END;
  IF coalesce((n->>'added')::boolean,false) THEN
   SELECT * INTO a FROM public.order_preparation_added_lines WHERE id=(n->>'itemId')::uuid AND order_id=o.id AND removed_at IS NULL FOR UPDATE;
   IF a.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
   IF a.customer_notified_at IS NOT NULL THEN CONTINUE; END IF;
   UPDATE public.order_preparation_added_lines SET close_reason=reason,close_reason_text=rtext,customer_notified_at=now(),version=version+1,updated_at=now() WHERE id=a.id;
   line_text := a.product_name||' (aggiunto dal fornitore): '||CASE WHEN a.prepared_quantity IS NULL THEN 'non preparato' ELSE 'preparati '||replace(trim_scale(a.prepared_quantity)::text,'.',',')||' '||coalesce(a.prepared_unit_code,a.unit_code) END;
  ELSE
   SELECT * INTO i FROM public.purchase_order_items WHERE id=(n->>'itemId')::uuid AND order_id=o.id;
   IF i.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
   SELECT * INTO ln FROM public.order_preparation_lines WHERE item_id=i.id FOR UPDATE;
   IF ln.customer_notified_at IS NOT NULL THEN CONTINUE; END IF;
   INSERT INTO public.order_preparation_lines(item_id,order_id,company_id,requested_quantity,unit_id,unit_code,state,source_signature,version,close_reason,close_reason_text,customer_notified_at)
   VALUES(i.id,o.id,c,i.purchase_quantity,i.purchase_unit_id,nullif(btrim(i.purchase_unit_code),''),'pending',md5(to_jsonb(i)::text),1,reason,rtext,now())
   ON CONFLICT(item_id) DO UPDATE SET close_reason=EXCLUDED.close_reason,close_reason_text=EXCLUDED.close_reason_text,customer_notified_at=now(),version=order_preparation_lines.version+1,updated_at=now()
   RETURNING * INTO ln;
   line_text := coalesce(i.product_name,'Prodotto')||': '||CASE WHEN ln.prepared_quantity IS NULL THEN 'non preparato' ELSE 'preparati '||replace(trim_scale(ln.prepared_quantity)::text,'.',',')||' '||coalesce(ln.unit_code,'') END
     ||CASE WHEN i.purchase_quantity IS NOT NULL THEN ' (ordinati '||replace(trim_scale(i.purchase_quantity)::text,'.',',')||' '||coalesce(nullif(btrim(i.purchase_unit_code),''),'')||')' ELSE '' END;
  END IF;
  line_text := btrim(regexp_replace(line_text,' +\)',')','g'))||coalesce(' · '||label,'');
  body_lines := body_lines || line_text;
  sent := sent || jsonb_build_object('itemId',n->>'itemId','reason',reason,'text',rtext,'line',line_text);
 END LOOP;
 IF cardinality(body_lines)=0 AND msg IS NULL THEN RETURN jsonb_build_object('ok',true,'notified',false); END IF;
 INSERT INTO public.notifications(company_id,type,title,body,link,entity_id)
 VALUES(o.company_id,'preparation_order_summary','Ordine '||coalesce(o.number,'')||' pronto: alcuni prodotti non sono completi',array_to_string(body_lines||CASE WHEN msg IS NULL THEN ARRAY[]::text[] ELSE ARRAY['Messaggio del fornitore: '||msg] END,E'\n'),'/acquisti/ordini',o.id);
 UPDATE public.order_preparations SET customer_message=msg,customer_notified_at=now(),updated_at=now() WHERE order_id=o.id;
 INSERT INTO public.order_preparation_events(order_id,company_id,action,actor_user_id,assigned_member_id,after_data) VALUES(o.id,c,'notify',auth.uid(),assigned,jsonb_build_object('lines',sent,'message',msg));
 RETURN jsonb_build_object('ok',true,'notified',true);
END $$;
REVOKE ALL ON FUNCTION public.close_order_preparation_notify(uuid,text,integer,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_order_preparation_notify(uuid,text,integer,jsonb,text) TO authenticated, service_role;

-- Cliente: sola lettura degli articoli aggiunti dal fornitore ai propri ordini.
CREATE FUNCTION public.order_added_lines(_order_ids uuid[]) RETURNS TABLE(id uuid, order_id uuid, product_name text, quantity numeric, unit_code text, prepared_quantity numeric, prepared_unit_code text, state text, outcome text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.id,a.order_id,a.product_name,a.requested_quantity,a.unit_code,a.prepared_quantity,a.prepared_unit_code,a.state,a.outcome
   FROM public.order_preparation_added_lines a JOIN public.purchase_orders o ON o.id=a.order_id
  WHERE a.order_id=ANY(_order_ids) AND a.removed_at IS NULL AND public.is_company_member(o.company_id)
  ORDER BY a.created_at,a.id $$;
REVOKE ALL ON FUNCTION public.order_added_lines(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.order_added_lines(uuid[]) TO authenticated, service_role;
