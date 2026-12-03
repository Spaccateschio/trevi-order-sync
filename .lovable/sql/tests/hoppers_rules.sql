-- Regole «Tramogge» provate dentro una transazione annullata: si scrive solo nelle tabelle nuove (hoppers, chiavi, registro).
-- Ordini, righe, Preparazione di trevi srl vengono solo letti; il controllo 16 lo dimostra. Va eseguito con lo strumento del database
-- (psql non può assumere il ruolo «authenticated»). Esito atteso in hoppers_rules.expected. Il DO termina SEMPRE con un errore: nulla resta salvato.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  u_s uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758';
  p_cil uuid := '97c85916-fabf-4546-8fec-1dc4c2de9f0d'; p_mel uuid := 'cf664328-9fcf-488c-8d50-b0bc72bea4cb'; p_lim uuid := '376dd3a3-abca-4ddd-9107-57640624c22b';
  o_alder uuid := '2a11c56b-a813-4d5e-8cc9-e13695b536d4'; o_lim uuid := 'fdb3ad78-3b6e-4531-ab2e-324e312b48b2'; o_zia uuid := 'e8104160-f0d7-4ba8-aa76-ab152e179add';
  h1 uuid; h2 uuid; h3 uuid; k1 uuid; k2 uuid; res jsonb := '{}'; e text; n int; j jsonb; fp_before text; fp_after text; ids uuid[];
BEGIN
  SELECT array_agg(o.id) INTO ids FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
   WHERE r.seller_company_id = c_s AND o.status IN ('inviato', 'parzialmente_consegnato');
  SELECT md5(string_agg(x, '|' ORDER BY x)) INTO fp_before FROM (
    SELECT to_jsonb(i)::text x FROM public.purchase_order_items i WHERE i.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(o)::text FROM public.purchase_orders o WHERE o.id = ANY (ids)
    UNION ALL SELECT to_jsonb(p)::text FROM public.order_preparations p WHERE p.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(l)::text FROM public.order_preparation_lines l WHERE l.order_id = ANY (ids)) t;

  -- 1. L'amministratore del venditore crea tre tramogge.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  h1 := public.manage_hopper(c_s, 'create', NULL, 'Ciliegino', p_cil, 'T1');
  h2 := public.manage_hopper(c_s, 'create', NULL, 'Limoni', p_lim, 'T2');
  h3 := public.manage_hopper(c_s, 'create', NULL, 'Melanzane', p_mel, 'T3');
  SELECT count(*) INTO n FROM public.hoppers WHERE company_id = c_s;
  res := res || jsonb_build_object('01_tramogge_create', n);

  -- 2. Lampadina in Hub: righe con tramoggia attiva (accese e «manuale»).
  SELECT jsonb_agg(jsonb_build_object('riga', i.product_name, 'scheda', m.board_code, 'manuale', m.manual_reason) ORDER BY i.product_name, i.id) INTO j
    FROM public.order_item_hoppers(ids) m JOIN public.purchase_order_items i ON i.id = m.item_id;
  res := res || jsonb_build_object('02_lampadine_hub', j);
  -- scritture dirette vietate
  BEGIN INSERT INTO public.hoppers (company_id, name, product_id, board_code) VALUES (c_s, 'x', p_cil, 'X'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := 'rifiutato'; END;
  res := res || jsonb_build_object('03_scrittura_diretta', e);
  BEGIN PERFORM 1 FROM public.hopper_read_keys; e := 'LEGGIBILE'; EXCEPTION WHEN OTHERS THEN e := 'non leggibile'; END;
  res := res || jsonb_build_object('04_chiavi_dal_browser', e);
  BEGIN PERFORM public.hopper_next_order(c_s); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := 'rifiutato'; END;
  res := res || jsonb_build_object('05_porta_dal_browser', e);
  BEGIN PERFORM public.manage_hopper(c_s, 'create', NULL, 'Altra azienda', (SELECT id FROM public.products WHERE company_id = c_b LIMIT 1), 'T9'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('06_articolo_di_altra_azienda', e);
  RESET ROLE;

  -- 7. Porta di lettura: ordine più vecchio, poi i successivi; stesso abbinamento della lampadina.
  j := public.hopper_next_order(c_s);
  res := res || jsonb_build_object('07_primo_ordine', jsonb_build_object('numero', j->>'number', 'cliente', j->>'legalName',
    'righe', (SELECT jsonb_agg(jsonb_build_object('riga', l->>'description', 'scheda', l->>'boardCode', 'manuale', l->>'manualReason') ORDER BY l->>'description') FROM jsonb_array_elements(j->'lines') l)));
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM (
    (SELECT (l->>'itemId')::uuid, l->>'boardCode', l->>'manualReason' FROM jsonb_array_elements(j->'lines') l WHERE l->>'boardCode' IS NOT NULL
     EXCEPT SELECT m.item_id, m.board_code, m.manual_reason FROM public.order_item_hoppers(ARRAY[(j->>'id')::uuid]) m)
    UNION ALL
    (SELECT m.item_id, m.board_code, m.manual_reason FROM public.order_item_hoppers(ARRAY[(j->>'id')::uuid]) m
     EXCEPT SELECT (l->>'itemId')::uuid, l->>'boardCode', l->>'manualReason' FROM jsonb_array_elements(j->'lines') l WHERE l->>'boardCode' IS NOT NULL)) d;
  RESET ROLE;
  res := res || jsonb_build_object('08_differenze_porta_lampadina', n,
    '09_campi_riga', (SELECT jsonb_agg(k ORDER BY k) FROM jsonb_object_keys(j->'lines'->0) k),
    '10_successivi', jsonb_build_array(public.hopper_next_order(c_s, o_alder)->>'number', public.hopper_next_order(c_s, o_lim)->>'number', public.hopper_next_order(c_s, o_zia)->>'number'));

  -- 11. Tramoggia disattivata: niente lampadina, l'ordine dei soli limoni esce dalla coda.
  SET LOCAL ROLE authenticated;
  PERFORM public.manage_hopper(c_s, 'set_active', h2, NULL, NULL, NULL, false);
  SELECT count(*) INTO n FROM public.order_item_hoppers(ARRAY[o_lim]);
  RESET ROLE;
  res := res || jsonb_build_object('11_disattivata', jsonb_build_object('lampadine_limoni', n, 'dopo_alder', public.hopper_next_order(c_s, o_alder)->>'number'));

  -- 12. Ordine «Pronto» in Preparazione: non viene più servito (scrittura di prova, annullata).
  BEGIN
    INSERT INTO public.order_preparations (order_id, company_id, ready_at) VALUES (o_alder, c_s, now())
    ON CONFLICT (order_id) DO UPDATE SET ready_at = now();
    e := public.hopper_next_order(c_s)->>'number';
  EXCEPTION WHEN OTHERS THEN e := 'non provato: ' || SQLERRM; END;
  res := res || jsonb_build_object('12_pronto_escluso_primo_diventa', e);

  -- 13. Un utente di un'altra azienda (3 EMME, solo Compro) non vede e non fa nulla.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO n FROM public.hoppers;
  res := res || jsonb_build_object('13a_tramogge_visibili_ad_altri', n, '13b_lampadine_visibili_ad_altri', (SELECT count(*) FROM public.order_item_hoppers(ids)));
  BEGIN PERFORM public.manage_hopper(c_s, 'set_active', h1, NULL, NULL, NULL, false); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('13c_modifica_altrui', e);
  BEGIN PERFORM public.manage_hopper(c_b, 'create', NULL, 'Mia', (SELECT id FROM public.products WHERE company_id = c_b LIMIT 1), 'T1'); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('13d_solo_compro', e);
  BEGIN PERFORM * FROM public.hopper_read_key_status(c_s); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('13e_stato_chiave_altrui', e);
  RESET ROLE;

  -- 14. Chiave: una sola attiva, rigenerare revoca la precedente, solo l'amministratore.
  k1 := public.hopper_key_rotate(c_s, u_s, 'trm_aaaaaaaaaaaa', repeat('a', 64), repeat('b', 32));
  k2 := public.hopper_key_rotate(c_s, u_s, 'trm_cccccccccccc', repeat('c', 64), repeat('d', 32));
  res := res || jsonb_build_object('14a_chiavi', (SELECT jsonb_agg(jsonb_build_object('prefisso', key_prefix, 'stato', status) ORDER BY key_prefix) FROM public.hopper_read_keys WHERE company_id = c_s));
  BEGIN PERFORM public.hopper_key_rotate(c_s, u_b, 'trm_eeeeeeeeeeee', repeat('e', 64), repeat('f', 32)); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('14b_chiave_da_estraneo', e);
  BEGIN PERFORM public.hopper_key_rotate(c_b, u_b, 'trm_eeeeeeeeeeee', repeat('e', 64), repeat('f', 32)); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('14c_chiave_solo_compro', e);
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('14d_stato_per_admin', (SELECT jsonb_build_object('prefisso', s.key_prefix, 'stato', s.status) FROM public.hopper_read_key_status(c_s) s));
  RESET ROLE;
  PERFORM public.hopper_key_revoke(c_s, u_s);
  res := res || jsonb_build_object('14e_attive_dopo_revoca', (SELECT count(*) FROM public.hopper_read_keys WHERE company_id = c_s AND status = 'attivo'),
    '14f_storico', (SELECT jsonb_agg(action ORDER BY action) FROM public.audit_events WHERE company_id = c_s AND entity_type = 'hopper_read_key' AND entity_id IN (k1, k2)));

  -- 15. Limiti: 61ª richiesta nel minuto oltre soglia; tentativi falliti contati su 10 minuti.
  FOR n IN 1..60 LOOP PERFORM public.hopper_key_touch(k2); END LOOP;
  res := res || jsonb_build_object('15a_richiesta_61', public.hopper_key_touch(k2), '15b_falliti_senza_incremento', public.hopper_rate_hit('fail:prova', 10, false));
  FOR n IN 1..10 LOOP PERFORM public.hopper_rate_hit('fail:prova', 10, true); END LOOP;
  res := res || jsonb_build_object('15c_falliti_dopo_10', public.hopper_rate_hit('fail:prova', 10, false));

  -- 16. Sola lettura: ordini, righe e Preparazione identici a prima.
  DELETE FROM public.order_preparations WHERE order_id = o_alder AND company_id = c_s AND ready_at IS NOT NULL AND assigned_member_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.order_preparation_lines l WHERE l.order_id = o_alder); -- toglie la riga di prova del punto 12
  SELECT md5(string_agg(x, '|' ORDER BY x)) INTO fp_after FROM (
    SELECT to_jsonb(i)::text x FROM public.purchase_order_items i WHERE i.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(o)::text FROM public.purchase_orders o WHERE o.id = ANY (ids)
    UNION ALL SELECT to_jsonb(p)::text FROM public.order_preparations p WHERE p.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(l)::text FROM public.order_preparation_lines l WHERE l.order_id = ANY (ids)) t;
  res := res || jsonb_build_object('16_ordini_e_preparazione_invariati', fp_before = fp_after);

  RAISE EXCEPTION 'ESITO %', jsonb_pretty(res);
END $$;
