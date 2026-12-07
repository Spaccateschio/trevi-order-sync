-- Avviso «Ordini da controllare»: quando si vede (_auto_close_issue_open) e comando «Segna come controllato».
-- Prova solo su 3 EMME ROMA SRL; il DO termina SEMPRE con un errore: nulla resta salvato.
-- Dentro la transazione annullata 3 EMME diventa venditore e riceve un avviso finto su un proprio ordine inviato.
-- Esito atteso in auto_close_issue_dismiss.expected.
DO $$
DECLARE
  c uuid := '052667cd-c742-43b4-87f9-02ef0527a1d5';
  u_o uuid := 'b9db9303-4b9d-4135-a8d5-94bfb6fa5758'; m_o uuid := '49458c28-fb71-4875-ab7b-0ee74e25bb9c'; -- titolare
  u_x uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; -- utente di un'altra azienda
  o_a uuid := '67a7ca2f-adad-48cf-890c-1f47d850d491'; -- ORD-2026-00028 di 3 EMME (annullato): aperto solo dentro la prova
  res jsonb := '{}'; v_status text; v_err text; v_ok boolean;
BEGIN
  PERFORM set_config('app.sell_approval', 'approved', true);
  UPDATE public.companies SET can_sell = true WHERE id = c;
  UPDATE public.purchase_orders SET status = 'inviato' WHERE id = o_a;
  SELECT status INTO v_status FROM public.purchase_orders WHERE id = o_a;
  INSERT INTO public.purchase_order_auto_close_issues (order_id, seller_company_id, buyer_company_id, reason)
  VALUES (o_a, c, c, 'il DDT n. PROVA ha una riga non abbinabile all''ordine (FRAGOLE)');

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  res := res || jsonb_build_object('01_avviso_aperto', jsonb_build_object('stato_ordine', v_status,
    'elenco', (SELECT count(*) FROM public.seller_auto_close_issues() WHERE order_id = o_a),
    'home', public.home_day_summary(m_o)->'autoCloseIssues',
    'pannello', jsonb_array_length(public.home_day_detail(m_o, 'autoCloseIssues')->'rows')));

  -- 02 estraneo: non può togliere l'avviso.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_x, 'role', 'authenticated')::text, true);
  BEGIN v_ok := public.dismiss_auto_close_issue(o_a); v_err := 'NESSUN ERRORE';
  EXCEPTION WHEN OTHERS THEN v_err := SQLERRM; END;
  res := res || jsonb_build_object('02_estraneo', v_err);

  -- 03 collaboratore del fornitore: l'avviso sparisce, l'ordine non cambia.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_o, 'role', 'authenticated')::text, true);
  v_ok := public.dismiss_auto_close_issue(o_a);
  res := res || jsonb_build_object('03_segnato_controllato', jsonb_build_object('risposta', v_ok,
    'elenco', (SELECT count(*) FROM public.seller_auto_close_issues() WHERE order_id = o_a),
    'home', public.home_day_summary(m_o)->'autoCloseIssues',
    'pannello', jsonb_array_length(coalesce(public.home_day_detail(m_o, 'autoCloseIssues')->'rows', '[]'::jsonb))));
  RESET ROLE;
  res := jsonb_set(res, '{03_segnato_controllato,stato_ordine_invariato}', to_jsonb((SELECT status::text = v_status FROM public.purchase_orders WHERE id = o_a)));
  res := jsonb_set(res, '{03_segnato_controllato,autore_registrato}', to_jsonb((SELECT dismissed_by = u_o FROM public.purchase_order_auto_close_issues WHERE order_id = o_a)));
  res := jsonb_set(res, '{03_segnato_controllato,audit}', to_jsonb((SELECT count(*) FROM public.audit_events a WHERE a.entity_id = o_a AND a.action = 'purchase_order.auto_close_issue_dismissed' AND a.actor_user_id = u_o)));

  -- 04 il motivo cambia (come farebbe il controllo automatico): l'avviso torna.
  UPDATE public.purchase_order_auto_close_issues SET reason = 'quantità del DDT da controllare (PROVA)', last_checked_at = now() WHERE order_id = o_a;
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('04_motivo_cambiato', jsonb_build_object(
    'elenco', (SELECT count(*) FROM public.seller_auto_close_issues() WHERE order_id = o_a),
    'home', public.home_day_summary(m_o)->'autoCloseIssues'));
  RESET ROLE;

  -- 05 il cliente registra l'arrivo: l'avviso sparisce da solo; 06 non c'è più nulla da togliere.
  INSERT INTO public.goods_receipts (company_id, archive_id, order_id, supplier_record_id, location_id, number, status)
  SELECT company_id, archive_id, id, supplier_record_id, destination_location_id, 'CAR-TEST', 'confermato' FROM public.purchase_orders WHERE id = o_a;
  SET LOCAL ROLE authenticated;
  res := res || jsonb_build_object('05_arrivo_registrato', jsonb_build_object(
    'elenco', (SELECT count(*) FROM public.seller_auto_close_issues() WHERE order_id = o_a),
    'home', public.home_day_summary(m_o)->'autoCloseIssues',
    'pannello', jsonb_array_length(coalesce(public.home_day_detail(m_o, 'autoCloseIssues')->'rows', '[]'::jsonb))),
    '06_niente_da_togliere', public.dismiss_auto_close_issue(o_a));
  RESET ROLE;

  RAISE EXCEPTION 'ESITO (annullato, nulla salvato): %', res;
END $$;
