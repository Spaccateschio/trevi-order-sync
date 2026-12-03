-- Passaggio di preparazione: congelamento dell'elenco e coincidenza dei quattro consumatori (Preparazione, Ordini clienti, lampadina, porta).
-- Va eseguito con lo strumento del database; il DO termina SEMPRE con un errore, quindi nulla resta salvato.
-- Le sole scritture di prova (tramogge) vivono dentro la transazione annullata. Esito atteso in preparation_stage.expected.
-- Presa/rilascio e lampadina accesa sono provati in preparation_take_release.sql.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; u_s uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758';
  m uuid; b jsonb; res jsonb := '{}'; ids uuid[]; n int; e text; j jsonb; got uuid[] := '{}'; want uuid[]; cur uuid; fp_before text; fp_after text; p record; lit jsonb;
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
  FOR p IN SELECT DISTINCT l.b2b_item_id AS pid FROM public.purchase_order_items i JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
            JOIN public.products pr ON pr.id = l.b2b_item_id AND pr.company_id = c_s
           WHERE i.order_id = ANY (ids) AND NOT EXISTS (SELECT 1 FROM public.hoppers h WHERE h.company_id = c_s AND h.product_id = l.b2b_item_id AND h.is_active) LOOP
    INSERT INTO public.hoppers (company_id, name, product_id, board_code) VALUES (c_s, 'prova', p.pid, 'Z' || left(md5(p.pid::text), 6));
  END LOOP;

  -- 1. Congelamento: tolti i campi nuovi, l'elenco Preparazione ha l'impronta presa PRIMA delle migrazioni 0141-0142.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  b := public.preparation_bundle(m);
  res := res || jsonb_build_object('01_elenco_preparazione', jsonb_build_object('ordini', jsonb_array_length(b->'orders'), 'chi_guarda', (b->>'actorMemberId')::uuid = m, 'amministratore', b->'actorIsAdmin',
    'impronta_senza_campi_nuovi', md5((SELECT string_agg((o - 'stage' - 'hasDdt' - 'hopperEligible')::text, '|' ORDER BY o->>'id') FROM jsonb_array_elements(b->'orders') o) || (b->'members')::text || (b->>'companyId'))));
  -- 2. Preparazione e Ordini clienti leggono lo stesso passaggio.
  SELECT count(*) INTO n FROM jsonb_array_elements(b->'orders') o
    LEFT JOIN public.order_preparation_stage(ids) s ON s.order_id = (o->>'id')::uuid
   WHERE s.stage IS DISTINCT FROM o->>'stage' OR s.has_ddt IS DISTINCT FROM (o->>'hasDdt')::boolean OR s.hopper_eligible IS DISTINCT FROM (o->>'hopperEligible')::boolean;
  res := res || jsonb_build_object('02_differenze_preparazione_ordini_clienti', n,
    '03_passaggi', (SELECT jsonb_object_agg(k, c) FROM (SELECT stage || CASE WHEN has_ddt THEN '+ddt' ELSE '' END || CASE WHEN danea_exported THEN '+danea' ELSE '' END k, count(*) c FROM public.order_preparation_stage(ids) GROUP BY 1) x));
  -- 4. Lampadina: accesa solo su «In lavorazione» senza Danea; spenta su «Da preparare» e «In lavorazione» con Danea; assente su «Pronti».
  SELECT jsonb_object_agg(k, c) INTO j FROM (SELECT s.stage || CASE WHEN s.danea_exported THEN '+danea' ELSE '' END || CASE WHEN h.active THEN ' accesa' ELSE ' spenta' END k, count(*) c
    FROM public.order_item_hoppers(ids) h JOIN public.purchase_order_items i ON i.id = h.item_id JOIN public.order_preparation_stage(ids) s ON s.order_id = i.order_id GROUP BY 1) x;
  SELECT jsonb_agg(jsonb_build_array(h.item_id, h.board_code, h.manual_reason) ORDER BY h.item_id) INTO lit FROM public.order_item_hoppers(ids) h WHERE h.active;
  BEGIN PERFORM 1 FROM public._order_preparation_stage(c_s, ids); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := 'rifiutato'; END;
  res := res || jsonb_build_object('04_lampadine_per_passaggio', j, '05_regola_interna_dal_browser', e);
  RESET ROLE;
  res := res || jsonb_build_object('06_lampadine_accese_uguali_ad_abbinamento_su_ordini_servibili', lit IS NOT DISTINCT FROM (
    SELECT jsonb_agg(jsonb_build_array(h.item_id, h.board_code, h.manual_reason) ORDER BY h.item_id)
      FROM public._hopper_item_matches(c_s, ids) h JOIN public._order_preparation_stage(c_s, ids) s ON s.order_id = h.order_id AND s.hopper_eligible
     WHERE h.hopper_id IS NOT NULL));
  -- 7. Porta: tutta la coda = coda di prima ristretta agli ordini servibili.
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
  res := res || jsonb_build_object('07_ordini_in_coda_alla_porta', coalesce(array_length(got, 1), 0), '08_coda_uguale_a_quella_attesa', got = want,
    '09_porta_serve_ordini_non_in_lavorazione_o_con_danea', (SELECT count(*) FROM public._order_preparation_stage(c_s, got) s WHERE NOT (s.stage = 'in_lavorazione' AND NOT s.danea_exported)));
  -- 10. Caso reale: ORD-2026-00004 di RIPOSATI GIOVANNI SRL (DDT in Incassi).
  res := res || jsonb_build_object('10_riposati_ord_00004', (SELECT jsonb_agg(jsonb_build_object('stato', o.status, 'passaggio', s.stage, 'ddt', s.has_ddt, 'tramogge', s.hopper_eligible))
    FROM public.purchase_orders o JOIN public.companies bc ON bc.id = o.company_id JOIN public._order_preparation_stage(c_s, ids) s ON s.order_id = o.id
   WHERE o.number = 'ORD-2026-00004' AND bc.legal_name = 'RIPOSATI GIOVANNI SRL'),
    '11_ddt_collegati_non_pronti', (SELECT count(*) FROM public._order_preparation_stage(c_s, ids) s WHERE s.has_ddt AND s.stage <> 'pronto'));
  -- 12. Sola lettura: le letture non hanno cambiato ordini, righe, Preparazione o DDT.
  SELECT md5(string_agg(x, '|' ORDER BY x)) INTO fp_after FROM (
    SELECT to_jsonb(i)::text x FROM public.purchase_order_items i WHERE i.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(o)::text FROM public.purchase_orders o WHERE o.id = ANY (ids)
    UNION ALL SELECT to_jsonb(q)::text FROM public.order_preparations q WHERE q.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(l)::text FROM public.order_preparation_lines l WHERE l.order_id = ANY (ids)
    UNION ALL SELECT to_jsonb(d)::text FROM public.supplier_delivery_documents d WHERE d.seller_company_id = c_s) t;
  res := res || jsonb_build_object('12_dati_invariati', fp_before = fp_after);
  -- 13. Un utente di un'altra azienda (3 EMME) non legge alcun passaggio.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('13_passaggi_visibili_ad_altri', (SELECT count(*) FROM public.order_preparation_stage(ids)));
  RESET ROLE;
  RAISE EXCEPTION 'ESITO %', res;
END $$;
