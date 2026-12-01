-- Importazione dell'elenco Prodotti Danea da foglio (danea_apply_product_sheet) provata su 3 EMME ROMA SRL
-- con un archivio Danea temporaneo. Il blocco termina SEMPRE con un errore: nessun dato resta salvato.
DO $$
DECLARE c uuid; u uuid; a uuid; pa uuid; pb uuid; pe uuid; pd uuid; out1 jsonb; res jsonb := '{}';
BEGIN
  SELECT id INTO c FROM public.companies WHERE legal_name = '3 EMME ROMA SRL';
  SELECT m.user_id INTO u FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.role = 'amministratore'
    WHERE m.company_id = c AND m.status = 'attivo' ORDER BY m.created_at LIMIT 1;
  INSERT INTO public.danea_archives (company_id, name, is_internal, is_default, created_by) VALUES (c, 'TEST Foglio', false, false, u) RETURNING id INTO a;
  INSERT INTO public.products (company_id, archive_id, code, description, danea_um, origin) VALUES (c, a, 'T-A', 'VECCHIO NOME', 'kg', 'danea') RETURNING id INTO pa;
  INSERT INTO public.products (company_id, archive_id, code, description, danea_um, origin) VALUES (c, a, 'T-B', 'DA TOGLIERE NEL FILE', 'kg', 'danea') RETURNING id INTO pb;
  INSERT INTO public.products (company_id, archive_id, code, description, danea_um, origin) VALUES (c, a, 'T-E', 'ASSENTE DAL FILE', 'kg', 'danea') RETURNING id INTO pe;
  INSERT INTO public.products (company_id, archive_id, code, description, danea_um, origin) VALUES (c, a, 'T-D', 'ASSENTE NON SCELTO', 'kg', 'danea') RETURNING id INTO pd;

  out1 := public.danea_apply_product_sheet(c, a, u, 'Elenco prodotti Danea (.ods)', 3, jsonb_build_array(
    jsonb_build_object('code', 'T-NEW', 'description', 'FRAGOLINE IT VASCH.', 'um', 'pz', 'vat_code', '4', 'category', 'FRUTTA', 'publish', true),
    jsonb_build_object('code', 'T-A', 'description', 'NOME NUOVO', 'um', 'kg', 'publish', true),
    jsonb_build_object('code', 'T-B', 'description', 'DA TOGLIERE NEL FILE', 'publish', false)), ARRAY[pe], true);
  res := res || jsonb_build_object('01_esito', out1 - 'run_id',
    '02_nuovo', (SELECT jsonb_build_object('um', danea_um, 'iva', vat_code, 'stato', publish_status, 'origine', origin, 'prezzi', (SELECT count(*) FROM public.product_prices pp WHERE pp.product_id = p.id), 'um_vendita', (SELECT count(*) FROM public.product_sale_units s WHERE s.product_id = p.id)) FROM public.products p WHERE archive_id = a AND code = 'T-NEW'),
    '03_aggiornato', (SELECT jsonb_build_object('descrizione', description, 'stato', publish_status) FROM public.products WHERE id = pa),
    '04_ecommerce_no', (SELECT jsonb_build_object('stato', publish_status, 'tolto_il', unpublished_at IS NOT NULL) FROM public.products WHERE id = pb),
    '05_assente_scelto', (SELECT publish_status FROM public.products WHERE id = pe),
    '06_assente_non_scelto', (SELECT publish_status FROM public.products WHERE id = pd),
    '07_storico', (SELECT jsonb_build_object('fonte', source, 'modo', mode, 'esito', outcome, 'ricevuti', received_count, 'nuovi', created_count, 'aggiornati', updated_count, 'tolti', unpublished_count) FROM public.danea_sync_runs WHERE id = (out1->>'run_id')::uuid),
    '08_righe_totali', (SELECT count(*) FROM public.products WHERE archive_id = a));

  BEGIN
    PERFORM public.danea_apply_product_sheet(c, a, u, 'x', 2, jsonb_build_array(
      jsonb_build_object('code', 'T-NEW2', 'description', 'VALIDO', 'publish', true),
      jsonb_build_object('code', 'T-NEW3', 'description', '', 'publish', true)), '{}', false);
    res := res || jsonb_build_object('09_riga_non_valida', 'SALVATO (ERRORE)');
  EXCEPTION WHEN OTHERS THEN
    res := res || jsonb_build_object('09_riga_non_valida', SQLERRM, '10_nulla_salvato', NOT EXISTS (SELECT 1 FROM public.products WHERE archive_id = a AND code = 'T-NEW2'));
  END;

  -- Secondo passaggio con lo stesso file: nessun doppione.
  PERFORM public.danea_apply_product_sheet(c, a, u, 'x', 1, jsonb_build_array(jsonb_build_object('code', 'T-NEW', 'description', 'FRAGOLINE IT VASCH.', 'um', 'pz', 'publish', true)), '{}', false);
  res := res || jsonb_build_object('11_righe_dopo_ripetizione', (SELECT count(*) FROM public.products WHERE archive_id = a));

  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM public.danea_apply_product_sheet(c, a, u, 'x', 0, '[]', '{}', false);
    res := res || jsonb_build_object('12_utente_normale', 'ESEGUITO (ERRORE)');
  EXCEPTION WHEN OTHERS THEN RESET ROLE; res := res || jsonb_build_object('12_utente_normale', SQLERRM); END;
  RESET ROLE;
  RAISE EXCEPTION 'TEST_ROLLBACK %', jsonb_pretty(res);
END $$;
