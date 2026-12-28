-- Codice di riferimento nostro quando manca il lotto: nasce in preparazione per merce mai caricata (all'arrivo c'è già stock_lots.internal_code).
ALTER TABLE public.order_preparation_line_lots ADD COLUMN code_generated boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.order_preparation_line_lots.code_generated IS 'true = lot_code è un codice di riferimento creato dall''app (R-GGMMAA-NNN), non un lotto scritto a mano';
CREATE UNIQUE INDEX order_preparation_line_lots_reference_key ON public.order_preparation_line_lots(company_id, lot_code) WHERE code_generated;
CREATE TABLE public.preparation_reference_counters (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id),
  last_number integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.preparation_reference_counters TO authenticated;
GRANT ALL ON public.preparation_reference_counters TO service_role;
ALTER TABLE public.preparation_reference_counters ENABLE ROW LEVEL SECURITY;
CREATE POLICY preparation_reference_counters_read ON public.preparation_reference_counters FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));

CREATE OR REPLACE FUNCTION public._preparation_line_lots_json(_line_id uuid, _added boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('lotId',x.stock_lot_id,'supplierId',x.supplier_record_id,'supplierName',x.supplier_name,'code',x.lot_code,
           'producer',x.producer_name,'producerLotCode',x.producer_lot_code,'quantity',x.quantity,'unit',x.unit_code,'proposed',x.is_proposed,'generated',x.code_generated) ORDER BY x.created_at, x.id),'[]'::jsonb)
    FROM public.order_preparation_line_lots x
   WHERE CASE WHEN coalesce(_added,false) THEN x.added_line_id=_line_id ELSE x.item_id=_line_id END;
$$;

CREATE OR REPLACE FUNCTION public.save_preparation_line_lots(_order_id uuid, _line_id uuid, _added boolean, _lots jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; o public.purchase_orders; ctx record; e jsonb; lot public.stock_lots; sup_id uuid; sup_name text; code text; q numeric; rows jsonb := '[]'::jsonb; before jsonb; after jsonb; n int; gen boolean; prev_codes text[]; num int; rows2 jsonb := '[]'::jsonb;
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
  -- Codici di riferimento già creati per questa riga: se tornano uguali restano «nostri», non vengono rigenerati.
  SELECT coalesce(array_agg(x.lot_code),'{}') INTO prev_codes FROM public.order_preparation_line_lots x
   WHERE x.code_generated AND CASE WHEN coalesce(_added,false) THEN x.added_line_id=_line_id ELSE x.item_id=_line_id END;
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
    rows := rows || jsonb_build_object('lot',lot.id,'sup',sup_id,'name',sup_name,'code',code,'prod',lot.producer_name,'plot',lot.producer_lot_code,'q',q,'gen',lot.id IS NULL AND (code IS NULL OR code = ANY(prev_codes)));
  END LOOP;
  before := public._preparation_line_lots_json(_line_id,_added);
  -- Prima scrittura: da qui in poi solo eccezioni.
  INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT (order_id) DO NOTHING;
  -- Senza lotto e senza codice scritto: codice di riferimento nostro, progressivo per azienda, con la data di oggi.
  FOR e IN SELECT * FROM jsonb_array_elements(rows) LOOP
    IF (e->>'gen')::boolean AND e->>'code' IS NULL THEN
      INSERT INTO public.preparation_reference_counters(company_id,last_number) VALUES(c,1)
      ON CONFLICT (company_id) DO UPDATE SET last_number = public.preparation_reference_counters.last_number + 1
      RETURNING last_number INTO num;
      e := e || jsonb_build_object('code','R-' || to_char(now() AT TIME ZONE 'Europe/Rome','DDMMYY') || '-' || lpad(num::text,3,'0'));
    END IF;
    rows2 := rows2 || e;
  END LOOP;
  DELETE FROM public.order_preparation_line_lots x WHERE CASE WHEN coalesce(_added,false) THEN x.added_line_id=_line_id ELSE x.item_id=_line_id END;
  INSERT INTO public.order_preparation_line_lots(company_id,order_id,item_id,added_line_id,stock_lot_id,quantity,unit_code,supplier_record_id,supplier_name,lot_code,producer_name,producer_lot_code,is_proposed,code_generated,created_by,created_at)
  SELECT c,o.id,CASE WHEN coalesce(_added,false) THEN NULL ELSE _line_id END,CASE WHEN coalesce(_added,false) THEN _line_id END,
         (r.v->>'lot')::uuid,(r.v->>'q')::numeric,ctx.unit_code,(r.v->>'sup')::uuid,r.v->>'name',r.v->>'code',r.v->>'prod',r.v->>'plot',false,coalesce((r.v->>'gen')::boolean,false),auth.uid(),now() + (r.ord * interval '1 microsecond')
    FROM jsonb_array_elements(rows2) WITH ORDINALITY AS r(v,ord);
  after := public._preparation_line_lots_json(_line_id,_added);
  INSERT INTO public.order_preparation_events(order_id,company_id,item_id,added_line_id,action,actor_user_id,assigned_member_id,before_data,after_data)
  VALUES(o.id,c,CASE WHEN coalesce(_added,false) THEN NULL ELSE _line_id END,CASE WHEN coalesce(_added,false) THEN _line_id END,'lots',auth.uid(),NULL,jsonb_build_object('lots',before),jsonb_build_object('lots',after));
  RETURN jsonb_build_object('ok',true,'count',n);
END $$;
