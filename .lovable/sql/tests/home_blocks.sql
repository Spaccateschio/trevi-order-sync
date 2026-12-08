-- Home per ruolo: blocchi visibili (home_visible_blocks), dati riservati che non escono dal database, preferenze ripulite.
-- Va eseguita con lo strumento del database; il DO termina SEMPRE con un errore: nulla resta salvato.
-- Azienda: 3 EMME ROMA SRL se presente (app), altrimenti l'azienda di esempio della bozza. Mai altre aziende.
-- Il secondo collaboratore cambia ruolo tramite manage_company_collaborator (percorso reale, come titolare). Esito atteso in home_blocks.expected.
DO $$
DECLARE
  c uuid; u_o uuid; m_o uuid; u_2 uuid; m_2 uuid; u_x uuid;
  v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; res jsonb := '{}'; j jsonb; s jsonb; bad jsonb; v_err text; n int;
  kind text := 'null';
BEGIN
  SELECT co.id INTO c FROM public.companies co
   WHERE co.id IN ('052667cd-c742-43b4-87f9-02ef0527a1d5', '01000000-0000-4000-8000-000000000001')
   ORDER BY (co.id = '052667cd-c742-43b4-87f9-02ef0527a1d5') DESC LIMIT 1;
  SELECT m.id, m.user_id INTO m_o, u_o FROM public.company_ownerships o JOIN public.company_members m ON m.id = o.owner_member_id WHERE o.company_id = c;
  SELECT m.id, m.user_id INTO m_2, u_2 FROM public.company_members m WHERE m.company_id = c AND m.status = 'attivo' AND m.id <> m_o ORDER BY m.created_at, m.id LIMIT 1;
  SELECT m.user_id INTO u_x FROM public.company_members m WHERE m.company_id <> c
     AND NOT EXISTS (SELECT 1 FROM public.company_members k WHERE k.company_id = c AND k.user_id = m.user_id) ORDER BY m.created_at, m.id LIMIT 1;
  IF c IS NULL OR m_o IS NULL OR m_2 IS NULL OR u_x IS NULL THEN RAISE EXCEPTION 'Dati di prova mancanti'; END IF;

  PERFORM set_config('app.sell_approval', 'approved', true);
  UPDATE public.companies SET can_sell = true, can_buy = true WHERE id = c;
  INSERT INTO public.hub_contab_documenti (seller_company_id, documento_id, customer_code, tipo, sottotipo, numero, anno, data, totale, annullato)
  VALUES (c, 'prova-home-blocchi', 'PROVA', 'D', 'ddt', '999001', extract(year FROM v_day)::int, v_day, 100.50, false);
  INSERT INTO public.hub_contab_pagamenti (seller_company_id, pagamento_id, customer_code, data, importo, metodo)
  VALUES (c, 'prova-home-blocchi', 'PROVA', now(), 40.25, 'contanti');
  INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, lines)
  VALUES ('prova', 'prova-home-blocchi', c, 'ddt', '999001', v_day, 'PROVA',
    '[{"code":"PROVA-A","description":"Prodotto di prova A","qty":5,"um":"kg","price":2,"total":10},{"code":"PROVA-B","description":"Prodotto di prova B","qty":7,"um":"pz","price":1,"total":7}]');

  SET LOCAL ROLE authenticated;
  -- 01 amministratore: tutti i blocchi, importi presenti, classifica separata per U.M.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  j := public.home_day_summary(m_o); s := public.home_secondary(m_o, 'oggi');
  res := res || jsonb_build_object('01_amministratore', jsonb_build_object('blocchi', public.home_visible_blocks(c),
    'grafici', coalesce((SELECT jsonb_build_object('importi', jsonb_typeof(w->'days'->0->'amount'), 'consegne', jsonb_typeof(w->'days'->0->'delivered'), 'giorni', jsonb_array_length(w->'days')) FROM public.home_week_charts(m_o) w WHERE w IS NOT NULL), 'null'::jsonb),
    'fatturato', jsonb_typeof(s->'invoiced'), 'incassato', jsonb_typeof(s->'collected'), 'consegne_rimaste', jsonb_typeof(j->'deliveriesRemaining'),
    'ddt_urgenti', jsonb_typeof(j->'pendingDdtLinked'), 'piu_venduto_valore', jsonb_typeof(s->'topProduct'->'value'),
    'classifica_um_distinte', (SELECT count(DISTINCT x->>'um') >= 2 FROM jsonb_array_elements(public.home_period_detail(m_o, 'topProducts', 'oggi')->'rows') x),
    'classifica_mese_per_giorno', public.home_period_detail(m_o, 'invoiced', 'mese')->'byDay',
    'periodo_sconosciuto', coalesce(jsonb_typeof(public.home_secondary(m_o, 'anno')), kind)));

  -- 02 solo operatore: niente consegne e niente cassa; importi sì (regola can_see_amounts).
  PERFORM public.manage_company_collaborator(m_2, 'set_roles', ARRAY['operatore']::public.app_role[]);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_2, 'role', 'authenticated')::text, true);
  j := public.home_day_summary(m_2);
  res := res || jsonb_build_object('02_solo_operatore', jsonb_build_object('blocchi', public.home_visible_blocks(c),
    'grafici', coalesce((SELECT jsonb_build_object('importi', jsonb_typeof(w->'days'->0->'amount'), 'consegne', jsonb_typeof(w->'days'->0->'delivered'), 'giorni', jsonb_array_length(w->'days')) FROM public.home_week_charts(m_2) w WHERE w IS NOT NULL), 'null'::jsonb),
    'consegne_oggi', jsonb_typeof(j->'deliveriesToday'), 'da_preparare', jsonb_typeof(j->'toPrepare'),
    'elenco_consegne', coalesce(jsonb_typeof(public.home_day_detail(m_2, 'deliveriesToday')), kind),
    'fatturato', jsonb_typeof(public.home_secondary(m_2, 'oggi')->'invoiced')));

  -- 03 solo trasportatore: solo consegne, nessun importo, nessun dato degli altri blocchi; preferenze ripulite.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  PERFORM public.manage_company_collaborator(m_2, 'set_roles', ARRAY['trasportatore']::public.app_role[]);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_2, 'role', 'authenticated')::text, true);
  j := public.home_day_summary(m_2); s := public.home_secondary(m_2, 'mese');
  bad := public.save_home_preferences(m_2, '{"order":["economico","activity:vendite.consegne","operativa","activity:<script>","venduto","attenzione","aree"],"hidden":["economico","activity:vendite.consegne"],"hiddenIndicators":["toPrepare","deliveries"],"activities":["vendite.consegne","<script>"]}');
  SELECT count(*) INTO n FROM public.user_home_preferences;
  res := res || jsonb_build_object('03_solo_trasportatore', jsonb_build_object('blocchi', public.home_visible_blocks(c),
    'grafici', coalesce((SELECT jsonb_build_object('importi', jsonb_typeof(w->'days'->0->'amount'), 'consegne', jsonb_typeof(w->'days'->0->'delivered'), 'giorni', jsonb_array_length(w->'days')) FROM public.home_week_charts(m_2) w WHERE w IS NOT NULL), 'null'::jsonb),
    'consegne_rimaste', jsonb_typeof(j->'deliveriesRemaining'), 'consegne_oggi', jsonb_typeof(j->'deliveriesToday'),
    'da_preparare', jsonb_typeof(j->'toPrepare'), 'incassato', jsonb_typeof(j->'collectedToday'), 'fatturato', jsonb_typeof(j->'invoicedToday'),
    'piu_venduto', jsonb_typeof(j->'topProduct'), 'ddt_da_abbinare', jsonb_typeof(j->'pendingDdt'), 'richieste', jsonb_typeof(j->'changeRequests'),
    'periodo_fatturato', jsonb_typeof(s->'invoiced'), 'periodo_incassato', jsonb_typeof(s->'collected'), 'periodo_piu_venduto', jsonb_typeof(s->'topProduct'),
    'tramogge', jsonb_typeof(s->'hoppers'), 'lista_spesa', jsonb_typeof(s->'shopping'),
    'elenco_fatturato', coalesce(jsonb_typeof(public.home_day_detail(m_2, 'invoicedToday')), kind),
    'elenco_incassato', coalesce(jsonb_typeof(public.home_period_detail(m_2, 'collected', 'oggi')), kind),
    'elenco_primi_10', coalesce(jsonb_typeof(public.home_period_detail(m_2, 'topProducts', 'oggi')), kind),
    'elenco_ordini', coalesce(jsonb_typeof(public.home_day_detail(m_2, 'toPrepare')), kind),
    'elenco_ddt_da_abbinare', coalesce(jsonb_typeof(public.home_day_detail(m_2, 'pendingDdtOther')), kind),
    'elenco_consegne_rimaste_senza_consegnati', (SELECT bool_and(x->>'state' <> 'consegnato') FROM jsonb_array_elements(public.home_day_detail(m_2, 'deliveriesRemaining')->'rows') x),
    'preferenze_salvate', bad, 'preferenze_rilette', s->'layout' IS NOT NULL AND public.home_secondary(m_2, 'oggi')->'layout' = bad,
    'righe_preferenze_visibili', n));

  -- 04 trasportatore + operatore: somma dei blocchi.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  PERFORM public.manage_company_collaborator(m_2, 'set_roles', ARRAY['trasportatore', 'operatore']::public.app_role[]);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_2, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('04_trasportatore_e_operatore', jsonb_build_object('blocchi', public.home_visible_blocks(c),
    'fatturato', jsonb_typeof(public.home_secondary(m_2, 'oggi')->'invoiced')));

  -- 05 estraneo: nessun blocco, nessuna lettura, nessun salvataggio, nessuna preferenza altrui visibile.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_x, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.save_home_preferences(m_2, '{}'); v_err := 'salvato'; EXCEPTION WHEN OTHERS THEN v_err := SQLERRM; END;
  SELECT count(*) INTO n FROM public.user_home_preferences WHERE company_id = c;
  res := res || jsonb_build_object('05_estraneo', jsonb_build_object('blocchi', public.home_visible_blocks(c),
    'grafici', coalesce((SELECT jsonb_build_object('importi', jsonb_typeof(w->'days'->0->'amount'), 'consegne', jsonb_typeof(w->'days'->0->'delivered'), 'giorni', jsonb_array_length(w->'days')) FROM public.home_week_charts(m_2) w WHERE w IS NOT NULL), 'null'::jsonb),
    'riepilogo', coalesce(jsonb_typeof(public.home_day_summary(m_2)), kind), 'secondari', coalesce(jsonb_typeof(public.home_secondary(m_2, 'oggi')), kind),
    'elenco', coalesce(jsonb_typeof(public.home_day_detail(m_2, 'deliveriesToday')), kind), 'salvataggio', v_err, 'preferenze_altrui_visibili', n));
  RESET ROLE;

  RAISE EXCEPTION 'ESITO (annullato, nulla salvato): %', jsonb_pretty(res);
END $$;
