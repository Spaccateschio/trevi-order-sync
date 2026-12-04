-- Postazioni delle tramogge: prove dentro una transazione annullata (il DO termina SEMPRE con un errore: nulla resta salvato).
-- Venditore con una postazione di prova; ordine annullato di 3 EMME ROMA SRL rimesso «inviato» solo dentro la transazione.
-- Il venditore ha un solo membro: il «secondo preparatore» è simulato mettendo la postazione a nome di un altro membro.
-- Va eseguito con lo strumento del database. Esito atteso in hopper_stations.expected.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  u_a uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758';
  o_t uuid; st uuid; k uuid; m_x uuid; it uuid; res jsonb := '{}'; j jsonb; pids uuid[]; pid uuid; n int; e text; sig text; a1 text; a2 text; fp_before text; fp_after text;
BEGIN
  SELECT md5(string_agg(to_jsonb(i)::text, '|' ORDER BY i.id)) INTO fp_before FROM public.purchase_order_items i;
  SELECT id INTO m_x FROM public.company_members WHERE company_id = c_b AND user_id = u_b;
  res := jsonb_build_object('00_chiave_reale', (SELECT jsonb_agg(jsonb_build_object('postazione', s.name, 'stato', k2.status) ORDER BY k2.created_at) FROM public.hopper_read_keys k2 JOIN public.hopper_stations s ON s.id = k2.station_id WHERE k2.company_id = c_s),
    '00_tramogge_reali', (SELECT jsonb_agg(h.board_code || '@' || s.name ORDER BY h.board_code) FROM public.hoppers h JOIN public.hopper_stations s ON s.id = h.station_id WHERE h.company_id = c_s));

  SELECT o.id INTO o_t FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = c_s
   WHERE o.company_id = c_b AND o.origin = 'cliente' AND o.sent_at IS NOT NULL AND o.status = 'annullato'
     AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_documents d WHERE d.purchase_order_id = o.id)
     AND EXISTS (SELECT 1 FROM public.purchase_order_items i JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id JOIN public.products sp ON sp.id = l.b2b_item_id AND sp.company_id = c_s
                  WHERE i.order_id = o.id AND lower(btrim(coalesce(i.purchase_unit_code,''))) = lower(btrim(coalesce(sp.danea_um,''))))
   ORDER BY o.sent_at DESC LIMIT 1;
  UPDATE public.purchase_orders SET status = 'inviato', danea_exported_at = NULL WHERE id = o_t;
  UPDATE public.order_preparation_lines SET state = 'pending' WHERE order_id = o_t;
  UPDATE public.order_preparations SET assigned_member_id = NULL, ready_at = NULL WHERE order_id = o_t;
  sig := public.preparation_order_signature(o_t);
  SELECT array_agg(DISTINCT l.b2b_item_id) INTO pids FROM public.purchase_order_items i JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
    JOIN public.products pr ON pr.id = l.b2b_item_id AND pr.company_id = c_s WHERE i.order_id = o_t;

  -- Postazione di prova con le sue tramogge e la sua chiave.
  SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  st := public.manage_hopper_station(c_s, 'create', NULL, 'Postazione prova');
  n := 0;
  FOREACH pid IN ARRAY pids LOOP
    n := n + 1; PERFORM public.manage_hopper(c_s, 'create', NULL, 'Prova ' || n, pid, 'P' || n, NULL, st);
  END LOOP;
  BEGIN PERFORM public.manage_hopper(c_s, 'create', NULL, 'Doppia', (SELECT product_id FROM public.hoppers WHERE station_id = st LIMIT 1), 'p1', NULL, st); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('01_tramogge_di_prova', n, '01_codice_scheda_doppio', e);
  BEGIN PERFORM public.manage_hopper_station(c_s, 'create', NULL, 'postazione 1'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('01_nome_doppio', e);
  RESET ROLE;
  k := public.hopper_key_rotate(c_s, u_a, 'trm_prova0000000', repeat('a', 64), repeat('b', 32), st);
  res := res || jsonb_build_object('02_chiavi_attive_azienda', (SELECT count(*) FROM public.hopper_read_keys WHERE company_id = c_s AND status = 'attivo'));

  -- Nessuno sulla postazione.
  j := public.hopper_station_order(k);
  res := res || jsonb_build_object('03_libera', jsonb_build_object('preparatore', j->'station'->'holder', 'ordine', j->'order', 'accese', (SELECT count(*) FROM jsonb_array_elements(j->'hoppers') h WHERE (h->>'lit')::boolean)));

  -- Il preparatore sceglie la postazione: ancora nessun ordine sulla scheda.
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('04_scelta', public.choose_hopper_station(st)->>'result', '04_presa_ordine', public.take_order_preparation(o_t)->>'result');
  RESET ROLE; j := public.hopper_station_order(k);
  res := res || jsonb_build_object('04_sulla_lista', jsonb_build_object('preparatore_presente', j->'station'->>'holder' IS NOT NULL, 'ordine', j->'order'));

  -- Entra nell'ordine: la scheda lo riceve.
  SET LOCAL ROLE authenticated; e := public.hopper_station_signal(st, o_t); RESET ROLE;
  j := public.hopper_station_order(k); a1 := j->'order'->>'assignment';
  res := res || jsonb_build_object('05_dentro', jsonb_build_object('segnale', e, 'numero_presente', j->'order'->>'number' IS NOT NULL, 'righe', jsonb_array_length(j->'order'->'lines'),
    'su_tramoggia_da_preparare', (SELECT count(*) FROM jsonb_array_elements(j->'order'->'lines') l WHERE l->>'boardCode' IS NOT NULL AND l->>'manualReason' IS NULL AND (l->>'pending')::boolean),
    'accese', (SELECT count(*) FROM jsonb_array_elements(j->'hoppers') h WHERE (h->>'lit')::boolean), 'assegnazione_presente', a1 IS NOT NULL));
  SET LOCAL ROLE authenticated; PERFORM public.hopper_station_signal(st, o_t); RESET ROLE;
  res := res || jsonb_build_object('06_rilettura_stessa_assegnazione', public.hopper_station_order(k)->'order'->>'assignment' = a1);

  -- Conferma di un articolo su tramoggia.
  SELECT (l->>'itemId')::uuid INTO it FROM jsonb_array_elements(j->'order'->'lines') l WHERE l->>'boardCode' IS NOT NULL AND l->>'manualReason' IS NULL LIMIT 1;
  SELECT coalesce((SELECT version FROM public.order_preparation_lines WHERE item_id = it), 0) INTO n;
  SET LOCAL ROLE authenticated;
  PERFORM public.manage_order_preparation(o_t, 'confirm', sig, 0, it, n, NULL, 1, NULL);
  RESET ROLE; j := public.hopper_station_order(k);
  res := res || jsonb_build_object('07_dopo_conferma', jsonb_build_object('ordine_ancora_presente', j->'order' <> 'null'::jsonb,
    'riga_da_preparare', (SELECT l->'pending' FROM jsonb_array_elements(coalesce(j->'order'->'lines', '[]')) l WHERE (l->>'itemId')::uuid = it),
    'accese', (SELECT count(*) FROM jsonb_array_elements(j->'hoppers') h WHERE (h->>'lit')::boolean)));
  SET LOCAL ROLE authenticated;
  PERFORM public.manage_order_preparation(o_t, 'unlock', sig, 0, it, n + 1, NULL, NULL, NULL);

  -- Torna alla lista e rientra: tutto spento, poi nuova assegnazione (buzzer di nuovo).
  PERFORM public.hopper_station_signal(st, NULL); RESET ROLE; j := public.hopper_station_order(k);
  res := res || jsonb_build_object('08_lista', jsonb_build_object('ordine', j->'order', 'postazione_ancora_sua', j->'station'->>'holder' IS NOT NULL, 'accese', (SELECT count(*) FROM jsonb_array_elements(j->'hoppers') h WHERE (h->>'lit')::boolean)));
  SET LOCAL ROLE authenticated; PERFORM public.hopper_station_signal(st, o_t); RESET ROLE;
  a2 := public.hopper_station_order(k)->'order'->>'assignment';
  res := res || jsonb_build_object('09_rientro_nuova_assegnazione', a2 IS NOT NULL AND a2 <> a1);

  -- Scaricato da Danea: la scheda non riceve più l'ordine.
  UPDATE public.purchase_orders SET danea_exported_at = now() WHERE id = o_t;
  res := res || jsonb_build_object('10_danea_ordine', public.hopper_station_order(k)->'order');
  UPDATE public.purchase_orders SET danea_exported_at = NULL WHERE id = o_t;

  -- Postazione tenuta da un altro: non si prende, il segnale non la ricrea, la scheda non mostra un ordine non suo.
  UPDATE public.hopper_station_sessions SET member_id = m_x, last_seen_at = now() WHERE station_id = st;
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('11_in_uso', public.choose_hopper_station(st)->>'result', '11_segnale', public.hopper_station_signal(st, o_t),
    '11_elenco', (SELECT jsonb_build_object('mia', x->'mine', 'occupata', x->>'holderName' IS NOT NULL) FROM jsonb_array_elements(public.hopper_stations_overview(c_s)->'stations') x WHERE (x->>'id')::uuid = st));
  BEGIN PERFORM public.manage_hopper_station(c_s, 'set_active', st, NULL, false); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := left(SQLERRM, 22); END;
  RESET ROLE;
  res := res || jsonb_build_object('11_disattivare_in_uso', e, '11_ordine_sulla_scheda', public.hopper_station_order(k)->'order');

  -- Due minuti senza segnale: la postazione risulta libera e un altro può sceglierla.
  UPDATE public.hopper_station_sessions SET last_seen_at = now() - interval '121 seconds' WHERE station_id = st;
  res := res || jsonb_build_object('12_silenzio_preparatore', public.hopper_station_order(k)->'station'->'holder');
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('12_scelta_dopo_silenzio', public.choose_hopper_station(st)->>'result');

  -- «Libera postazione» dell'amministratore: chi la teneva non la riprende da solo.
  PERFORM public.free_hopper_station(st);
  res := res || jsonb_build_object('13_segnale_dopo_liberazione', public.hopper_station_signal(st, o_t));
  BEGIN PERFORM public.free_hopper_station(st); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  RESET ROLE;
  res := res || jsonb_build_object('13_gia_libera', e, '13_scheda', public.hopper_station_order(k)->'station'->'holder');

  -- Rilascio dell'ordine: la scheda torna in attesa.
  SET LOCAL ROLE authenticated; PERFORM public.choose_hopper_station(st); PERFORM public.hopper_station_signal(st, o_t); PERFORM public.release_order_preparation(o_t); RESET ROLE;
  res := res || jsonb_build_object('14_rilasciato_ordine', public.hopper_station_order(k)->'order');
  SET LOCAL ROLE authenticated; res := res || jsonb_build_object('14_lascia_postazione', public.leave_hopper_station(st)); RESET ROLE;

  -- Estraneo (3 EMME, solo Compro): nessun accesso.
  SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.choose_hopper_station(st); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END; res := res || jsonb_build_object('15a_scelta', e);
  BEGIN PERFORM public.hopper_stations_overview(c_s); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END; res := res || jsonb_build_object('15b_elenco', e);
  BEGIN PERFORM public.free_hopper_station(st); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END; res := res || jsonb_build_object('15c_libera', e);
  BEGIN PERFORM public.manage_hopper_station(c_s, 'rename', st, 'Mia'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END; res := res || jsonb_build_object('15d_rinomina', e);
  BEGIN PERFORM 1 FROM public.hopper_station_sessions; e := 'LEGGIBILE'; EXCEPTION WHEN OTHERS THEN e := 'non leggibile'; END; res := res || jsonb_build_object('15e_presenze_dal_browser', e);
  BEGIN PERFORM public.hopper_station_order(k); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := 'rifiutato'; END; res := res || jsonb_build_object('15f_porta_dal_browser', e);
  res := res || jsonb_build_object('15g_postazioni_visibili', (SELECT count(*) FROM public.hopper_stations));
  RESET ROLE;

  SELECT md5(string_agg(to_jsonb(i)::text, '|' ORDER BY i.id)) INTO fp_after FROM public.purchase_order_items i;
  res := res || jsonb_build_object('16_righe_ordine_invariate', fp_before = fp_after);
  RAISE EXCEPTION 'ESITO %', res;
END $$;
