-- Prove della chiusura automatica su ordini di 3 EMME con dati temporanei (relazione, codice articolo, DDT, attivazione).
-- Ogni scenario gira in un blocco annullato; il DO termina SEMPRE con un errore: nessun dato resta salvato.
DO $$
DECLARE
  c_trevi uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_buyer uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  c_rel uuid := '2820c27d-b48c-4202-a12c-6ee648cea802'; c_sup uuid := 'b1a473f1-a22a-43d3-b1fd-1cb2bf4225be';
  o_a uuid := '6363bcff-a845-4c53-804d-ec57478e9a8f'; i_a uuid := '69663b17-5acf-402b-9d88-3d6aaeef404c'; -- 2 kg, magazzino kg
  o_b uuid := '367e2f75-0281-4c6d-b01b-62022405bcf7'; i_b uuid := 'a8400f01-4654-4215-9c08-a7ce51939e41'; -- 3 pezzi, magazzino kg
  o_c uuid := 'b4ab9a0f-b6a6-4af2-9e1b-2594aee629de'; i_c uuid := 'fab04703-b5d1-4f2b-8abc-57db8c240daf'; -- consegna del fornitore in sospeso
  s record; v_r jsonb; v_r2 jsonb; v_out jsonb; res jsonb := '{}';
BEGIN
  FOR s IN SELECT * FROM (VALUES
    ('01_regola_spenta',        o_a, i_a, 2::numeric,   'kg',    90, 'consegnato',     NULL::int, ''),
    ('02_carico_ok_due_volte',  o_a, i_a, 2,            'kg',    90, 'consegnato',     120, 'twice'),
    ('03_eccedenza_kg',         o_a, i_a, 2.4,          'kg',    90, 'consegnato',     120, ''),
    ('04_parziale',             o_a, i_a, 1.5,          'kg',    90, 'consegnato',     120, ''),
    ('05_retroattivo',          o_a, i_a, 2,            'kg',   180, 'consegnato',     120, ''),
    ('06_riga_ddt_in_piu',      o_a, i_a, 2,            'kg',    90, 'consegnato',     120, 'extra_line'),
    ('07_um_diversa',           o_a, i_a, 2,            'cassa', 90, 'consegnato',     120, ''),
    ('08_meno_di_un_ora',       o_a, i_a, 2,            'kg',    30, 'consegnato',     120, ''),
    ('09_non_consegnato',       o_a, i_a, 2,            'kg',    90, 'non_consegnato', 120, ''),
    ('10_carico_gia_confermato',o_a, i_a, 2,            'kg',    90, 'consegnato',     120, 'receipt'),
    ('11_contestazione_aperta', o_c, i_c, 1.2,          'kg',    90, 'consegnato',     120, 'dispute'),
    ('12_consegna_in_sospeso',  o_c, i_c, 1.2,          'kg',    90, 'consegnato',     120, ''),
    ('13_pezzi_e_kg',           o_b, i_b, 1.2,          'kg',    90, 'consegnato',     120, ''),
    ('14_utente_autenticato',   o_a, i_a, 2,            'kg',    90, 'consegnato',     120, 'auth')
  ) x(name, ord, item, qty, um, mins, stato, act, extra) LOOP
    BEGIN
      UPDATE public.purchase_orders SET relation_id = c_rel, supplier_record_id = c_sup WHERE id = s.ord;
      -- Solo per preparare i dati di prova: si usa il permesso di modifica del cliente per dare un codice articolo alla riga.
      PERFORM set_config('app.customer_order_edit', 'on', true);
      UPDATE public.purchase_order_items SET supplier_product_code = 'T001' WHERE id = s.item;
      PERFORM set_config('app.customer_order_edit', '', true);
      INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date,
        purchase_order_id, buyer_company_id, link_status, consegna_stato, consegna_at, lines)
      VALUES ('trevi_incassi', 'test-auto-close', c_trevi, 'ddt', 'TEST-1', current_date, s.ord, c_buyer, 'collegato', s.stato,
        now() - make_interval(mins => s.mins),
        jsonb_build_array(jsonb_build_object('code', 'T001', 'description', 'Prova', 'qty', s.qty, 'um', s.um, 'um_normalized', s.um, 'price', 3.1, 'needs_review', false))
        || CASE WHEN s.extra = 'extra_line' THEN jsonb_build_array(jsonb_build_object('code', 'X999', 'description', 'Riga in più', 'qty', 1, 'um', 'kg')) ELSE '[]'::jsonb END);
      IF s.act IS NOT NULL THEN
        INSERT INTO public.delivery_auto_close_settings (seller_company_id, activated_at) VALUES (c_trevi, now() - make_interval(mins => s.act));
      END IF;
      IF s.extra = 'receipt' THEN
        INSERT INTO public.goods_receipts (company_id, archive_id, order_id, supplier_record_id, location_id, number, status)
        SELECT company_id, archive_id, id, supplier_record_id, destination_location_id, 'CAR-TEST', 'confermato' FROM public.purchase_orders WHERE id = s.ord;
      ELSIF s.extra = 'dispute' THEN
        INSERT INTO public.purchase_delivery_disputes (company_id, delivery_item_id, reason, status)
        VALUES (c_buyer, '32604a25-ce94-4503-b8bf-84f60484e861', 'altro', 'aperta');
      ELSIF s.extra = 'auth' THEN
        SET LOCAL ROLE authenticated;
        PERFORM set_config('request.jwt.claims', '{"sub":"b9db9303-4b9d-4135-a8d5-94bfb6fa5758","role":"authenticated"}', true);
      END IF;
      v_r := public.auto_close_delivered_orders(25, s.ord); v_r2 := NULL;
      IF s.extra = 'twice' THEN v_r2 := public.auto_close_delivered_orders(25, s.ord); END IF;
      SELECT jsonb_build_object('esito', v_r, 'seconda_esecuzione', v_r2,
        'stato', (SELECT status FROM public.purchase_orders WHERE id = s.ord),
        'carichi', (SELECT jsonb_agg(jsonb_build_object('stato', g.status, 'numero', g.number, 'confermato_da', g.confirmed_by, 'creato_da', g.created_by)) FROM public.goods_receipts g WHERE g.order_id = s.ord),
        'righe_carico', (SELECT jsonb_agg(jsonb_build_object('qta', ri.verified_quantity, 'um', ri.unit_code, 'prezzo', ri.unit_cost, 'um_prezzo', ri.price_unit_code, 'qta_prezzo', ri.price_quantity)) FROM public.goods_receipt_items ri JOIN public.goods_receipts g ON g.id = ri.receipt_id WHERE g.order_id = s.ord),
        'lotti', (SELECT jsonb_agg(jsonb_build_object('qta', l.initial_quantity, 'um', l.unit_code, 'costo', l.unit_cost)) FROM public.stock_lots l WHERE l.created_at = now()),
        'movimenti', (SELECT jsonb_agg(jsonb_build_object('tipo', m.movement_type, 'qta', m.quantity, 'autore', m.created_by)) FROM public.inventory_movements m JOIN public.goods_receipt_items ri ON ri.id = m.source_id JOIN public.goods_receipts g ON g.id = ri.receipt_id WHERE g.order_id = s.ord AND g.number <> 'CAR-TEST'),
        'u_m_acquisto_accettata', (SELECT jsonb_agg(di.accepted_purchase_quantity) FROM public.purchase_delivery_items di JOIN public.purchase_deliveries d ON d.id = di.delivery_id WHERE d.order_id = s.ord AND d.origin = 'operatore_interno'),
        'contestazioni_nuove', (SELECT count(*) FROM public.purchase_delivery_disputes WHERE created_at = now() AND reason <> 'altro'),
        'storico', (SELECT jsonb_agg(jsonb_build_object('voce', c.label, 'valore', c.new_value, 'autore', c.changed_by)) FROM public.purchase_order_changes c WHERE c.order_id = s.ord AND c.changed_at = now()),
        'audit_sistema', (SELECT count(*) FROM public.audit_events a WHERE a.created_at = now() AND a.actor_user_id IS NULL),
        'notifiche', (SELECT count(*) FROM public.notifications n WHERE n.created_at = now()),
        'da_controllare', (SELECT i.reason FROM public.purchase_order_auto_close_issues i WHERE i.order_id = s.ord AND i.resolved_at IS NULL),
        'flag_residuo', COALESCE(current_setting('app.system_receipt_order', true), '')) INTO v_out;
      RAISE EXCEPTION USING ERRCODE = 'ZZ001', MESSAGE = v_out::text;
    EXCEPTION
      WHEN SQLSTATE 'ZZ001' THEN res := res || jsonb_build_object(s.name, jsonb_strip_nulls(SQLERRM::jsonb));
      WHEN OTHERS THEN res := res || jsonb_build_object(s.name, 'ERRORE: ' || SQLERRM);
    END;
  END LOOP;
  RAISE EXCEPTION 'AUTO_CLOSE_TEST %', res::text;
END $$;
