-- Passo 4: conferma automatica per riga, segno sulla riga e correzione. Solo aggiunte; interruttore invariato (spento).

-- 1) Ora di partenza: momento in cui la consegna è stata registrata qui. Vuota per i documenti esistenti.
ALTER TABLE public.supplier_delivery_documents ADD COLUMN consegna_registrata_at timestamptz;
COMMENT ON COLUMN public.supplier_delivery_documents.consegna_registrata_at IS
  'Quando lo stato «consegnato» è arrivato da Incassi. NULL per i documenti precedenti: per loro vale solo consegna_at.';

CREATE OR REPLACE FUNCTION public._stamp_consegna_registrata() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NEW.consegna_stato = 'consegnato' AND NEW.consegna_registrata_at IS NULL
     AND (TG_OP = 'INSERT' OR OLD.consegna_stato IS DISTINCT FROM 'consegnato') THEN
    NEW.consegna_registrata_at := now();
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public._stamp_consegna_registrata() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_stamp_consegna_registrata BEFORE INSERT OR UPDATE ON public.supplier_delivery_documents
  FOR EACH ROW EXECUTE FUNCTION public._stamp_consegna_registrata();

-- 2) Segno sulla riga del carico. Vuoto per tutti i carichi esistenti.
ALTER TABLE public.goods_receipt_items ADD COLUMN auto_confirmed_at timestamptz;
COMMENT ON COLUMN public.goods_receipt_items.auto_confirmed_at IS
  'Riga confermata dalla chiusura automatica (un''ora dalla consegna). NULL = confermata da una persona.';

-- 3) Correzioni di una riga confermata automaticamente: storico in sola aggiunta, scritto solo dal comando.
CREATE TABLE public.goods_receipt_item_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  receipt_item_id uuid NOT NULL REFERENCES public.goods_receipt_items(id),
  movement_id uuid NOT NULL REFERENCES public.inventory_movements(id),
  previous_quantity numeric NOT NULL,
  new_quantity numeric NOT NULL CHECK (new_quantity >= 0),
  delta numeric NOT NULL CHECK (delta <> 0),
  unit_code text,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  lot_remaining_after numeric,
  corrected_by uuid NOT NULL,
  corrected_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX goods_receipt_item_corrections_item_idx ON public.goods_receipt_item_corrections (receipt_item_id, created_at);
CREATE INDEX goods_receipt_item_corrections_company_idx ON public.goods_receipt_item_corrections (company_id);
CREATE INDEX goods_receipt_item_corrections_movement_idx ON public.goods_receipt_item_corrections (movement_id);
GRANT SELECT ON public.goods_receipt_item_corrections TO authenticated;
GRANT ALL ON public.goods_receipt_item_corrections TO service_role;
ALTER TABLE public.goods_receipt_item_corrections ENABLE ROW LEVEL SECURITY;
CREATE POLICY goods_receipt_item_corrections_read ON public.goods_receipt_item_corrections
  FOR SELECT TO authenticated USING (public.is_company_member(company_id));

-- 4) «Correggi»: quantità giusta + motivo. Non tocca riga, lotto e movimento già scritti: aggiunge un movimento di rettifica sul lotto.
CREATE OR REPLACE FUNCTION public.correct_auto_confirmed_receipt_item(_receipt_item_id uuid, _quantity numeric, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_it public.goods_receipt_items; v_r public.goods_receipts; v_lot public.stock_lots;
  v_current numeric; v_delta numeric; v_mov uuid; v_corr uuid; v_remaining numeric; v_name text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  SELECT * INTO v_it FROM public.goods_receipt_items WHERE id = _receipt_item_id FOR UPDATE;
  IF v_it.id IS NULL OR NOT public.is_company_member(v_it.company_id) THEN RAISE EXCEPTION 'Riga del carico non trovata'; END IF;
  IF NOT public.is_company_admin(v_it.company_id) THEN
    RAISE EXCEPTION 'Correzione riservata all''amministratore dell''azienda';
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

-- 5) Righe del carico automatico: solo quelle che la funzione condivisa dà «abbinata», alla quantità del documento.
CREATE OR REPLACE FUNCTION public._auto_close_receive_lines(_order_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_match jsonb; v_m jsonb; v_oi public.purchase_order_items; v_lines jsonb := '[]'::jsonb;
  v_q numeric; v_p numeric; v_qty numeric; v_price numeric; v_cost numeric; v_pcode text; v_pqty numeric; v_pur text; v_stock text;
BEGIN
  v_match := public.ddt_order_line_matches(_order_id);
  IF v_match->>'document_state' IS DISTINCT FROM 'un_documento' THEN
    RAISE EXCEPTION 'DA_CONTROLLARE: %', COALESCE(v_match->>'document_state_reason', 'documento di consegna da controllare');
  END IF;
  FOR v_m IN SELECT x FROM jsonb_array_elements(v_match->'lines') x WHERE x->>'status' = 'abbinata' ORDER BY (x->>'order_position')::integer LOOP
    SELECT * INTO v_oi FROM public.purchase_order_items WHERE id = (v_m->>'order_item_id')::uuid AND order_id = _order_id;
    CONTINUE WHEN v_oi.id IS NULL;
    v_q := (v_m->>'quantity')::numeric; v_p := (v_m->>'ordered_quantity')::numeric;
    v_stock := lower(btrim(COALESCE(v_oi.unit_code, '')));
    v_pur := lower(btrim(COALESCE(v_oi.purchase_unit_code, v_oi.unit_code, '')));
    -- Stessa unità: quantità del documento (uguale all'ordinato). Pezzi/casse ordinati: «come ordinato», i kg di magazzino sono quelli del documento.
    v_qty := CASE WHEN v_m->>'quantity_basis' = 'magazzino' THEN v_p ELSE v_q END;
    v_price := CASE WHEN jsonb_typeof(v_m->'price') = 'number' THEN (v_m->>'price')::numeric END;
    IF v_price IS NOT NULL THEN
      v_cost := v_price; v_pcode := v_oi.unit_code; v_pqty := v_q;
    ELSE
      v_cost := v_oi.unit_cost; v_pcode := v_oi.price_unit_code;
      v_pqty := CASE WHEN v_pcode IS NULL THEN NULL WHEN lower(v_pcode) = v_pur THEN v_qty WHEN lower(v_pcode) = v_stock THEN v_q END;
    END IF;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'order_item_id', v_oi.id, 'delivery_item_id', NULL, 'version', v_oi.updated_at,
      'receipt_id', NULL, 'receipt_item_id', NULL, 'receipt_version', NULL, 'receipt_item_version', NULL,
      'excess_confirmed', false, 'ddt_document_id', NULL,
      'outcome', 'ok', 'quantity', v_qty, 'arrived_quantity', v_qty,
      'declared_stock_quantity', v_q, 'verified_quantity', v_q, 'missing_reason', NULL, 'reason', 'altro',
      'notes', NULL, 'producer', NULL, 'lot', NULL, 'expiry', NULL,
      'unit_cost', v_cost, 'price_unit_code', v_pcode, 'price_quantity', v_pqty,
      'substitute_product_id', NULL, 'substitute_quantity', NULL));
  END LOOP;
  IF jsonb_array_length(v_lines) = 0 THEN
    RAISE EXCEPTION 'DA_CONTROLLARE: nessuna riga confermabile da sola (quantità diverse dal documento, righe mancanti o da controllare)';
  END IF;
  RETURN v_lines;
END $fn$;
REVOKE ALL ON FUNCTION public._auto_close_receive_lines(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._auto_close_receive_lines(uuid) TO service_role;

-- 6) Esecuzione periodica: per riga. Con la regola spenta esce subito, come prima.
CREATE OR REPLACE FUNCTION public.auto_close_delivered_orders(_limit integer DEFAULT 25, _only_order uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_c record; v_o public.purchase_orders; v_doc public.supplier_delivery_documents; v_lines jsonb; v_res jsonb; v_match jsonb;
  v_closed integer := 0; v_retro integer := 0; v_review integer := 0; v_partial integer := 0; v_msg text; v_retroactive boolean;
  v_total integer; v_done integer; v_all boolean;
BEGIN
  IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.delivery_auto_close_settings WHERE activated_at IS NOT NULL AND activated_at <= now()) THEN
    RETURN jsonb_build_object('attiva', false);
  END IF;
  FOR v_c IN
    SELECT o.id, s.activated_at, r.seller_company_id
      FROM public.purchase_orders o
      JOIN public.supplier_customer_relations r ON r.id = o.relation_id
      JOIN public.delivery_auto_close_settings s ON s.seller_company_id = r.seller_company_id
       AND s.activated_at IS NOT NULL AND s.activated_at <= now()
     WHERE o.status IN ('inviato', 'parzialmente_consegnato')
       AND (_only_order IS NULL OR o.id = _only_order)
       -- L'ora parte dal più tardo tra consegna e registrazione della consegna.
       AND EXISTS (SELECT 1 FROM public.supplier_delivery_documents d
                    WHERE d.purchase_order_id = o.id AND d.seller_company_id = r.seller_company_id
                      AND d.link_status = 'collegato' AND d.consegna_stato = 'consegnato'
                      AND GREATEST(d.consegna_at, COALESCE(d.consegna_registrata_at, d.consegna_at)) <= now() - interval '60 minutes')
       AND NOT EXISTS (SELECT 1 FROM public.goods_receipts g WHERE g.order_id = o.id AND g.status = 'confermato')
       AND NOT EXISTS (SELECT 1 FROM public.purchase_delivery_disputes pd
                         JOIN public.purchase_delivery_items di ON di.id = pd.delivery_item_id
                         JOIN public.purchase_deliveries dl ON dl.id = di.delivery_id
                        WHERE dl.order_id = o.id AND pd.status = 'aperta')
       AND NOT EXISTS (SELECT 1 FROM public.purchase_order_auto_close_issues i
                        WHERE i.order_id = o.id AND i.resolved_at IS NULL
                          AND i.last_checked_at > now() - interval '55 minutes' AND _only_order IS NULL)
     ORDER BY o.sent_at
     LIMIT GREATEST(1, LEAST(COALESCE(_limit, 25), 200))
     FOR UPDATE OF o SKIP LOCKED
  LOOP
    BEGIN
      SELECT * INTO v_o FROM public.purchase_orders WHERE id = v_c.id;
      IF v_o.status NOT IN ('inviato', 'parzialmente_consegnato') THEN CONTINUE; END IF;
      SELECT d.* INTO v_doc FROM public.supplier_delivery_documents d
       WHERE d.purchase_order_id = v_o.id AND d.link_status = 'collegato' AND d.consegna_stato = 'consegnato'
       ORDER BY d.consegna_at DESC LIMIT 1;
      v_retroactive := GREATEST(v_doc.consegna_at, COALESCE(v_doc.consegna_registrata_at, v_doc.consegna_at)) < v_c.activated_at;
      v_res := NULL; v_all := true; v_total := NULL; v_done := NULL;
      IF NOT v_retroactive THEN
        v_lines := public._auto_close_receive_lines(v_o.id);
        v_match := public.ddt_order_line_matches(v_o.id);
        v_total := jsonb_array_length(v_match->'lines'); v_done := jsonb_array_length(v_lines);
        -- Tutto chiuso solo se ogni riga d'ordine è confermata e non restano righe in più da decidere.
        v_all := v_done = v_total
          AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_match->'extra_lines') x WHERE (x->>'loadable')::boolean IS TRUE);
        PERFORM set_config('app.system_receipt_order', v_o.id::text, true);
        v_res := public.receive_purchase_order(v_o.id, v_lines, md5('auto_close:' || v_o.id::text)::uuid, v_o.updated_at,
                   NULL, NULL, 'Carico automatico: righe confermate dopo 1 ora dalla consegna');
        PERFORM set_config('app.system_receipt_order', '', true);
        -- Segno sulla riga: solo le righe caricate da questa esecuzione.
        UPDATE public.goods_receipt_items SET auto_confirmed_at = now()
         WHERE receipt_id = (v_res->>'receipt_id')::uuid AND verified_quantity > 0 AND auto_confirmed_at IS NULL;
      END IF;
      IF v_all THEN
        UPDATE public.purchase_orders SET status = 'consegnato'
         WHERE id = v_o.id AND status IN ('inviato', 'parzialmente_consegnato');
      ELSE
        -- Restano righe a una persona: l'ordine non si chiude.
        UPDATE public.purchase_orders SET status = 'parzialmente_consegnato'
         WHERE id = v_o.id AND status IN ('inviato', 'consegnato');
      END IF;
      INSERT INTO public.purchase_order_changes (order_id, buyer_company_id, seller_company_id, field, label, old_value, new_value, changed_by)
      VALUES (v_o.id, v_o.company_id, v_c.seller_company_id,
              CASE WHEN v_retroactive THEN 'auto_closed_retroactive' WHEN v_all THEN 'auto_closed' ELSE 'auto_confirmed_partial' END,
              CASE WHEN v_retroactive THEN 'Chiuso retroattivamente, senza carico (consegna precedente all''attivazione)'
                   WHEN v_all THEN 'Chiuso automaticamente dopo 1 ora dalla consegna'
                   ELSE format('Confermate automaticamente %s righe su %s dopo 1 ora dalla consegna: le altre restano da confermare', v_done, v_total) END,
              v_o.status::text,
              CASE WHEN v_all THEN 'consegnato' ELSE 'parzialmente consegnato' END || ' · DDT n. ' || COALESCE(v_doc.doc_number, '—'), NULL);
      INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
      VALUES (v_o.company_id, NULL, 'purchase_order.auto_closed', 'purchase_order', v_o.id,
              jsonb_build_object('actor', 'sistema', 'retroactive', v_retroactive, 'document_id', v_doc.id,
                                 'receipt_id', v_res->>'receipt_id', 'partial', NOT v_all,
                                 'confirmed_lines', v_done, 'order_lines', v_total));
      UPDATE public.purchase_order_auto_close_issues SET resolved_at = now() WHERE order_id = v_o.id AND resolved_at IS NULL;
      IF v_retroactive THEN v_retro := v_retro + 1; ELSIF v_all THEN v_closed := v_closed + 1; ELSE v_partial := v_partial + 1; END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Per ordine: il blocco annulla ogni scrittura di questo ordine; resta solo il motivo.
      v_msg := regexp_replace(SQLERRM, '^DA_CONTROLLARE: ', '');
      PERFORM set_config('app.system_receipt_order', '', true);
      INSERT INTO public.purchase_order_auto_close_issues (order_id, seller_company_id, buyer_company_id, reason)
      SELECT o.id, v_c.seller_company_id, o.company_id, left(v_msg, 500) FROM public.purchase_orders o WHERE o.id = v_c.id
      ON CONFLICT (order_id) DO UPDATE SET reason = EXCLUDED.reason, last_checked_at = now(), resolved_at = NULL;
      v_review := v_review + 1;
    END;
  END LOOP;
  RETURN jsonb_build_object('attiva', true, 'chiusi_con_carico', v_closed, 'confermati_in_parte', v_partial,
                            'chiusi_retroattivi', v_retro, 'da_controllare', v_review);
END $fn$;
REVOKE ALL ON FUNCTION public.auto_close_delivered_orders(integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_close_delivered_orders(integer, uuid) TO service_role;