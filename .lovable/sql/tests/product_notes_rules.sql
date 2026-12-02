-- Regole «Note per prodotto» provate su 3 EMME ROMA SRL (cliente). Di trevi srl si tocca un solo prodotto, dentro la transazione annullata.
-- Le funzioni sono chiamate come utenti autenticati reali. Il DO termina SEMPRE con un errore: nessun dato resta salvato.
DO $$
DECLARE
  c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5'; c_s uuid := '26001897-7b14-434d-b319-545b44de3c48';
  u1 uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758'; u2 uuid := '3cc8c515-e1dc-4a87-a64d-e278eeff791d'; u_s uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781';
  v_list uuid := 'c13ff1e7-f532-469a-8c56-ff7c4b25fcb6'; v_empty uuid := 'eab3e19e-fca0-4eb4-8433-663ca83c290b';
  v_item uuid; v_prod uuid; v_sup uuid; v_order uuid; v_new uuid; v_new2 uuid; v_other uuid; res jsonb := '{}'; e text; n int;
  sp uuid; bp uuid; a uuid; pa uuid; long121 text := repeat('a', 121); long120 text := repeat('b', 120);
BEGIN
  SELECT i.id, i.product_id, (SELECT x.supplier_record_id FROM public.shopping_list_item_suppliers x WHERE x.item_id = i.id AND x.deselected_at IS NULL LIMIT 1)
    INTO v_item, v_prod, v_sup
    FROM public.shopping_list_items i JOIN public.products p ON p.id = i.product_id
   WHERE i.list_id = v_list AND EXISTS (SELECT 1 FROM public.shopping_list_item_suppliers x WHERE x.item_id = i.id AND x.deselected_at IS NULL)
   ORDER BY p.code LIMIT 1;
  SELECT i.product_id INTO v_other FROM public.shopping_list_items i WHERE i.list_id = v_list AND i.id <> v_item ORDER BY i.id LIMIT 1;

  -- 1. Ricorda attivo: nota sulla riga + preferenza con autore.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  PERFORM public.save_shopping_item_note(c_b, v_item, '  maturo  ', true);
  RESET ROLE;
  res := res || jsonb_build_object('01_ricorda_attivo', jsonb_build_object(
    'nota_riga', (SELECT notes FROM public.shopping_list_items WHERE id = v_item),
    'preferenza', (SELECT note FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod),
    'autore_utente1', (SELECT updated_by = u1 FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod)));

  -- 2. Ricorda spento: cambia solo la riga.
  SET LOCAL ROLE authenticated;
  PERFORM public.save_shopping_item_note(c_b, v_item, 'verde', false);
  RESET ROLE;
  res := res || jsonb_build_object('02_ricorda_spento', jsonb_build_object(
    'nota_riga', (SELECT notes FROM public.shopping_list_items WHERE id = v_item),
    'preferenza', (SELECT note FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod)));

  -- 3. Ordine in bozza: copia la nota; cambiando la nota la bozza segue; ordine inviato non cambia più.
  SET LOCAL ROLE authenticated;
  v_order := (public.generate_supplier_order(v_list, v_sup, '00000000-0000-4000-8000-0000000000a1', '{}'::jsonb, NULL)->>'order_id')::uuid;
  RESET ROLE;
  res := res || jsonb_build_object('03_bozza_creata', (SELECT jsonb_agg(oi.notes ORDER BY oi.notes) FROM public.purchase_order_items oi WHERE oi.order_id = v_order AND oi.product_id = v_prod));
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
  PERFORM public.save_shopping_item_note(c_b, v_item, 'calibro grande', true);
  RESET ROLE;
  res := res || jsonb_build_object('04_ultimo_salvataggio_vince', jsonb_build_object(
    'preferenza', (SELECT note FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod),
    'autore_utente2', (SELECT updated_by = u2 FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod),
    'righe_preferenza', (SELECT count(*) FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod),
    'bozza_allineata', (SELECT jsonb_agg(oi.notes) FROM public.purchase_order_items oi WHERE oi.order_id = v_order AND oi.product_id = v_prod),
    'altre_righe_bozza_con_nota', (SELECT count(*) FROM public.purchase_order_items oi WHERE oi.order_id = v_order AND oi.product_id <> v_prod AND oi.notes IS NOT NULL)));
  UPDATE public.purchase_orders SET status = 'inviato', sent_at = now() WHERE id = v_order; -- solo per la prova: ordine come già inviato
  SET LOCAL ROLE authenticated;
  PERFORM public.save_shopping_item_note(c_b, v_item, 'dopo invio', true);
  RESET ROLE;
  res := res || jsonb_build_object('05_ordine_inviato_invariato', jsonb_build_object(
    'nota_riga_lista', (SELECT notes FROM public.shopping_list_items WHERE id = v_item),
    'preferenza', (SELECT note FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod),
    'nota_riga_ordine', (SELECT jsonb_agg(oi.notes) FROM public.purchase_order_items oi WHERE oi.order_id = v_order AND oi.product_id = v_prod)));

  -- 4. Limite 120.
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.save_shopping_item_note(c_b, v_item, long121, true); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('06_121_caratteri', e);
  BEGIN PERFORM public.save_shopping_item_note(c_b, v_item, long120, true); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('07_120_caratteri', e);
  BEGIN PERFORM public.set_shopping_list_item_notes(c_b, v_item, long121); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('08_vecchia_chiamata_121', e);
  RESET ROLE;
  -- Nota storica più lunga di 120: resta leggibile e risalvabile uguale, senza diventare preferenza.
  UPDATE public.shopping_list_items SET notes = repeat('c', 200) WHERE id = v_item;
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.save_shopping_item_note(c_b, v_item, repeat('c', 200), true); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  RESET ROLE;
  res := res || jsonb_build_object('09_nota_storica_lunga', jsonb_build_object('esito', e,
    'lunghezza_riga', (SELECT char_length(notes) FROM public.shopping_list_items WHERE id = v_item),
    'lunghezza_preferenza', (SELECT char_length(note) FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod)));

  -- 5. Nuova riga di Lista: la preferenza viene proposta; una nota esplicita non viene sostituita; senza preferenza resta vuota.
  INSERT INTO public.shopping_list_items (company_id, list_id, product_id) VALUES (c_b, v_empty, v_prod) RETURNING id INTO v_new;
  INSERT INTO public.shopping_list_items (company_id, list_id, product_id) VALUES (c_b, v_empty, v_other) RETURNING id INTO v_new2;
  res := res || jsonb_build_object('10_nuova_lista', jsonb_build_object(
    'proposta_uguale_alla_preferenza', (SELECT i.notes = n.note FROM public.shopping_list_items i JOIN public.company_product_notes n ON n.company_id = c_b AND n.product_id = v_prod WHERE i.id = v_new),
    'senza_preferenza', (SELECT notes FROM public.shopping_list_items WHERE id = v_new2)));
  DELETE FROM public.shopping_list_items WHERE id = v_new;
  INSERT INTO public.shopping_list_items (company_id, list_id, product_id, notes) VALUES (c_b, v_empty, v_prod, 'solo oggi') RETURNING id INTO v_new;
  res := res || jsonb_build_object('11_nota_esplicita_resta', (SELECT notes FROM public.shopping_list_items WHERE id = v_new));
  -- Nota vuota con Ricorda attivo: toglie la preferenza.
  SET LOCAL ROLE authenticated;
  PERFORM public.save_shopping_item_note(c_b, v_new, '', true);
  -- Accessi cliente.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.save_shopping_item_note(c_b, v_item, 'x', true); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('13_non_membro_scrive', e);
  BEGIN PERFORM 1 FROM public.company_product_notes_list(c_b); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('14_non_membro_legge', e);
  SELECT count(*) INTO n FROM public.company_product_notes WHERE company_id = c_b;
  res := res || jsonb_build_object('15_non_membro_tabella', n);
  RESET ROLE;
  res := res || jsonb_build_object('12_nota_vuota_toglie_preferenza', (SELECT count(*) FROM public.company_product_notes WHERE company_id = c_b AND product_id = v_prod));

  -- 6. Nota del fornitore.
  SELECT l.product_id, s.id INTO bp, sp FROM public.product_supplier_links l JOIN public.products s ON s.id = l.b2b_item_id
   WHERE l.company_id = c_b AND l.supplier_company_id = c_s AND l.is_active AND s.publish_status = 'pubblicato' AND s.b2b_visible ORDER BY s.code LIMIT 1;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.set_product_customer_note(c_s, sp, 'x'); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('20_cliente_scrive_nota_fornitore', e);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_s, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.set_product_customer_note(c_s, sp, long121); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('21_fornitore_121', e);
  PERFORM public.set_product_customer_note(c_s, sp, ' solo cassa intera ');
  BEGIN PERFORM 1 FROM public.supplier_product_notes(c_b); e := 'NESSUN ERRORE'; EXCEPTION WHEN OTHERS THEN e := SQLERRM; END;
  res := res || jsonb_build_object('22_non_membro_cliente_legge', e);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('23_cliente_collegato', jsonb_build_object(
    'funzione', (SELECT jsonb_agg(x.note) FROM public.supplier_product_notes(c_b) x WHERE x.product_id = bp),
    'vetrina', (SELECT customer_note FROM public.products WHERE id = sp)));
  RESET ROLE;
  UPDATE public.products SET b2b_visible = false WHERE id = sp;
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('24_prodotto_nascosto', jsonb_build_object(
    'funzione', (SELECT count(*) FROM public.supplier_product_notes(c_b) x WHERE x.product_id = bp),
    'vetrina', (SELECT count(*) FROM public.products WHERE id = sp)));
  RESET ROLE;
  UPDATE public.products SET b2b_visible = true WHERE id = sp;
  UPDATE public.supplier_customer_relations SET status = 'sospeso' WHERE seller_company_id = c_s AND buyer_company_id = c_b;
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('25_senza_collegamento_attivo', jsonb_build_object(
    'funzione', (SELECT count(*) FROM public.supplier_product_notes(c_b) x WHERE x.product_id = bp),
    'vetrina', (SELECT count(*) FROM public.products WHERE id = sp)));
  RESET ROLE;
  res := res || jsonb_build_object('26_nota_cliente_e_fornitore_distinte', (SELECT count(*) FROM public.company_product_notes WHERE note = 'solo cassa intera'));

  -- 7. Import da foglio Danea: la nota del fornitore non viene toccata.
  INSERT INTO public.danea_archives (company_id, name, is_internal, is_default, created_by) VALUES (c_b, 'TEST Note', false, false, u1) RETURNING id INTO a;
  INSERT INTO public.products (company_id, archive_id, code, description, danea_um, origin, customer_note) VALUES (c_b, a, 'T-N', 'VECCHIO NOME', 'kg', 'danea', 'nota che resta') RETURNING id INTO pa;
  PERFORM public.danea_apply_product_sheet(c_b, a, u1, 'Elenco prodotti Danea (.ods)', 1, jsonb_build_array(
    jsonb_build_object('code', 'T-N', 'description', 'NOME NUOVO', 'um', 'pz', 'publish', true)), ARRAY[]::uuid[], true);
  res := res || jsonb_build_object('30_dopo_import', (SELECT jsonb_build_object('descrizione', description, 'nota_fornitore', customer_note) FROM public.products WHERE id = pa));

  RAISE EXCEPTION 'NOTE %', jsonb_pretty(res);
END $$;
