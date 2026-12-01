-- «Crea prodotto da DDT» provato su 3 EMME ROMA SRL con dati temporanei (archivio Danea, DDT, giro di importazione).
-- Il blocco termina SEMPRE con un errore: nessun dato resta salvato. L'importazione Danea è riprodotta con lo stesso
-- upsert su (company_id, archive_id, code) e gli stessi campi di src/lib/danea-import.server.ts (mai b2b_visible).
DO $$
DECLARE c uuid; u uuid; a uuid; d1 uuid; d2 uuid; r uuid; p1 uuid; res jsonb := '{}'; v_err text;
BEGIN
  SELECT id INTO c FROM public.companies WHERE legal_name = '3 EMME ROMA SRL';
  SELECT m.user_id INTO u FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.role = 'amministratore'
    WHERE m.company_id = c AND m.status = 'attivo' ORDER BY m.created_at LIMIT 1;
  INSERT INTO public.danea_archives (company_id, name, is_internal, is_default, created_by) VALUES (c, 'TEST Danea', false, false, u) RETURNING id INTO a;
  INSERT INTO public.danea_sync_runs (company_id, archive_id, mode, source, outcome, imported_by) VALUES (c, a, 'full', 'manuale', 'in_corso', u) RETURNING id INTO r;
  INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, link_status, lines)
  VALUES ('trevi_incassi', 'test-prod-1', c, 'ddt', 'T1', current_date, 'ZZZ', 'da_controllare', jsonb_build_array(
    jsonb_build_object('code', ' T-NEW-1 ', 'description', 'Prova da DDT', 'qty', 1, 'um', 'KG', 'um_normalized', 'kg', 'price', 9.9),
    jsonb_build_object('code', '', 'description', 'Senza codice', 'qty', 1, 'um_normalized', 'kg'),
    jsonb_build_object('code', 'T-NEW-2', 'description', 'Senza um', 'qty', 1, 'um', '??', 'um_normalized', null))) RETURNING id INTO d1;
  INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, link_status, lines)
  VALUES ('trevi_incassi', 'test-prod-2', c, 'ddt', 'T2', current_date, 'ZZZ', 'da_controllare', jsonb_build_array(
    jsonb_build_object('code', 't-new-1', 'description', 'Stesso codice', 'qty', 1, 'um', 'KG', 'um_normalized', 'kg'))) RETURNING id INTO d2;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('amministratore', public.is_company_admin(c));
  p1 := public.create_product_from_document_line(d1, 0);
  res := res || jsonb_build_object('01_creato', (SELECT jsonb_build_object('code', code, 'um', danea_um, 'stato', publish_status, 'b2b_visible', b2b_visible,
     'categoria', category, 'prezzi', (SELECT count(*) FROM public.product_prices pp WHERE pp.product_id = p.id), 'archivio_test', archive_id = a, 'origine', origin) FROM public.products p WHERE id = p1));
  BEGIN PERFORM public.create_product_from_document_line(d2, 0); res := res || jsonb_build_object('02_secondo_ddt', 'CREATO (ERRORE)');
  EXCEPTION WHEN OTHERS THEN res := res || jsonb_build_object('02_secondo_ddt', SQLERRM); END;
  BEGIN PERFORM public.create_product_from_document_line(d1, 1); res := res || jsonb_build_object('03_senza_codice', 'CREATO (ERRORE)');
  EXCEPTION WHEN OTHERS THEN res := res || jsonb_build_object('03_senza_codice', SQLERRM); END;
  BEGIN PERFORM public.create_product_from_document_line(d1, 2); res := res || jsonb_build_object('04_senza_um', 'CREATO (ERRORE)');
  EXCEPTION WHEN OTHERS THEN res := res || jsonb_build_object('04_senza_um', SQLERRM); END;
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  BEGIN PERFORM public.create_product_from_document_line(d1, 0); res := res || jsonb_build_object('05_senza_utente', 'CREATO (ERRORE)');
  EXCEPTION WHEN OTHERS THEN res := res || jsonb_build_object('05_senza_utente', SQLERRM); END;
  RESET ROLE;

  -- Importazione Danea successiva con lo stesso codice (stesso upsert dell'import).
  INSERT INTO public.products (company_id, archive_id, danea_internal_id, code, description, category, danea_um, origin, publish_status, unpublished_at, last_received_at, last_sync_run_id)
  VALUES (c, a, '4711', 'T-NEW-1', 'DESCRIZIONE DANEA', 'FRUTTA', 'kg', 'danea', 'pubblicato', NULL, now(), r)
  ON CONFLICT (company_id, archive_id, code) DO UPDATE SET danea_internal_id = EXCLUDED.danea_internal_id, description = EXCLUDED.description,
    category = EXCLUDED.category, danea_um = EXCLUDED.danea_um, origin = EXCLUDED.origin, publish_status = EXCLUDED.publish_status,
    unpublished_at = EXCLUDED.unpublished_at, last_received_at = EXCLUDED.last_received_at, last_sync_run_id = EXCLUDED.last_sync_run_id;
  res := res || jsonb_build_object('06_dopo_import', (SELECT jsonb_build_object('righe_con_codice', count(*), 'stessa_riga', bool_and(id = p1),
     'descrizione', min(description), 'id_danea', min(danea_internal_id), 'stato', min(publish_status::text), 'b2b_visible', bool_or(b2b_visible),
     'da_completare', bool_or(created_from_document_id IS NOT NULL AND last_sync_run_id IS NULL))
     FROM public.products WHERE company_id = c AND lower(btrim(code)) = 't-new-1'));
  RAISE EXCEPTION 'PRODUCT_FROM_DDT_TEST %', res::text;
END $$;
