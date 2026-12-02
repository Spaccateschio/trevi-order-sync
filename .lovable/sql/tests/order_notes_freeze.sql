-- Congela il comportamento delle tre funzioni che creano righe d'ordine dalla Lista della spesa
-- (generate_supplier_order, close_shopping_list, create_purchase_orders_from_list) su una Lista di 3 EMME ROMA SRL.
-- Le funzioni sono chiamate come utente autenticato reale (ruolo authenticated + JWT dell'amministratore di 3 EMME).
-- Sei scenari (3 funzioni × senza nota / con nota sulla prima riga), ognuno annullato da solo; il DO termina SEMPRE
-- con un errore: nessun dato resta salvato. Il risultato è nel messaggio: impronta md5, righe d'ordine, esito, note copiate.
-- Solo per «create» la Lista viene portata a «confermata» dentro la transazione annullata (non esiste una Lista confermata di prova).
-- Atteso: le impronte «senza nota» restano IDENTICHE prima e dopo la modifica; «con nota» cambia solo la nota della riga d'ordine.
DO $$
DECLARE
  c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5'; v_list uuid := 'c13ff1e7-f532-469a-8c56-ff7c4b25fcb6';
  v_fn text; v_note boolean; u_b uuid; v_item uuid; v_snap jsonb; v_rows jsonb; v_out text; t record; s record; n int;
  v_all text := ''; v_msg text;
BEGIN
  SELECT m.user_id INTO u_b FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.role = 'amministratore'
   WHERE m.company_id = c_b AND m.status = 'attivo' ORDER BY m.created_at LIMIT 1;
  SELECT i.id INTO v_item FROM public.shopping_list_items i JOIN public.products p ON p.id = i.product_id
   WHERE i.list_id = v_list AND EXISTS (SELECT 1 FROM public.shopping_list_item_suppliers a WHERE a.item_id = i.id AND a.deselected_at IS NULL)
   ORDER BY p.code LIMIT 1;
  FOREACH v_fn IN ARRAY ARRAY['generate','close','create'] LOOP
  FOREACH v_note IN ARRAY ARRAY[false, true] LOOP
  BEGIN
    v_snap := '{}'; n := 0;
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
    IF v_note THEN PERFORM public.set_shopping_list_item_notes(c_b, v_item, 'maturo, calibro grande'); END IF;
    BEGIN
      IF v_fn = 'generate' THEN
        FOR s IN SELECT a.supplier_record_id FROM public.shopping_list_item_suppliers a JOIN public.shopping_list_items i ON i.id = a.item_id
                   JOIN public.supplier_records sr ON sr.id = a.supplier_record_id
                  WHERE i.list_id = v_list AND a.deselected_at IS NULL GROUP BY a.supplier_record_id, sr.legal_name ORDER BY sr.legal_name
        LOOP
          n := n + 1;
          PERFORM public.generate_supplier_order(v_list, s.supplier_record_id, ('00000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, '{}'::jsonb, NULL);
        END LOOP;
      ELSIF v_fn = 'close' THEN
        PERFORM public.close_shopping_list(c_b, v_list, jsonb_build_object('date', '2030-01-15'), 'nota generale', '[]'::jsonb, '[]'::jsonb);
      ELSE
        RESET ROLE;
        UPDATE public.shopping_lists SET status = 'confermata', confirmed_at = now() WHERE id = v_list;
        SET LOCAL ROLE authenticated;
        PERFORM public.create_purchase_orders_from_list(c_b, v_list, NULL, NULL);
      END IF;
      v_out := 'NESSUN ERRORE';
    EXCEPTION WHEN OTHERS THEN v_out := SQLERRM; END;
    RESET ROLE;
    FOR t IN SELECT * FROM (VALUES
      ('shopping_lists', format('id=%L', v_list)),
      ('shopping_list_items', format('list_id=%L', v_list)),
      ('purchase_orders', format('shopping_list_id=%L', v_list)),
      ('purchase_order_items', format('order_id in (select id from public.purchase_orders where shopping_list_id=%L)', v_list)),
      ('shopping_list_direct_purchases', format('list_id=%L', v_list)),
      ('audit_events', 'created_at=now()')) x(tbl, cond)
    LOOP
      EXECUTE format($q$ select coalesce(jsonb_agg(r order by r::text), '[]') from (
        select (select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'string'
                   then to_jsonb(regexp_replace(e.value #>> '{}', '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'ID', 'g')) else e.value end)
                  from jsonb_each(to_jsonb(t)) e
                 where jsonb_typeof(e.value) not in ('object','array')
                   and (e.value #>> '{}' is null or (e.value #>> '{}' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-' and e.value #>> '{}' !~ '^\d{4}-\d\d-\d\dT'))) r
          from public.%I t where %s) s $q$, t.tbl, t.cond) INTO v_rows;
      v_snap := v_snap || jsonb_build_object(t.tbl, v_rows);
    END LOOP;
    v_snap := v_snap || jsonb_build_object('esito', v_out);
    RAISE EXCEPTION USING ERRCODE = 'P0099', MESSAGE = format('%s nota=%s: %s righe_ordine=%s esito=%s note=%s', v_fn, v_note, md5(v_snap::text),
      (SELECT count(*) FROM public.purchase_order_items oi JOIN public.purchase_orders o ON o.id = oi.order_id WHERE o.shopping_list_id = v_list),
      v_out,
      (SELECT coalesce(jsonb_agg(oi.notes ORDER BY oi.product_code, oi.supplier_product_code) FILTER (WHERE oi.notes IS NOT NULL), '[]')
         FROM public.purchase_order_items oi JOIN public.purchase_orders o ON o.id = oi.order_id WHERE o.shopping_list_id = v_list));
  EXCEPTION WHEN SQLSTATE 'P0099' THEN
    GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
    RESET ROLE;
    v_all := v_all || E'\n' || v_msg;
  END;
  END LOOP; END LOOP;
  RAISE EXCEPTION 'FREEZE%', v_all;
END $$;
