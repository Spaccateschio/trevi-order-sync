-- Banco di prova tramogge: prove dentro una transazione annullata (il DO termina SEMPRE con un errore: nulla resta salvato).
-- Azienda, amministratore e tramogge si ricavano dai dati presenti (nell'app reale: trevi srl, l'unica con tramogge).
-- Nessuna scrittura su ordini, Preparazione o Danea. Esito atteso in hopper_test_commands.expected.
DO $$
DECLARE
  c_s uuid; u_admin uuid; u_member uuid; u_out uuid; st uuid; k uuid; h1 uuid; h2 uuid;
  res jsonb := '{}'; j jsonb; e text; n int; fp_before text; fp_after text; prep_before bigint; first_id uuid;
BEGIN
  SELECT md5(coalesce(string_agg(to_jsonb(i)::text, '|' ORDER BY i.id), '')) INTO fp_before FROM public.purchase_order_items i;
  SELECT count(*) INTO prep_before FROM public.order_preparations;
  SELECT h.company_id INTO c_s FROM public.hoppers h WHERE h.is_active GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1;
  SELECT m.user_id INTO u_admin FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.role = 'amministratore'
   WHERE m.company_id = c_s AND m.status::text = 'attivo' ORDER BY m.created_at LIMIT 1;
  SELECT m.user_id INTO u_member FROM public.company_members m
   WHERE m.company_id = c_s AND m.status::text = 'attivo' AND NOT EXISTS (SELECT 1 FROM public.company_member_roles r WHERE r.member_id = m.id AND r.role = 'amministratore') LIMIT 1;
  SELECT m.user_id INTO u_out FROM public.company_members m WHERE m.company_id <> c_s AND m.status::text = 'attivo'
     AND NOT EXISTS (SELECT 1 FROM public.company_members x WHERE x.user_id = m.user_id AND x.company_id = c_s) LIMIT 1;

  -- Postazione con chiave: quella esistente, oppure una di prova dentro la transazione.
  SELECT s.id INTO st FROM public.hopper_stations s WHERE s.company_id = c_s ORDER BY s.created_at, s.id LIMIT 1;
  UPDATE public.hoppers SET station_id = st WHERE company_id = c_s AND is_active AND station_id IS NULL;
  SELECT id INTO k FROM public.hopper_read_keys WHERE station_id = st AND status = 'attivo';
  IF k IS NULL THEN k := public.hopper_key_rotate(c_s, u_admin, 'trm_prova0000000', repeat('a', 64), repeat('b', 32), st); END IF;
  SELECT id INTO h1 FROM public.hoppers WHERE company_id = c_s AND is_active AND station_id = st ORDER BY board_code LIMIT 1;
  SELECT id INTO h2 FROM public.hoppers WHERE company_id = c_s AND is_active AND station_id = st AND id <> h1 ORDER BY board_code LIMIT 1;
  res := jsonb_build_object('00_tramogge_attive_postazione', (SELECT count(*) FROM public.hoppers WHERE company_id = c_s AND is_active AND station_id = st),
    '01_nessun_comando', public.hopper_test_command_for_key(k));

  -- L'amministratore invia: la scheda lo legge con i soli campi previsti.
  SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  first_id := (public.send_hopper_test_command(h1, 10, NULL)->>'id')::uuid;
  BEGIN PERFORM public.send_hopper_test_command(h1, 0, 'kg'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('03_quantita_zero', e);
  BEGIN INSERT INTO public.hopper_test_commands (company_id, hopper_id, codice_scheda, nome, quantita, unita, created_by) VALUES (c_s, h1, 'X', 'X', 1, 'kg', u_admin); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('04_scrittura_diretta', e, '05_ultimi_per_admin', jsonb_array_length(public.hopper_test_last_commands(c_s)),
    '05_righe_visibili_admin', (SELECT count(*) FROM public.hopper_test_commands));
  RESET ROLE;
  j := public.hopper_test_command_for_key(k);
  res := res || jsonb_build_object('02_comando', jsonb_build_object('campi', (SELECT string_agg(x, ',' ORDER BY x) FROM jsonb_object_keys(j) x), 'stesso_id', (j->>'id')::uuid = first_id,
    'codice_e_nome_della_tramoggia', (SELECT j->>'boardCode' = h.board_code AND j->>'name' = h.name FROM public.hoppers h WHERE h.id = h1),
    'quantita', j->'quantity', 'unita_del_prodotto', (SELECT j->>'unit' = coalesce(nullif(btrim(p.danea_um), ''), 'kg') FROM public.hoppers h JOIN public.products p ON p.id = h.product_id WHERE h.id = h1),
    'durata_ms', j->'durationMs', 'scade_dopo_secondi', (SELECT extract(epoch FROM expires_at - created_at) FROM public.hopper_test_commands WHERE id = first_id)));

  -- Membro non amministratore ed estraneo: rifiutati, e non vedono le righe.
  IF u_member IS NOT NULL THEN
    SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_member, 'role', 'authenticated')::text, true);
    BEGIN PERFORM public.send_hopper_test_command(h1, 5, 'kg'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
    SELECT count(*) INTO n FROM public.hopper_test_commands; RESET ROLE;
    res := res || jsonb_build_object('06_non_amministratore', e, '06_righe_visibili', n);
  ELSE res := res || jsonb_build_object('06_non_amministratore', 'non provato: nessun membro senza ruolo amministratore'); END IF;
  IF u_out IS NOT NULL THEN
    SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_out, 'role', 'authenticated')::text, true);
    BEGIN PERFORM public.send_hopper_test_command(h1, 5, 'kg'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
    SELECT count(*) INTO n FROM public.hopper_test_commands;
    BEGIN PERFORM public.hopper_test_last_commands(c_s); e := e || ' / elenco CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := e || ' / elenco: ' || SQLERRM; END;
    BEGIN PERFORM public.hopper_test_command_for_key(k); e := e || ' / lettura scheda CONSENTITA'; EXCEPTION WHEN OTHERS THEN e := e || ' / lettura scheda negata'; END;
    RESET ROLE;
    res := res || jsonb_build_object('07_altra_azienda', e, '07_righe_visibili', n);
  ELSE res := res || jsonb_build_object('07_altra_azienda', 'non provato: nessun utente di un''altra azienda'); END IF;

  -- Secondo clic su un'altra tramoggia: vale l'ultimo.
  IF h2 IS NOT NULL THEN
    UPDATE public.hopper_test_commands SET created_at = created_at - interval '2 seconds' WHERE id = first_id;
    SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
    PERFORM public.send_hopper_test_command(h2, 2.5, 'cs'); RESET ROLE;
    j := public.hopper_test_command_for_key(k);
    res := res || jsonb_build_object('08_vale_l_ultimo', jsonb_build_object('tramoggia_del_secondo', (SELECT j->>'boardCode' = board_code FROM public.hoppers WHERE id = h2), 'quantita', j->'quantity', 'unita', j->'unit'));
  END IF;

  -- Dopo la scadenza la scheda riceve null; tramoggia disattivata: null.
  UPDATE public.hopper_test_commands SET expires_at = now() - interval '1 second' WHERE company_id = c_s;
  res := res || jsonb_build_object('09_scaduto', public.hopper_test_command_for_key(k));
  SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  PERFORM public.send_hopper_test_command(h1, 1, 'kg'); RESET ROLE;
  UPDATE public.hoppers SET is_active = false WHERE id = h1;
  res := res || jsonb_build_object('10_tramoggia_disattivata', public.hopper_test_command_for_key(k));
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.send_hopper_test_command(h1, 1, 'kg'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  RESET ROLE;
  res := res || jsonb_build_object('10_invio_a_tramoggia_spenta', e);

  -- Contatore separato da quello degli ordini.
  DELETE FROM public.hopper_read_log WHERE bucket IN ('key:' || k, 'cmd:' || k);
  FOR n IN 1..30 LOOP PERFORM public.hopper_command_touch(k); END LOOP;
  res := res || jsonb_build_object('11_contatori', jsonb_build_object('comando_dopo_30', public.hopper_rate_hit('cmd:' || k, 1, false), 'ordine', public.hopper_rate_hit('key:' || k, 1, false)));

  SELECT md5(coalesce(string_agg(to_jsonb(i)::text, '|' ORDER BY i.id), '')) INTO fp_after FROM public.purchase_order_items i;
  res := res || jsonb_build_object('12_righe_ordine_intatte', fp_before = fp_after, '12_preparazioni_intatte', prep_before = (SELECT count(*) FROM public.order_preparations));
  RAISE EXCEPTION 'ESITO (annullato): %', jsonb_pretty(res);
END $$;
