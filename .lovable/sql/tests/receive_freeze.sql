-- Congela il comportamento di «Conferma carico» manuale (receive_purchase_order) su ordini di 3 EMME.
-- Si esegue come utente autenticato reale (ruolo authenticated + JWT) e termina SEMPRE con un errore:
-- tutta la transazione viene annullata, nessun dato resta salvato. Il risultato è l'impronta md5 nel messaggio.
-- Parametri (riga «params»): ordine, riga, utente, esito, quantità U.M. acquisto, arrivata, dichiarata magazzino, verificata magazzino.
DO $$
DECLARE
  p record; v_other uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; -- utente non membro di 3 EMME
  v_line jsonb; v_res jsonb; v_dup jsonb; v_snap jsonb := '{}'; v_rows jsonb; v_e1 text; v_e2 text; t record;
  v_ov timestamptz; v_iv timestamptz; v_cost numeric; v_pcode text;
BEGIN
  SELECT * INTO p FROM (VALUES (/*params*/)) x(ord, item, usr, outcome, q, a, d, v);
  SELECT updated_at INTO v_ov FROM public.purchase_orders WHERE id = p.ord;
  SELECT updated_at, unit_cost, price_unit_code INTO v_iv, v_cost, v_pcode FROM public.purchase_order_items WHERE id = p.item;
  v_line := jsonb_build_object('order_item_id', p.item, 'delivery_item_id', NULL, 'version', v_iv, 'receipt_id', NULL, 'receipt_item_id', NULL,
    'receipt_version', NULL, 'receipt_item_version', NULL, 'excess_confirmed', false, 'ddt_document_id', NULL, 'outcome', p.outcome,
    'quantity', p.q, 'arrived_quantity', p.a, 'declared_stock_quantity', p.d, 'verified_quantity', p.v, 'missing_reason', NULL,
    'reason', 'qualita', 'notes', NULL, 'producer', NULL, 'lot', NULL, 'expiry', NULL, 'unit_cost', v_cost, 'price_unit_code', v_pcode,
    'price_quantity', NULL, 'substitute_product_id', NULL, 'substitute_quantity', NULL);
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  BEGIN PERFORM public.receive_purchase_order(p.ord, jsonb_build_array(v_line), gen_random_uuid(), v_ov); v_e1 := 'NESSUN ERRORE';
  EXCEPTION WHEN OTHERS THEN v_e1 := SQLERRM; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  BEGIN PERFORM public.receive_purchase_order(p.ord, jsonb_build_array(v_line), gen_random_uuid(), v_ov); v_e2 := 'NESSUN ERRORE';
  EXCEPTION WHEN OTHERS THEN v_e2 := SQLERRM; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', p.usr, 'role', 'authenticated')::text, true);
  v_res := public.receive_purchase_order(p.ord, jsonb_build_array(v_line), '00000000-0000-4000-8000-0000000000aa', v_ov);
  v_dup := public.receive_purchase_order(p.ord, jsonb_build_array(v_line), '00000000-0000-4000-8000-0000000000aa', v_ov);
  RESET ROLE;
  FOR t IN SELECT * FROM (VALUES
    ('purchase_orders', format('id=%L', p.ord)), ('purchase_deliveries', format('order_id=%L', p.ord)),
    ('purchase_delivery_items', format('delivery_id in (select id from public.purchase_deliveries where order_id=%L)', p.ord)),
    ('purchase_delivery_line_events', 'created_at=now()'), ('purchase_delivery_disputes', 'created_at=now()'),
    ('goods_receipts', format('order_id=%L', p.ord)),
    ('goods_receipt_items', format('receipt_id in (select id from public.goods_receipts where order_id=%L)', p.ord)),
    ('stock_lots', 'created_at=now()'), ('inventory_movements', 'created_at=now()'), ('audit_events', 'created_at=now()'),
    ('notifications', 'created_at=now()'), ('purchase_order_changes', 'changed_at=now()'),
    ('supplier_price_observations', 'created_at=now()')) x(tbl, cond)
  LOOP
    EXECUTE format($q$ select coalesce(jsonb_agg(r order by r::text), '[]') from (
      select (select jsonb_object_agg(e.key, case when e.value #>> '{}' = %L then '"UTENTE"'::jsonb
                                             when jsonb_typeof(e.value) = 'string' then to_jsonb(regexp_replace(e.value #>> '{}', '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'ID', 'g'))
                                             else e.value end)
                from jsonb_each(to_jsonb(t)) e
               where jsonb_typeof(e.value) not in ('object','array')
                 and (e.value #>> '{}' is null or e.value #>> '{}' = %L
                      or (e.value #>> '{}' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-' and e.value #>> '{}' !~ '^\d{4}-\d\d-\d\dT'))) r
        from public.%I t where %s) s $q$, p.usr, p.usr, t.tbl, t.cond) INTO v_rows;
    v_snap := v_snap || jsonb_build_object(t.tbl, v_rows);
  END LOOP;
  v_snap := v_snap || jsonb_build_object('senza_utente', v_e1, 'non_membro', v_e2, 'doppione', v_dup->'duplicate', 'primo', v_res->'duplicate');
  RAISE EXCEPTION 'FREEZE % %', md5(v_snap::text), v_snap::text;
END $$;
