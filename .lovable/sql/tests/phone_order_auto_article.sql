-- Ordine telefonico con articolo del cliente creato in automatico. Cliente: 3 EMME ROMA SRL (azienda di prova).
-- Il fornitore del rapporto è trevi srl: di trevi si LEGGONO solo prodotti e si usa un DDT temporaneo; nessun dato di trevi viene modificato.
-- Ogni scenario gira in un blocco annullato e il DO termina SEMPRE con un errore: nessun dato resta salvato.
DO $$
DECLARE
  c_s uuid := '26001897-7b14-434d-b319-545b44de3c48'; c_b uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  c_rel uuid := '2820c27d-b48c-4202-a12c-6ee648cea802'; u_s uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; u_b uuid;
  p_new uuid := 'f59fe247-8845-44b3-96d9-2f1ecd5fd707'; -- 0034, pubblicato, mai collegato da 3 EMME
  p_new2 uuid := '3a61e195-6960-4990-83fb-f0e340c125fa'; -- 0062
  s record; d uuid; d2 uuid; o uuid; res jsonb := '{}'; v_out jsonb; v_err text; v_lines jsonb;
BEGIN
  SELECT m.user_id INTO u_b FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.role = 'amministratore'
   WHERE m.company_id = c_b AND m.status = 'attivo' ORDER BY m.created_at LIMIT 1;
  FOR s IN SELECT * FROM (VALUES ('01_crea_e_riusa'), ('02_secondo_ddt_nessun_doppione'), ('03_rapporto_non_attivo'), ('04_prodotto_nascosto'),
      ('05_non_membro'), ('06_atomicita'), ('07_cliente_invariato')) x(name) LOOP
    BEGIN
      v_lines := CASE s.name
        WHEN '04_prodotto_nascosto' THEN jsonb_build_array(jsonb_build_object('code', '1803', 'description', 'Nascosto', 'qty', 1, 'um', 'kg', 'um_normalized', 'kg', 'price', 1))
        WHEN '06_atomicita' THEN jsonb_build_array(jsonb_build_object('code', '0034', 'description', 'Nuovo', 'qty', 2, 'um', 'kg', 'um_normalized', 'kg', 'price', 1.5),
                                                  jsonb_build_object('code', 'ZZZ-NONE', 'description', 'Inesistente', 'qty', 1, 'um', 'kg', 'um_normalized', 'kg', 'price', 1))
        ELSE jsonb_build_array(jsonb_build_object('code', '0034', 'description', 'Nuovo', 'qty', 2, 'um', 'kg', 'um_normalized', 'kg', 'price', 1.5),
                               jsonb_build_object('code', '0283', 'description', 'Già collegato', 'qty', 1, 'um', 'kg', 'um_normalized', 'kg', 'price', 2)) END;
      INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, link_status, lines)
      VALUES ('trevi_incassi', 'test-auto-art-1', c_s, 'ddt', 'TEST-A1', current_date, '1410', 'da_controllare', v_lines) RETURNING id INTO d;
      INSERT INTO public.supplier_delivery_documents (source, external_id, seller_company_id, doc_type, doc_number, doc_date, customer_code, link_status, lines)
      VALUES ('trevi_incassi', 'test-auto-art-2', c_s, 'ddt', 'TEST-A2', current_date, '1410', 'da_controllare',
        jsonb_build_array(jsonb_build_object('code', '0034', 'description', 'Nuovo', 'qty', 3, 'um', 'kg', 'um_normalized', 'kg', 'price', 1.5))) RETURNING id INTO d2;
      IF s.name = '03_rapporto_non_attivo' THEN UPDATE public.supplier_customer_relations SET buyer_enabled = false WHERE id = c_rel; END IF;
      v_err := NULL; o := NULL;
      SET LOCAL ROLE authenticated;
      PERFORM set_config('request.jwt.claims', json_build_object('sub', CASE WHEN s.name = '05_non_membro' THEN u_b ELSE u_s END, 'role', 'authenticated')::text, true);
      IF s.name = '07_cliente_invariato' THEN
        BEGIN PERFORM public.add_catalog_product_to_own_products(c_b, c_s, p_new2); v_err := 'FORNITORE AMMESSO (ERRORE)';
        EXCEPTION WHEN OTHERS THEN v_err := SQLERRM; END;
        PERFORM set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
        v_out := jsonb_build_object('fornitore_senza_ordine', v_err, 'amministratore_cliente', public.add_catalog_product_to_own_products(c_b, c_s, p_new2)->>'status');
        RESET ROLE;
      ELSE
        BEGIN
          o := public.create_phone_order_from_document(d, '{}'::jsonb);
          IF s.name = '02_secondo_ddt_nessun_doppione' THEN o := public.create_phone_order_from_document(d2, '{}'::jsonb); END IF;
        EXCEPTION WHEN OTHERS THEN v_err := SQLERRM; END;
        RESET ROLE;
        SELECT jsonb_build_object('errore', v_err, 'ordine_creato', o IS NOT NULL,
          'righe_ordine', (SELECT jsonb_agg(jsonb_build_object('cod_fornitore', i.supplier_product_code, 'cod_cliente_interno', i.product_code ~ '^00-', 'um', i.unit_code) ORDER BY i.supplier_product_code) FROM public.purchase_order_items i WHERE i.order_id = o),
          'articoli_cliente_0034', (SELECT count(*) FROM public.products p WHERE p.company_id = c_b AND p.created_from_product_id = p_new),
          'collegamenti_attivi_0034', (SELECT count(*) FROM public.product_supplier_links l WHERE l.company_id = c_b AND l.b2b_item_id = p_new AND l.is_active),
          'articolo', (SELECT jsonb_build_object('codice_interno', p.code ~ '^00-', 'stato', p.publish_status, 'marcato_da_ddt', p.created_from_document_id = d,
              'um_collegamento', (SELECT u.code FROM public.product_supplier_links l JOIN public.units_of_measure u ON u.id = l.purchase_unit_id WHERE l.product_id = p.id AND l.is_active),
              'cod_fornitore', (SELECT l.supplier_product_code FROM public.product_supplier_links l WHERE l.product_id = p.id AND l.is_active),
              'preferiti', (SELECT count(*) FROM public.company_product_favorites f WHERE f.product_id = p.id),
              'lotti', (SELECT count(*) FROM public.stock_lots sl WHERE sl.product_id = p.id))
            FROM public.products p WHERE p.company_id = c_b AND p.created_from_product_id = p_new),
          'audit_attore_fornitore', (SELECT bool_and(a.actor_user_id = u_s) FROM public.audit_events a WHERE a.company_id = c_b AND a.action = 'catalog_product.add_to_own' AND a.created_at = now())) INTO v_out;
      END IF;
      RAISE EXCEPTION USING ERRCODE = 'ZZ001', MESSAGE = v_out::text;
    EXCEPTION
      WHEN SQLSTATE 'ZZ001' THEN RESET ROLE; res := res || jsonb_build_object(s.name, jsonb_strip_nulls(SQLERRM::jsonb));
      WHEN OTHERS THEN RESET ROLE; res := res || jsonb_build_object(s.name, 'ERRORE: ' || SQLERRM);
    END;
  END LOOP;
  RAISE EXCEPTION 'PHONE_AUTO_ARTICLE_TEST %', res::text;
END $$;
