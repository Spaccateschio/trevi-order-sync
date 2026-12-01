ALTER TABLE public.products ADD COLUMN created_from_document_id uuid;
COMMENT ON COLUMN public.products.created_from_document_id IS 'DDT (supplier_delivery_documents.id) from which the seller created this product; "da completare" until a Danea import sets last_sync_run_id.';

CREATE OR REPLACE FUNCTION public.create_product_from_document_line(_document_id uuid, _line_idx integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.supplier_delivery_documents; x jsonb; v_code text; v_desc text; v_um text; v_rel uuid; v_archive uuid; v_n int; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  SELECT * INTO d FROM public.supplier_delivery_documents WHERE id = _document_id;
  IF d.id IS NULL OR NOT public.is_company_member(d.seller_company_id) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  IF NOT public.is_company_admin(d.seller_company_id) THEN RAISE EXCEPTION 'Solo un amministratore può creare un prodotto da un DDT'; END IF;
  IF d.doc_type <> 'ddt' THEN RAISE EXCEPTION 'Documento non adatto'; END IF;
  IF _line_idx IS NULL OR _line_idx < 0 OR _line_idx >= jsonb_array_length(d.lines) THEN RAISE EXCEPTION 'Riga del DDT non trovata'; END IF;
  x := d.lines -> _line_idx;
  v_code := NULLIF(btrim(coalesce(x->>'code','')), '');
  v_desc := NULLIF(btrim(coalesce(x->>'description','')), '');
  v_um := NULLIF(btrim(coalesce(x->>'um_normalized','')), '');
  IF v_code IS NULL THEN RAISE EXCEPTION 'Riga senza codice: prodotto non creato'; END IF;
  IF v_desc IS NULL THEN RAISE EXCEPTION 'Riga senza descrizione: prodotto non creato'; END IF;
  IF v_um IS NULL THEN RAISE EXCEPTION 'Riga senza U.M. riconosciuta: prodotto non creato'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('ddt_product:' || d.seller_company_id::text || ':' || lower(v_code), 0));
  IF EXISTS (SELECT 1 FROM public.products p WHERE p.company_id = d.seller_company_id AND lower(btrim(p.code)) = lower(v_code)) THEN
    RAISE EXCEPTION 'Esiste già un prodotto con il codice %: nessun doppione creato', v_code;
  END IF;

  -- Same Danea archive the import will write to, so its upsert on (company, archive, code) lands on this row.
  v_rel := public._incassi_doc_relation(d.seller_company_id, d.customer_code);
  SELECT cr.archive_id INTO v_archive FROM public.supplier_customer_relations r
    JOIN public.customer_records cr ON cr.id = r.customer_record_id WHERE r.id = v_rel;
  IF v_archive IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.danea_archives a WHERE a.id = v_archive
       AND a.company_id = d.seller_company_id AND NOT a.is_internal AND a.status = 'attivo') THEN
    v_archive := NULL;
  END IF;
  IF v_archive IS NULL THEN
    SELECT count(*), min(a.id::text)::uuid INTO v_n, v_archive FROM public.danea_archives a
     WHERE a.company_id = d.seller_company_id AND NOT a.is_internal AND a.status = 'attivo';
    IF v_n <> 1 THEN RAISE EXCEPTION 'Archivio Danea non determinabile per questo cliente: prodotto non creato'; END IF;
  END IF;

  INSERT INTO public.products (company_id, archive_id, code, description, danea_um, origin, publish_status, b2b_visible, created_from_document_id)
  VALUES (d.seller_company_id, v_archive, v_code, v_desc, v_um, 'danea', 'non_pubblicato', false, d.id)
  RETURNING id INTO v_id;
  RETURN v_id;
END $function$;
REVOKE ALL ON FUNCTION public.create_product_from_document_line(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_product_from_document_line(uuid, integer) TO authenticated, service_role;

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
             'seller_product_description', sp.descr, 'seller_product_count', sp.n, 'seller_product_from_ddt', sp.from_ddt) ORDER BY e.ord), '[]'::jsonb)
      INTO v_lines FROM jsonb_array_elements(d.lines) WITH ORDINALITY e(x, ord)
      CROSS JOIN LATERAL (SELECT count(*)::int AS n, CASE WHEN count(*) = 1 THEN min(p.description) END AS descr,
             coalesce(bool_and(p.created_from_document_id IS NOT NULL AND p.last_sync_run_id IS NULL), false) AND count(*) = 1 AS from_ddt
           FROM public.products p WHERE p.company_id = d.seller_company_id AND btrim(coalesce(e.x->>'code','')) <> ''
             AND lower(btrim(p.code)) = lower(btrim(e.x->>'code'))) sp;
    v := v || jsonb_build_object('id', d.id, 'doc_number', d.doc_number, 'doc_date', d.doc_date, 'customer_code', d.customer_code,
           'customer_name', CASE WHEN v_rel IS NULL THEN NULL ELSE v_name END, 'existing_order_number', v_ex.number,
           'existing_order_id', v_ex.id, 'existing_order_danea_number', v_ex.danea_number, 'existing_order_date', v_ex.delivery_date,
           'existing_order_linkable', v_linkable, 'ignored_at', v_ign,
           'lines', v_lines, 'candidates', v_cands);
  END LOOP;
  RETURN v;
END $function$;