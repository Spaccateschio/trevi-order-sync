-- Preferito sull'articolo del cliente creato da ordine telefonico. Cliente: 3 EMME ROMA SRL; di trevi srl si leggono solo prodotti.
-- Il DO termina SEMPRE con un errore: nessun dato resta salvato.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  u_s uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid; p_new uuid := 'f59fe247-8845-44b3-96d9-2f1ecd5fd707';
  d uuid; d2 uuid; o uuid; res jsonb := '{}'; n0 int; ids0 uuid[]; v_art uuid; v_old uuid;
BEGIN
  SELECT m.user_id INTO u_b FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.role = 'amministratore'
   WHERE m.company_id = c_b AND m.status = 'attivo' ORDER BY m.created_at LIMIT 1;
  SELECT count(*), array_agg(id ORDER BY id) INTO n0, ids0 FROM public.company_product_favorites WHERE company_id = c_b;
  SELECT l.product_id INTO v_old FROM public.product_supplier_links l JOIN public.products sp ON sp.id = l.b2b_item_id
   WHERE l.company_id = c_b AND l.supplier_company_id = c_s AND l.is_active AND sp.code = '0283';
  INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, link_status, lines)
  VALUES ('trevi_incassi', 'test-fav-1', c_s, 'ddt', 'TEST-F1', current_date, '1410', 'da_controllare', jsonb_build_array(
    jsonb_build_object('code', '0034', 'description', 'Nuovo', 'qty', 2, 'um', 'kg', 'um_normalized', 'kg', 'price', 1.5),
    jsonb_build_object('code', '0283', 'description', 'Già collegato', 'qty', 1, 'um', 'kg', 'um_normalized', 'kg', 'price', 2))) RETURNING id INTO d;
  INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, link_status, lines)
  VALUES ('trevi_incassi', 'test-fav-2', c_s, 'ddt', 'TEST-F2', current_date, '1410', 'da_controllare', jsonb_build_array(
    jsonb_build_object('code', '0034', 'description', 'Nuovo', 'qty', 3, 'um', 'kg', 'um_normalized', 'kg', 'price', 1.5))) RETURNING id INTO d2;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  o := public.create_phone_order_from_document(d, '{}'::jsonb);
  RESET ROLE;
  SELECT id INTO v_art FROM public.products WHERE company_id = c_b AND created_from_product_id = p_new;
  res := res || jsonb_build_object('01_dopo_primo_ordine', jsonb_build_object(
    'preferito_articolo_nuovo', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b AND product_id = v_art),
    'creato_da_utente_fornitore', (SELECT bool_and(created_by = u_s) FROM public.company_product_favorites WHERE company_id = c_b AND product_id = v_art),
    'preferiti_totali_delta', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b) - n0,
    'preferiti_precedenti_intatti', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b AND id = ANY(ids0)) = n0,
    'articolo_esistente_0283_preferito', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b AND product_id = v_old),
    'lotti_articolo_nuovo', (SELECT count(*) FROM public.stock_lots WHERE product_id = v_art)));
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  o := public.create_phone_order_from_document(d2, '{}'::jsonb);
  RESET ROLE;
  res := res || jsonb_build_object('02_dopo_secondo_ordine', jsonb_build_object(
    'preferito_articolo_nuovo', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b AND product_id = v_art),
    'preferiti_totali_delta', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b) - n0));
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  PERFORM public.manage_company_product_favorite(c_b, v_art, false);
  RESET ROLE;
  res := res || jsonb_build_object('03_il_cliente_lo_toglie', jsonb_build_object(
    'preferito_articolo_nuovo', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b AND product_id = v_art),
    'preferiti_totali_delta', (SELECT count(*) FROM public.company_product_favorites WHERE company_id = c_b) - n0));
  RAISE EXCEPTION 'PHONE_FAVORITE_TEST %', res::text;
END $$;
