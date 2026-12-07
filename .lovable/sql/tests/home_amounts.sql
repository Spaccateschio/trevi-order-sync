-- Importi nella home: chi li vede (can_see_amounts) e assenza degli importi quando non permessi.
-- Prova solo su 3 EMME ROMA SRL, con lo strumento del database; il DO termina SEMPRE con un errore: nulla resta salvato.
-- Dentro la transazione annullata 3 EMME diventa venditore, riceve un DDT e un pagamento finti e il secondo collaboratore
-- cambia ruolo tramite manage_company_collaborator (percorso reale, come titolare). Esito atteso in home_amounts.expected.
DO $$
DECLARE
  c uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  u_o uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758'; m_o uuid := '49458c28-fb71-4875-ab7b-0ee74e25bb9c'; -- titolare, amministratore
  u_2 uuid := '3cc8c515-e1dc-4a87-a64d-e278eeff791d'; m_2 uuid := '082ca467-630f-4abf-9764-cd8252dfe58c'; -- secondo collaboratore
  u_x uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; -- utente di un'altra azienda
  v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; res jsonb := '{}'; j jsonb; d jsonb;
BEGIN
  PERFORM set_config('app.sell_approval', 'approved', true);
  UPDATE public.companies SET can_sell = true WHERE id = c;
  INSERT INTO public.hub_contab_documenti (seller_company_id, documento_id, customer_code, tipo, sottotipo, numero, anno, data, totale, annullato)
  VALUES (c, 'prova-home-doc', 'PROVA', 'D', 'ddt', '1', extract(year FROM v_day)::int, v_day, 100.50, false),
         (c, 'prova-home-doc-2', 'PROVA', 'D', 'ddt', '2', extract(year FROM v_day)::int, v_day, 0, false),
         (c, 'prova-home-doc-3', 'PROVA', 'D', 'ddt', '3', extract(year FROM v_day)::int, v_day, 0, false);
  -- Tre casi di consegna: DDT 1 senza riga di stato, DDT 2 consegnato, DDT 3 in carico.
  INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, in_carico_at, consegna_stato, consegna_at)
  VALUES ('trevi_incassi', 'prova-home-doc-2', c, 'ddt', '2', v_day, 'PROVA', now(), 'consegnato', now()),
         ('trevi_incassi', 'prova-home-doc-3', c, 'ddt', '3', v_day, 'PROVA', now(), NULL, NULL);
  INSERT INTO public.hub_contab_pagamenti (seller_company_id, pagamento_id, customer_code, data, importo, metodo)
  VALUES (c, 'prova-home-pag', 'PROVA', now(), 40.25, 'contanti');

  SET LOCAL ROLE authenticated;
  -- 01 amministratore: vede gli importi.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  j := public.home_day_summary(m_o); d := public.home_day_detail(m_o, 'collectedToday');
  res := res || jsonb_build_object('01_amministratore', jsonb_build_object('can_see_amounts', public.can_see_amounts(c),
    'incassato', j->'collectedToday', 'fatturato', j->'invoicedToday', 'importo_riga', d->'rows'->0->'amount'));

  -- 02 solo trasportatore: conteggi e nomi sì, importi assenti in riepilogo e pannelli.
  PERFORM public.manage_company_collaborator(m_2, 'set_roles', ARRAY['trasportatore']::public.app_role[]);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_2, 'role', 'authenticated')::text, true);
  j := public.home_day_summary(m_2);
  res := res || jsonb_build_object('02_solo_trasportatore', jsonb_build_object('can_see_amounts', public.can_see_amounts(c),
    'incassato', j->'collectedToday', 'fatturato', j->'invoicedToday', 'ddt_oggi', j->'deliveriesToday',
    'importo_pagamento', public.home_day_detail(m_2, 'collectedToday')->'rows'->0->'amount',
    'metodo_pagamento', public.home_day_detail(m_2, 'collectedToday')->'rows'->0->'method',
    'totale_ddt', public.home_day_detail(m_2, 'invoicedToday')->'rows'->0->'total',
    'numero_ddt', public.home_day_detail(m_2, 'invoicedToday')->'rows'->0->'number',
    'stato_ddt', public.home_day_detail(m_2, 'deliveriesToday')->'rows'->0->'state',
    'consegnati', j->'deliveriesDelivered', 'da_consegnare', j->'deliveriesPending', 'non_comunicati', j->'deliveriesUnreported', 'rimasti', j->'deliveriesRemaining',
    'categorie_ddt', (SELECT jsonb_object_agg(x->>'number', x->>'category') FROM jsonb_array_elements(public.home_day_detail(m_2, 'deliveriesToday')->'rows') x),
    'stati_ddt', (SELECT jsonb_object_agg(x->>'number', x->>'state') FROM jsonb_array_elements(public.home_day_detail(m_2, 'deliveriesToday')->'rows') x),
    'solo_da_consegnare', (SELECT jsonb_agg(x->>'number') FROM jsonb_array_elements(public.home_day_detail(m_2, 'deliveriesRemaining')->'rows') x),
    'chiavi_riga', (SELECT jsonb_agg(k ORDER BY k) FROM jsonb_object_keys(public.home_day_detail(m_2, 'deliveriesToday')->'rows'->0) k),
    'pannello_dichiara', public.home_day_detail(m_2, 'topProducts')->'canSeeAmounts'));

  -- 03 trasportatore + operatore: li vede.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  PERFORM public.manage_company_collaborator(m_2, 'set_roles', ARRAY['trasportatore', 'operatore']::public.app_role[]);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_2, 'role', 'authenticated')::text, true);
  j := public.home_day_summary(m_2);
  res := res || jsonb_build_object('03_trasportatore_e_operatore', jsonb_build_object('can_see_amounts', public.can_see_amounts(c),
    'incassato', j->'collectedToday', 'totale_ddt', public.home_day_detail(m_2, 'invoicedToday')->'rows'->0->'total'));

  -- 04 estraneo: nessuna regola a favore, nessuna lettura.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_x, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('04_estraneo', jsonb_build_object('can_see_amounts', public.can_see_amounts(c),
    'riepilogo', public.home_day_summary(m_2), 'pannello', public.home_day_detail(m_2, 'collectedToday')));
  RESET ROLE;

  RAISE EXCEPTION 'ESITO (annullato, nulla salvato): %', res;
END $$;
