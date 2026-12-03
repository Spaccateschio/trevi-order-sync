-- Presa/rilascio in Preparazione e tramogge solo «In lavorazione»: prove su ordini di 3 EMME ROMA SRL verso il venditore.
-- Vanno eseguite con lo strumento del database, un blocco alla volta; ogni DO termina SEMPRE con un errore: nulla resta salvato.
-- Dentro la transazione annullata un ordine annullato di 3 EMME torna «inviato» e si creano tramogge di prova.
-- Il venditore ha un solo membro e le appartenenze sono protette (COLLAB_RPC_REQUIRED): il «secondo utente» è simulato
-- mettendo l'ordine a nome di un altro membro; l'estraneo è l'utente di 3 EMME. Esito atteso in preparation_take_release.expected.

-- BLOCCO A: chi può prendere, preparare, rilasciare.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5'; u_a uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758';
  o_t uuid := 'bc69d581-8900-42b1-92c8-143bb63540db'; -- ORD-2026-00020 di 3 EMME, annullato, mai scaricato da Danea
  m_x uuid; res jsonb := '{}'; e text; j jsonb; sig text; it uuid; fp_before text; fp_after text; v int;
BEGIN
  SELECT md5(string_agg(to_jsonb(i)::text, '|' ORDER BY i.id)) INTO fp_before FROM public.purchase_order_items i;
  SELECT id INTO m_x FROM public.company_members WHERE company_id = c_b AND user_id = u_b;
  UPDATE public.purchase_orders SET status = 'inviato' WHERE id = o_t;
  sig := public.preparation_order_signature(o_t);
  SELECT id INTO it FROM public.purchase_order_items WHERE order_id = o_t AND purchase_quantity IS NOT NULL AND purchase_unit_id IS NOT NULL AND purchase_unit_code IS NOT NULL ORDER BY created_at, id LIMIT 1;

  SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  j := public.take_order_preparation(o_t);
  res := res || jsonb_build_object('03_utente_entra', j->>'result');
  j := public.take_order_preparation(o_t);
  res := res || jsonb_build_object('03_entra_di_nuovo', j->>'result');
  RESET ROLE;

  -- Ordine a nome di un altro: chi entra non lo prende e non può prepararlo; l'amministratore può rilasciarlo.
  UPDATE public.order_preparations SET assigned_member_id = m_x WHERE order_id = o_t;
  SELECT version INTO v FROM public.order_preparations WHERE order_id = o_t;
  SET LOCAL ROLE authenticated;
  j := public.take_order_preparation(o_t);
  res := res || jsonb_build_object('05_ordine_preso_da_un_altro', jsonb_build_object('entrare', j->>'result', 'vede_un_nome', (j->>'name') IS NOT NULL));
  BEGIN PERFORM public.manage_order_preparation(o_t, 'confirm', sig, v, it, 0, NULL, 1, NULL); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('06_conferma_riga_su_ordine_altrui', e);
  BEGIN PERFORM public.manage_order_preparation(o_t, 'ready', sig, v); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('07_pronto_su_ordine_altrui', e);
  j := public.release_order_preparation(o_t);
  res := res || jsonb_build_object('08_amministratore_rilascia_ordine_altrui', j->>'result');

  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.take_order_preparation(o_t); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('09_estraneo_entra', e);
  BEGIN PERFORM public.release_order_preparation(o_t); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('10_estraneo_rilascia', e);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  j := public.take_order_preparation(o_t);
  res := res || jsonb_build_object('11_riprende_dopo_rilascio', j->>'result');
  BEGIN PERFORM public.manage_order_preparation(o_t, 'confirm', sig, 0, it, 0, NULL, 1, NULL); e := 'riuscita'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('12_chi_ha_preso_conferma_riga', e);
  BEGIN PERFORM public.manage_order_preparation(o_t, 'unlock', sig, 0, it, 1); e := 'riuscita'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('13_chi_ha_preso_sblocca_riga', e);
  j := public.release_order_preparation(o_t);
  res := res || jsonb_build_object('14_rilascia', j->>'result');
  j := public.release_order_preparation(o_t);
  res := res || jsonb_build_object('15_rilascia_ordine_non_preso', j->>'result');
  RESET ROLE;

  -- Scaricato da Danea: presa e rilascio ammessi, righe bloccate.
  UPDATE public.purchase_orders SET danea_exported_at = now() WHERE id = o_t;
  SET LOCAL ROLE authenticated;
  j := public.take_order_preparation(o_t);
  res := res || jsonb_build_object('16_danea_presa', j->>'result');
  BEGIN PERFORM public.manage_order_preparation(o_t, 'confirm', sig, 0, it, 2, NULL, 1, NULL); e := 'CONSENTITO'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('16_danea_conferma_riga', e);
  j := public.release_order_preparation(o_t);
  res := res || jsonb_build_object('16_danea_rilascio', j->>'result');
  RESET ROLE;

  -- Pronti: entrare non scrive nulla.
  UPDATE public.purchase_orders SET danea_exported_at = NULL WHERE id = o_t;
  UPDATE public.order_preparations SET ready_at = now() WHERE order_id = o_t;
  SET LOCAL ROLE authenticated;
  j := public.take_order_preparation(o_t);
  res := res || jsonb_build_object('17_pronti_entrare', j->>'result', '17_pronti_lampadine', (SELECT count(*) FROM public.order_item_hoppers(ARRAY[o_t])));
  RESET ROLE;
  res := res || jsonb_build_object('19_storico', (SELECT jsonb_agg(action ORDER BY created_at, id) FROM public.order_preparation_events WHERE order_id = o_t));
  SELECT md5(string_agg(to_jsonb(i)::text, '|' ORDER BY i.id)) INTO fp_after FROM public.purchase_order_items i;
  res := res || jsonb_build_object('20_righe_ordine_invariate', fp_before = fp_after);
  RAISE EXCEPTION 'ESITO %', res;
END $$;

-- BLOCCO B: lampadina e porta si attivano solo con la presa.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5'; u_a uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781';
  o_t uuid; res jsonb := '{}'; j jsonb; p record; n int; s text;
BEGIN
  SELECT o.id INTO o_t FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = c_s
   WHERE o.company_id = c_b AND o.origin = 'cliente' AND o.sent_at IS NOT NULL AND o.status = 'annullato'
     AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_documents d WHERE d.purchase_order_id = o.id)
     AND EXISTS (SELECT 1 FROM public.purchase_order_items i JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id JOIN public.products sp ON sp.id = l.b2b_item_id AND sp.company_id = c_s
                  WHERE i.order_id = o.id AND lower(btrim(coalesce(i.purchase_unit_code,''))) = lower(btrim(coalesce(sp.danea_um,''))))
   ORDER BY o.sent_at DESC LIMIT 1;
  res := jsonb_build_object('00_ordine', (SELECT number FROM public.purchase_orders WHERE id = o_t));
  UPDATE public.purchase_orders SET status = 'inviato', danea_exported_at = NULL WHERE id = o_t;
  FOR p IN SELECT DISTINCT l.b2b_item_id AS pid FROM public.purchase_order_items i JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
            JOIN public.products pr ON pr.id = l.b2b_item_id AND pr.company_id = c_s
           WHERE i.order_id = o_t AND NOT EXISTS (SELECT 1 FROM public.hoppers h WHERE h.company_id = c_s AND h.product_id = l.b2b_item_id AND h.is_active) LOOP
    INSERT INTO public.hoppers (company_id, name, product_id, board_code) VALUES (c_s, 'prova', p.pid, 'Z' || left(md5(p.pid::text), 6));
  END LOOP;
  SET LOCAL ROLE authenticated; PERFORM set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  SELECT count(*) FILTER (WHERE active AND manual_reason IS NULL), count(*) INTO n, s FROM public.order_item_hoppers(ARRAY[o_t]);
  res := res || jsonb_build_object('01_da_preparare_lampadine_accese', n, '01_da_preparare_lampadine_spente', s::int - n);
  RESET ROLE; s := coalesce(public.hopper_next_order(c_s)->>'number', 'nessun ordine'); res := res || jsonb_build_object('02_porta_prima', s);
  SET LOCAL ROLE authenticated;
  j := public.take_order_preparation(o_t);
  SELECT stage INTO s FROM public.order_preparation_stage(ARRAY[o_t]);
  SELECT count(*) FILTER (WHERE active AND manual_reason IS NULL) INTO n FROM public.order_item_hoppers(ARRAY[o_t]);
  res := res || jsonb_build_object('03_presa', j->>'result', '03_passaggio', s, '03_lampadine_accese', n);
  RESET ROLE; j := public.hopper_next_order(c_s);
  res := res || jsonb_build_object('04_porta_dopo_la_presa', coalesce(j->>'number', 'nessun ordine'), '04_righe_con_tramoggia', (SELECT count(*) FROM jsonb_array_elements(j->'lines') l WHERE l->>'boardCode' IS NOT NULL AND l->>'manualReason' IS NULL));
  UPDATE public.purchase_orders SET danea_exported_at = now() WHERE id = o_t;
  SET LOCAL ROLE authenticated;
  SELECT stage INTO s FROM public.order_preparation_stage(ARRAY[o_t]);
  SELECT count(*) FILTER (WHERE active) INTO n FROM public.order_item_hoppers(ARRAY[o_t]);
  res := res || jsonb_build_object('05_danea_passaggio', s, '05_danea_lampadine_accese', n);
  RESET ROLE; res := res || jsonb_build_object('05_danea_porta', coalesce(public.hopper_next_order(c_s)->>'number', 'nessun ordine'));
  UPDATE public.purchase_orders SET danea_exported_at = NULL WHERE id = o_t;
  SET LOCAL ROLE authenticated; PERFORM public.release_order_preparation(o_t);
  SELECT stage INTO s FROM public.order_preparation_stage(ARRAY[o_t]);
  SELECT count(*) FILTER (WHERE active) INTO n FROM public.order_item_hoppers(ARRAY[o_t]);
  RESET ROLE;
  res := res || jsonb_build_object('06_dopo_rilascio_passaggio', s, '06_dopo_rilascio_lampadine_accese', n, '06_dopo_rilascio_porta', coalesce(public.hopper_next_order(c_s)->>'number', 'nessun ordine'));
  RAISE EXCEPTION 'ESITO %', res;
END $$;
