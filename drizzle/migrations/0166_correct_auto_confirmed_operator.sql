-- Unica differenza rispetto alla 0164: il comando è ammesso all'amministratore e all'operatore dell'azienda cliente.
CREATE OR REPLACE FUNCTION public.correct_auto_confirmed_receipt_item(_receipt_item_id uuid, _quantity numeric, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_it public.goods_receipt_items; v_r public.goods_receipts; v_lot public.stock_lots;
  v_current numeric; v_delta numeric; v_mov uuid; v_corr uuid; v_remaining numeric; v_name text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  SELECT * INTO v_it FROM public.goods_receipt_items WHERE id = _receipt_item_id FOR UPDATE;
  IF v_it.id IS NULL OR NOT public.is_company_member(v_it.company_id) THEN RAISE EXCEPTION 'Riga del carico non trovata'; END IF;
  IF NOT (public.is_company_admin(v_it.company_id) OR public.has_company_role(v_it.company_id, 'operatore'::public.app_role)) THEN
    RAISE EXCEPTION 'Correzione riservata all''amministratore e all''operatore dell''azienda';
  END IF;
  SELECT * INTO v_r FROM public.goods_receipts WHERE id = v_it.receipt_id;
  IF v_it.auto_confirmed_at IS NULL OR v_r.status <> 'confermato' THEN
    RAISE EXCEPTION 'Si possono correggere solo le righe confermate automaticamente';
  END IF;
  IF _quantity IS NULL OR _quantity < 0 OR _quantity::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Indica la quantità arrivata davvero';
  END IF;
  IF _reason IS NULL OR length(btrim(_reason)) = 0 THEN RAISE EXCEPTION 'Il motivo della correzione è obbligatorio'; END IF;
  IF length(btrim(_reason)) > 300 THEN RAISE EXCEPTION 'Motivo troppo lungo (massimo 300 caratteri)'; END IF;
  SELECT * INTO v_lot FROM public.stock_lots WHERE goods_receipt_item_id = v_it.id;
  IF v_lot.id IS NULL THEN RAISE EXCEPTION 'Lotto del carico non trovato: correzione non possibile'; END IF;
  v_current := v_it.verified_quantity + COALESCE((SELECT sum(c.delta) FROM public.goods_receipt_item_corrections c WHERE c.receipt_item_id = v_it.id), 0);
  v_delta := _quantity - v_current;
  IF v_delta = 0 THEN RAISE EXCEPTION 'La quantità indicata è già quella registrata'; END IF;
  SELECT NULLIF(btrim(concat_ws(' ', p.first_name, p.last_name)), '') INTO v_name FROM public.profiles p WHERE p.user_id = auth.uid();

  -- Prima scrittura: da qui in poi solo eccezioni.
  INSERT INTO public.inventory_movements (company_id, archive_id, product_id, location_id, product_supplier_link_id, stock_lot_id,
    movement_type, quantity, unit_id, unit_code, source_table, source_id, notes, created_by)
  VALUES (v_lot.company_id, v_lot.archive_id, v_lot.product_id, v_lot.location_id, v_lot.product_supplier_link_id, v_lot.id,
    'rettifica', v_delta, v_lot.unit_id, v_lot.unit_code, 'goods_receipt_items', v_it.id,
    'Correzione di una riga confermata automaticamente: ' || btrim(_reason), auth.uid())
  RETURNING id INTO v_mov;
  SELECT COALESCE(sum(m.quantity), 0) INTO v_remaining FROM public.inventory_movements m WHERE m.stock_lot_id = v_lot.id;
  INSERT INTO public.goods_receipt_item_corrections (company_id, receipt_item_id, movement_id, previous_quantity, new_quantity, delta,
    unit_code, reason, lot_remaining_after, corrected_by, corrected_by_name)
  VALUES (v_it.company_id, v_it.id, v_mov, v_current, _quantity, v_delta, v_lot.unit_code, btrim(_reason), v_remaining, auth.uid(), v_name)
  RETURNING id INTO v_corr;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (v_it.company_id, auth.uid(), 'goods_receipt_item.auto_confirm_corrected', 'goods_receipt_item', v_it.id,
    jsonb_build_object('correction_id', v_corr, 'movement_id', v_mov, 'stock_lot_id', v_lot.id, 'previous_quantity', v_current,
      'new_quantity', _quantity, 'delta', v_delta, 'reason', btrim(_reason), 'lot_remaining_after', v_remaining));
  -- Lotto sotto zero: ammesso, si avvisa soltanto.
  RETURN jsonb_build_object('correction_id', v_corr, 'movement_id', v_mov, 'previous_quantity', v_current, 'new_quantity', _quantity,
    'delta', v_delta, 'unit_code', v_lot.unit_code, 'lot_remaining', v_remaining, 'lot_below_zero', v_remaining < 0,
    'corrected_by_name', v_name);
END $fn$;
REVOKE ALL ON FUNCTION public.correct_auto_confirmed_receipt_item(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.correct_auto_confirmed_receipt_item(uuid, numeric, text) TO authenticated, service_role;