DO $mig$
DECLARE v_def text;
  v_old text := '    UPDATE public.products SET created_from_document_id = _document_id WHERE id = (res->>''product_id'')::uuid AND company_id = _buyer;';
  v_new text := '    UPDATE public.products SET created_from_document_id = _document_id WHERE id = (res->>''product_id'')::uuid AND company_id = _buyer;
    -- Same write as manage_company_product_favorite (company-level star), only for the article just created.
    INSERT INTO public.company_product_favorites (company_id, product_id, created_by)
    VALUES (_buyer, (res->>''product_id'')::uuid, auth.uid())
    ON CONFLICT (company_id, product_id) DO NOTHING;';
BEGIN
  v_def := pg_get_functiondef('public._phone_order_customer_link(uuid, uuid, uuid, text, text, integer)'::regprocedure);
  IF (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) THEN RAISE EXCEPTION 'Frammento atteso non trovato una sola volta'; END IF;
  EXECUTE replace(v_def, v_old, v_new);
END $mig$;