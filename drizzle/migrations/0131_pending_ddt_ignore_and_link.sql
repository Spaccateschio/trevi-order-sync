CREATE TABLE public.supplier_delivery_document_ignores (
  document_id uuid PRIMARY KEY REFERENCES public.supplier_delivery_documents(id) ON DELETE CASCADE,
  seller_company_id uuid NOT NULL REFERENCES public.companies(id),
  ignored_at timestamptz NOT NULL DEFAULT now(),
  ignored_by uuid NOT NULL
);
GRANT SELECT ON public.supplier_delivery_document_ignores TO authenticated;
GRANT ALL ON public.supplier_delivery_document_ignores TO service_role;
ALTER TABLE public.supplier_delivery_document_ignores ENABLE ROW LEVEL SECURITY;
CREATE POLICY sddi_read_seller ON public.supplier_delivery_document_ignores FOR SELECT TO authenticated
  USING (public.is_company_member(seller_company_id));

CREATE OR REPLACE FUNCTION public.set_delivery_document_ignored(_document_id uuid, _ignored boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.supplier_delivery_documents;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  SELECT * INTO d FROM public.supplier_delivery_documents WHERE id = _document_id;
  IF d.id IS NULL OR NOT public.is_company_member(d.seller_company_id) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  IF _ignored THEN
    IF d.purchase_order_id IS NOT NULL OR d.order_ref IS NOT NULL
       OR EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.source_document_id = d.id) THEN
      RAISE EXCEPTION 'Questo DDT è già abbinato a un ordine';
    END IF;
    INSERT INTO public.supplier_delivery_document_ignores(document_id, seller_company_id, ignored_by)
    VALUES (d.id, d.seller_company_id, auth.uid()) ON CONFLICT (document_id) DO NOTHING;
  ELSE
    DELETE FROM public.supplier_delivery_document_ignores WHERE document_id = d.id;
  END IF;
  RETURN _ignored;
END $function$;
REVOKE ALL ON FUNCTION public.set_delivery_document_ignored(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_delivery_document_ignored(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.incassi_pending_documents()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v jsonb := '[]'::jsonb; d record; v_rel uuid; v_buyer uuid; v_lines jsonb; v_cands jsonb; v_name text;
  v_ex record; v_linkable boolean; v_ign timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  FOR d IN
    SELECT * FROM public.supplier_delivery_documents sd
    WHERE public.is_company_member(sd.seller_company_id)
      AND sd.purchase_order_id IS NULL AND sd.doc_type = 'ddt' AND sd.order_ref IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.source_document_id = sd.id)
    ORDER BY sd.doc_date DESC NULLS LAST, sd.received_at DESC
  LOOP
    v_rel := public._incassi_doc_relation(d.seller_company_id, d.customer_code);
    SELECT buyer_company_id INTO v_buyer FROM public.supplier_customer_relations WHERE id = v_rel;
    SELECT legal_name INTO v_name FROM public.companies WHERE id = v_buyer;
    v_ex := NULL; v_linkable := false; v_cands := '[]'::jsonb;
    SELECT i.ignored_at INTO v_ign FROM public.supplier_delivery_document_ignores i WHERE i.document_id = d.id;
    IF v_rel IS NOT NULL THEN
      SELECT po.id, po.number, po.danea_number, po.delivery_date INTO v_ex FROM public.purchase_orders po
       WHERE po.relation_id = v_rel AND po.delivery_date = d.doc_date AND po.status IN ('inviato','parzialmente_consegnato')
       ORDER BY po.created_at LIMIT 1;
      IF v_ex.id IS NOT NULL THEN
        v_linkable := NOT EXISTS (SELECT 1 FROM public.supplier_delivery_documents o WHERE o.purchase_order_id = v_ex.id);
      END IF;
      SELECT coalesce(jsonb_agg(jsonb_build_object('link_id', l.id, 'code', sp.code, 'description', sp.description) ORDER BY sp.description), '[]'::jsonb)
        INTO v_cands
        FROM public.product_supplier_links l JOIN public.products sp ON sp.id = l.b2b_item_id AND sp.company_id = d.seller_company_id
       WHERE l.company_id = v_buyer AND l.supplier_company_id = d.seller_company_id AND l.is_active;
    END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object('idx', e.ord - 1, 'code', e.x->>'code', 'description', e.x->>'description',
             'qty', e.x->'qty', 'um', e.x->>'um', 'um_normalized', e.x->>'um_normalized', 'price', e.x->'price',
             'auto_link_id', CASE WHEN v_rel IS NULL THEN NULL ELSE public._incassi_auto_link(d.seller_company_id, v_buyer, e.x->>'code') END,
             'seller_product_description', (SELECT CASE WHEN count(*) = 1 THEN min(sp.description) END FROM public.products sp
                WHERE sp.company_id = d.seller_company_id AND btrim(coalesce(e.x->>'code','')) <> ''
                  AND lower(btrim(sp.code)) = lower(btrim(e.x->>'code')))) ORDER BY e.ord), '[]'::jsonb)
      INTO v_lines FROM jsonb_array_elements(d.lines) WITH ORDINALITY e(x, ord);
    v := v || jsonb_build_object('id', d.id, 'doc_number', d.doc_number, 'doc_date', d.doc_date, 'customer_code', d.customer_code,
           'customer_name', CASE WHEN v_rel IS NULL THEN NULL ELSE v_name END, 'existing_order_number', v_ex.number,
           'existing_order_id', v_ex.id, 'existing_order_danea_number', v_ex.danea_number, 'existing_order_date', v_ex.delivery_date,
           'existing_order_linkable', v_linkable, 'ignored_at', v_ign,
           'lines', v_lines, 'candidates', v_cands);
  END LOOP;
  RETURN v;
END $function$;

CREATE OR REPLACE FUNCTION public.link_document_to_existing_order(_document_id uuid, _order_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.supplier_delivery_documents; po public.purchase_orders; v_rel uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  SELECT * INTO po FROM public.purchase_orders WHERE id = _order_id FOR UPDATE;
  SELECT * INTO d FROM public.supplier_delivery_documents WHERE id = _document_id FOR UPDATE;
  IF d.id IS NULL OR NOT public.is_company_member(d.seller_company_id) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  IF d.purchase_order_id IS NOT NULL OR EXISTS (SELECT 1 FROM public.purchase_orders WHERE source_document_id = d.id) THEN
    RAISE EXCEPTION 'Questo DDT è già abbinato a un ordine'; END IF;
  IF d.doc_type <> 'ddt' OR d.order_ref IS NOT NULL THEN RAISE EXCEPTION 'Documento non adatto al collegamento manuale'; END IF;
  v_rel := public._incassi_doc_relation(d.seller_company_id, d.customer_code);
  IF v_rel IS NULL THEN RAISE EXCEPTION 'Cliente non riconosciuto dal codice del DDT'; END IF;
  IF po.id IS NULL OR po.relation_id IS DISTINCT FROM v_rel THEN RAISE EXCEPTION 'L''ordine non appartiene al cliente di questo DDT'; END IF;
  IF po.delivery_date IS DISTINCT FROM d.doc_date THEN RAISE EXCEPTION 'L''ordine non ha la stessa data del DDT'; END IF;
  IF po.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'L''ordine non è più aperto'; END IF;
  IF EXISTS (SELECT 1 FROM public.supplier_delivery_documents o WHERE o.purchase_order_id = po.id) THEN
    RAISE EXCEPTION 'L''ordine ha già un DDT collegato'; END IF;

  UPDATE public.supplier_delivery_documents SET purchase_order_id = po.id, buyer_company_id = po.company_id,
    link_status = 'collegato', link_reason = 'collegato_manualmente', updated_at = now() WHERE id = d.id;
  DELETE FROM public.supplier_delivery_document_ignores WHERE document_id = d.id;
  INSERT INTO public.purchase_order_changes(order_id, buyer_company_id, seller_company_id, field, label, old_value, new_value, changed_by)
  VALUES (po.id, po.company_id, d.seller_company_id, 'ddt_linked', 'DDT collegato dal fornitore', NULL,
    'DDT ' || coalesce(d.doc_number, ''), auth.uid());
  RETURN po.id;
END $function$;
REVOKE ALL ON FUNCTION public.link_document_to_existing_order(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_document_to_existing_order(uuid, uuid) TO authenticated, service_role;

-- A manual link survives a later re-send of the same DDT without an ORD reference.
CREATE OR REPLACE FUNCTION public._keep_phone_order_link()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.purchase_order_id IS NOT NULL AND NEW.purchase_order_id IS DISTINCT FROM OLD.purchase_order_id
     AND (EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.id = OLD.purchase_order_id AND po.source_document_id = OLD.id)
          OR (OLD.link_reason = 'collegato_manualmente' AND NEW.purchase_order_id IS NULL)) THEN
    NEW.purchase_order_id := OLD.purchase_order_id; NEW.buyer_company_id := OLD.buyer_company_id;
    NEW.link_status := OLD.link_status; NEW.link_reason := OLD.link_reason;
  END IF;
  RETURN NEW;
END $function$;