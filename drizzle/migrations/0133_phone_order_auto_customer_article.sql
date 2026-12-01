-- True only inside create_phone_order_from_document: the flag names buyer and seller, and the caller must be
-- an active member of that seller with an operational relation to that buyer.
CREATE OR REPLACE FUNCTION public._phone_order_catalog_actor(_buyer uuid, _seller uuid DEFAULT NULL)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v text := COALESCE(current_setting('app.phone_order_catalog_add', true), ''); s uuid;
BEGIN
  IF v = '' OR auth.uid() IS NULL OR _buyer IS NULL OR split_part(v, ':', 1) <> _buyer::text THEN RETURN false; END IF;
  BEGIN s := split_part(v, ':', 2)::uuid; EXCEPTION WHEN OTHERS THEN RETURN false; END;
  IF _seller IS NOT NULL AND s <> _seller THEN RETURN false; END IF;
  RETURN public.is_company_member(s) AND public.relation_is_operational(s, _buyer);
END $function$;
REVOKE ALL ON FUNCTION public._phone_order_catalog_actor(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Customer article for one DDT line of a phone order: reuses add_catalog_product_to_own_products, never duplicates.
CREATE OR REPLACE FUNCTION public._phone_order_customer_link(_document_id uuid, _seller uuid, _buyer uuid, _code text, _um text, _line integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_code text := NULLIF(btrim(coalesce(_code, '')), ''); v_n int; v_link uuid; v_sp uuid; v_unit uuid; res jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_member(_seller) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
  IF v_code IS NULL THEN RAISE EXCEPTION 'Righe da abbinare: riga % (senza codice)', _line; END IF;
  SELECT count(*), min(l.id::text)::uuid INTO v_n, v_link
    FROM public.products sp JOIN public.product_supplier_links l ON l.b2b_item_id = sp.id AND l.company_id = _buyer AND l.supplier_company_id = _seller AND l.is_active
   WHERE sp.company_id = _seller AND lower(btrim(sp.code)) = lower(v_code);
  IF v_n = 1 THEN RETURN v_link; END IF;
  IF v_n > 1 THEN RAISE EXCEPTION 'Riga %: il cliente ha più articoli con il codice %: da controllare', _line, v_code; END IF;
  SELECT count(*), min(sp.id::text)::uuid INTO v_n, v_sp FROM public.products sp
   WHERE sp.company_id = _seller AND lower(btrim(sp.code)) = lower(v_code);
  IF v_n = 0 THEN RAISE EXCEPTION 'Righe da abbinare: riga % (prodotto % non trovato in catalogo)', _line, v_code; END IF;
  IF v_n > 1 THEN RAISE EXCEPTION 'Riga %: il codice % è presente in più prodotti o archivi: da controllare', _line, v_code; END IF;
  IF NOT public.b2b_item_purchasable(_seller, _buyer, v_sp) THEN
    RAISE EXCEPTION 'Riga %: il prodotto % è nascosto o non vendibile a questo cliente', _line, v_code; END IF;
  SELECT u.id INTO v_unit FROM public.units_of_measure u
   WHERE u.company_id = _buyer AND u.status = 'attivo' AND lower(btrim(u.code)) = lower(btrim(coalesce(_um, '')))
   ORDER BY u.created_at LIMIT 1;
  PERFORM set_config('app.phone_order_catalog_add', _buyer::text || ':' || _seller::text, true);
  res := public.add_catalog_product_to_own_products(_buyer, _seller, v_sp, NULL, NULL, v_unit, NULL, NULL);
  PERFORM set_config('app.phone_order_catalog_add', '', true);
  v_link := NULLIF(res->>'link_id', '')::uuid;
  IF res->>'status' NOT IN ('created', 'linked') OR v_link IS NULL THEN
    RAISE EXCEPTION 'Riga %: articolo del cliente per il codice % da controllare (collegamento esistente incerto)', _line, v_code; END IF;
  IF (res->>'created_product')::boolean THEN
    UPDATE public.products SET created_from_document_id = _document_id WHERE id = (res->>'product_id')::uuid AND company_id = _buyer;
  END IF;
  RETURN v_link;
END $function$;
REVOKE ALL ON FUNCTION public._phone_order_customer_link(uuid, uuid, uuid, text, text, integer) FROM PUBLIC, anon, authenticated;

-- Minimal, exact edits of existing functions: each old fragment must occur exactly once, otherwise the migration stops.
DO $mig$
DECLARE p record; v_def text; v_oid oid; v_cnt int;
BEGIN
  FOR p IN SELECT * FROM (VALUES
    ('add_catalog_product_to_own_products', $o$              AND public.has_company_role(_buyer_company_id, 'operatore'::public.app_role)) THEN$o$, $n$              AND public.has_company_role(_buyer_company_id, 'operatore'::public.app_role))
     AND NOT public._phone_order_catalog_actor(_buyer_company_id, _seller_company_id) THEN$n$),
    ('ensure_internal_archive', $o$  IF NOT public.is_company_member(_company_id) THEN$o$, $n$  IF NOT public.is_company_member(_company_id) AND NOT public._phone_order_catalog_actor(_company_id) THEN$n$),
    ('next_internal_product_code', $o$  IF NOT public.is_company_member(_company_id) THEN$o$, $n$  IF NOT public.is_company_member(_company_id) AND NOT public._phone_order_catalog_actor(_company_id) THEN$n$),
    ('create_phone_order_from_document', $o$    IF v_link IS NULL OR NOT EXISTS (SELECT 1 FROM public.product_supplier_links ll$o$, $n$    IF v_link IS NULL THEN
      v_link := public._phone_order_customer_link(d.id, d.seller_company_id, r.buyer_company_id, e.x->>'code', v_um, e.idx + 1);
    END IF;
    IF v_link IS NULL OR NOT EXISTS (SELECT 1 FROM public.product_supplier_links ll$n$),
    ('incassi_pending_documents', $o$'seller_product_from_ddt', sp.from_ddt)$o$, $n$'seller_product_from_ddt', sp.from_ddt,
             'customer_link_count', cl.n,
             'auto_create', v_rel IS NOT NULL AND sp.n = 1 AND cl.n = 0 AND public.b2b_item_purchasable(d.seller_company_id, v_buyer, sp.pid))$n$),
    ('incassi_pending_documents', $o$CROSS JOIN LATERAL (SELECT count(*)::int AS n,$o$, $n$CROSS JOIN LATERAL (SELECT count(*)::int AS n, min(p.id::text)::uuid AS pid,$n$),
    ('incassi_pending_documents', $o$             AND lower(btrim(p.code)) = lower(btrim(e.x->>'code'))) sp;$o$, $n$             AND lower(btrim(p.code)) = lower(btrim(e.x->>'code'))) sp
      CROSS JOIN LATERAL (SELECT count(*)::int AS n FROM public.products p2
             JOIN public.product_supplier_links l2 ON l2.b2b_item_id = p2.id AND l2.company_id = v_buyer AND l2.supplier_company_id = d.seller_company_id AND l2.is_active
           WHERE v_buyer IS NOT NULL AND p2.company_id = d.seller_company_id AND btrim(coalesce(e.x->>'code','')) <> ''
             AND lower(btrim(p2.code)) = lower(btrim(e.x->>'code'))) cl;$n$)
  ) x(fname, old_txt, new_txt) LOOP
    SELECT count(*), (array_agg(pr.oid))[1] INTO v_cnt, v_oid FROM pg_proc pr WHERE pr.pronamespace = 'public'::regnamespace AND pr.proname = p.fname;
    IF v_cnt <> 1 THEN RAISE EXCEPTION 'Funzione % non univoca', p.fname; END IF;
    v_def := pg_get_functiondef(v_oid);
    IF (length(v_def) - length(replace(v_def, p.old_txt, ''))) <> length(p.old_txt) THEN
      RAISE EXCEPTION 'Frammento atteso non trovato una sola volta in %', p.fname; END IF;
    EXECUTE replace(v_def, p.old_txt, p.new_txt);
  END LOOP;
END $mig$;