-- Passaggio di preparazione (Fase 1, sola lettura): congelamento e coincidenza dei quattro consumatori.
-- Va eseguito con lo strumento del database; il DO termina SEMPRE con un errore, quindi nulla resta salvato.
-- Le sole scritture di prova (tramogge e una riga in order_preparations) vivono dentro la transazione annullata.
-- Esito atteso in preparation_stage.expected.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; u_s uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758';
  m uuid; b jsonb; res jsonb := '{}'; ids uuid[]; n int; e text; j jsonb; got uuid[] := '{}'; want uuid[]; cur uuid; o_try uuid; fp_before text; fp_after text; p record; lit jsonb;
BEGIN
  SELECT id INTO m FROM public.company_members WHERE company_id = c_s AND user_id = u_s AND status = 'attivo';
  SELECT array_agg(o.id) INTO ids FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
   WHERE r.seller_company_id = c_s AND o.sent_at IS NOT NULL;
  SELECT md5(string_agg(x, '|' ORDER BY x)) INTO fp_before FROM (
    SELECT to_jsonb(i)::text x FROM public.purchase_order_items i WHERE i.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(o)::text FROM public.purchase_orders o WHERE o.id = ANY (ids)
    UNION ALL SELECT to_jsonb(q)::text FROM public.order_preparations q WHERE q.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(l)::text FROM public.order_preparation_lines l WHERE l.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(d)::text FROM public.supplier_delivery_documents d WHERE d.seller_company_id = c_s) t;

  -- Tramogge di prova su ogni articolo ordinato (annullate a fine prova): servono a far accendere le lampadine.
  FOR p IN SELECT DISTINCT l.b2b_item_id AS pid FROM public.purchase_order_items i JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
            JOIN public.products pr ON pr.id = l.b2b_item_id AND pr.company_id = c_s
           WHERE i.order_id = ANY (ids) AND NOT EXISTS (SELECT 1 FROM public.hoppers h WHERE h.company_id = c_s AND h.product_id = l.b2b_item_id AND h.is_active) LOOP
    INSERT INTO public.hoppers (company_id, name, product_id, board_code) VALUES (c_s, 'prova', p.pid, 'Z' || left(md5(p.pid::text), 6));
  END LOOP;

  -- 1. Congelamento dell'elenco Preparazione: tolti i tre campi nuovi, l'impronta è quella di prima della migrazione.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  b := public.preparation_bundle(m);
  res := res || jsonb_build_object('01_elenco_preparazione', jsonb_build_object('ordini', jsonb_array_length(b->'orders'),
    'impronta_senza_campi_nuovi', md5((SELECT string_agg((o - 'stage' - 'hasDdt' - 'hopperEligible')::text, '|' ORDER BY o->>'id') FROM jsonb_array_elements(b->'orders') o) || (b->'members')::text || (b->>'companyId'))));

  -- 2. Coincidenza Preparazione ↔ Ordini clienti (stessa regola letta da due porte).
  SELECT count(*) INTO n FROM jsonb_array_elements(b->'orders') o
    LEFT JOIN public.order_preparation_stage(ids) s ON s.order_id = (o->>'id')::uuid
   WHERE s.stage IS DISTINCT FROM o->>'stage' OR s.has_ddt IS DISTINCT FROM (o->>'hasDdt')::boolean OR s.hopper_eligible IS DISTINCT FROM (o->>'hopperEligible')::boolean;
  res := res || jsonb_build_object('02_differenze_preparazione_ordini_clienti', n,
    '03_passaggi', (SELECT jsonb_object_agg(k, c) FROM (SELECT stage || CASE WHEN has_ddt THEN '+ddt' ELSE '' END || CASE WHEN danea_exported THEN '+danea' ELSE '' END k, count(*) c FROM public.order_preparation_stage(ids) GROUP BY 1) x));

  -- 4. Lampadina: accesa solo su ordini «Da preparare» non scaricati da Danea, e identica all'abbinamento di prima per quegli ordini.
  SELECT count(*) INTO n FROM public.order_item_hoppers(ids) h JOIN public.purchase_order_items i ON i.id = h.item_id
    JOIN public.order_preparation_stage(ids) s ON s.order_id = i.order_id WHERE NOT s.hopper_eligible;
  res := res || jsonb_build_object('04_lampadine_su_ordini_non_da_preparare', n, '05_lampadine_accese', (SELECT count(*) FROM public.order_item_hoppers(ids)));
  SELECT jsonb_agg(jsonb_build_array(h.item_id, h.board_code, h.manual_reason) ORDER BY h.item_id) INTO lit FROM public.order_item_hoppers(ids) h;
  BEGIN PERFORM 1 FROM public._order_preparation_stage(c_s, ids); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := 'rifiutato'; END;
  res := res || jsonb_build_object('06_regola_interna_dal_browser', e);
  RESET ROLE;
  res := res || jsonb_build_object('07_lampadine_uguali_ad_abbinamento_di_prima_sugli_stessi_ordini', lit IS NOT DISTINCT FROM (
    SELECT jsonb_agg(jsonb_build_array(h.item_id, h.board_code, h.manual_reason) ORDER BY h.item_id)
      FROM public._hopper_item_matches(c_s, ids) h JOIN public._order_preparation_stage(c_s, ids) s ON s.order_id = h.order_id AND s.hopper_eligible
     WHERE h.hopper_id IS NOT NULL));

  -- 8. Porta: tutta la coda, confrontata con la coda di prima ristretta agli ordini «Da preparare» senza Danea.
  LOOP
    j := public.hopper_next_order(c_s, cur);
    EXIT WHEN j IS NULL;
    cur := (j->>'id')::uuid; got := got || cur;
  END LOOP;
  SELECT coalesce(array_agg(o.id ORDER BY o.sent_at, o.id), '{}') INTO want
    FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id LEFT JOIN public.order_preparations op ON op.order_id = o.id
    JOIN public._order_preparation_stage(c_s, ids) s ON s.order_id = o.id AND s.hopper_eligible
   WHERE r.seller_company_id = c_s AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled AND o.sent_at IS NOT NULL AND o.status = 'inviato' AND o.origin = 'cliente' AND op.ready_at IS NULL
     AND EXISTS (SELECT 1 FROM public._hopper_item_matches(c_s, ARRAY[o.id]) x WHERE x.hopper_id IS NOT NULL AND x.manual_reason IS NULL);
  res := res || jsonb_build_object('08_coda_porta', (SELECT jsonb_agg(o.number || ' ' || coalesce(bc.legal_name, '') ORDER BY ord) FROM unnest(got) WITH ORDINALITY g(id, ord) JOIN public.purchase_orders o ON o.id = g.id LEFT JOIN public.companies bc ON bc.id = o.company_id),
    '09_coda_uguale_a_quella_attesa', got = want,
    '10_porta_serve_ordini_con_ddt_danea_o_presi', (SELECT count(*) FROM public._order_preparation_stage(c_s, got) s WHERE NOT s.hopper_eligible));

  -- 11. Caso reale: ORD-2026-00004 di RIPOSATI GIOVANNI SRL (DDT preso in carico).
  res := res || jsonb_build_object('11_riposati_ord_00004', (SELECT jsonb_agg(jsonb_build_object('cliente', bc.legal_name, 'stato', o.status, 'passaggio', s.stage, 'ddt', s.has_ddt, 'lampadine', s.hopper_eligible))
    FROM public.purchase_orders o JOIN public.companies bc ON bc.id = o.company_id JOIN public._order_preparation_stage(c_s, ids) s ON s.order_id = o.id
   WHERE o.number = 'ORD-2026-00004' AND bc.legal_name = 'RIPOSATI GIOVANNI SRL'));

  -- 12. DDT non collegato all'ordine non rende «Pronti»; ogni DDT collegato sì.
  res := res || jsonb_build_object('12a_collegati_non_pronti', (SELECT count(*) FROM public._order_preparation_stage(c_s, ids) s WHERE s.has_ddt AND s.stage <> 'pronto'),
    '12b_pronti_senza_ddt_ne_pronto_manuale', (SELECT count(*) FROM public._order_preparation_stage(c_s, ids) s LEFT JOIN public.order_preparations op ON op.order_id = s.order_id WHERE s.stage = 'pronto' AND NOT s.has_ddt AND op.ready_at IS NULL));

  -- 13. Sola lettura: nessuna delle letture sopra ha cambiato ordini, righe, Preparazione o DDT.
  SELECT md5(string_agg(x, '|' ORDER BY x)) INTO fp_after FROM (
    SELECT to_jsonb(i)::text x FROM public.purchase_order_items i WHERE i.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(o)::text FROM public.purchase_orders o WHERE o.id = ANY (ids)
    UNION ALL SELECT to_jsonb(q)::text FROM public.order_preparations q WHERE q.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(l)::text FROM public.order_preparation_lines l WHERE l.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(d)::text FROM public.supplier_delivery_documents d WHERE d.seller_company_id = c_s) t;
  res := res || jsonb_build_object('13_dati_invariati', fp_before = fp_after);

  -- 14. Passaggi su un ordine di prova (scritture annullate): preso → In lavorazione e lampadine spente; pronto → Pronti.
  SELECT s.order_id INTO o_try FROM public._order_preparation_stage(c_s, ids) s JOIN public.purchase_orders o ON o.id = s.order_id
   WHERE s.hopper_eligible ORDER BY (o.status = 'inviato') DESC, o.sent_at LIMIT 1; -- la regola non dipende dallo stato dell'ordine
  IF o_try IS NULL THEN res := res || jsonb_build_object('14_passaggi_di_prova', 'nessun ordine «Da preparare» disponibile');
  ELSE
    j := jsonb_build_object('prima', (SELECT stage FROM public._order_preparation_stage(c_s, ARRAY[o_try])));
    INSERT INTO public.order_preparations (order_id, company_id, assigned_member_id) VALUES (o_try, c_s, m) ON CONFLICT (order_id) DO UPDATE SET assigned_member_id = m;
    j := j || jsonb_build_object('preso', (SELECT stage FROM public._order_preparation_stage(c_s, ARRAY[o_try])),
      'lampadine_da_preso', (SELECT count(*) FROM public._hopper_item_matches(c_s, ARRAY[o_try]) h JOIN public._order_preparation_stage(c_s, ARRAY[o_try]) s ON s.order_id = h.order_id AND s.hopper_eligible WHERE h.hopper_id IS NOT NULL),
      'porta_lo_serve_ancora', EXISTS (SELECT 1 WHERE (public.hopper_next_order(c_s)->>'id')::uuid = o_try));
    UPDATE public.order_preparations SET assigned_member_id = NULL, ready_at = now() WHERE order_id = o_try;
    j := j || jsonb_build_object('pronto', (SELECT stage FROM public._order_preparation_stage(c_s, ARRAY[o_try])));
    res := res || jsonb_build_object('14_passaggi_di_prova', j);
  END IF;

  -- 15. Un utente di un'altra azienda (3 EMME) non legge alcun passaggio.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('15_passaggi_visibili_ad_altri', (SELECT count(*) FROM public.order_preparation_stage(ids)));
  RESET ROLE;

  RAISE EXCEPTION 'ESITO %', jsonb_pretty(res);
END $$;
