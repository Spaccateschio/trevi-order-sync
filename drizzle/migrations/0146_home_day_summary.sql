-- Home: riepilogo del giorno (sola lettura). Non scrive nulla; stesse regole di Preparazione/Tramogge per i passaggi.
CREATE FUNCTION public.home_day_summary(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; ids uuid[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date;
  v_todo int := 0; v_doing int := 0; v_ready int := 0; v_ddt int := 0; v_invoiced numeric := 0; v_collected numeric := 0;
  v_delivered int := 0; v_top text; v_pending int := 0; v_changes int := 0; v_issues int := 0;
BEGIN
  -- L'azienda nasce dall'appartenenza attiva dell'utente autenticato, mai da un id azienda del browser.
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;

  -- Stesso perimetro e stessa regola di hopper_station_overview.
  SELECT coalesce(array_agg(o.id), '{}') INTO ids
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id
   WHERE r.seller_company_id = c AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled
     AND o.sent_at IS NOT NULL AND o.status IN ('inviato', 'parzialmente_consegnato');
  SELECT count(*) FILTER (WHERE x.stage = 'da_preparare'), count(*) FILTER (WHERE x.stage = 'in_lavorazione')
    INTO v_todo, v_doing
    FROM public._order_preparation_stage(c, ids) x;

  SELECT count(*) INTO v_ready
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = c
    LEFT JOIN public.order_preparations op ON op.order_id = o.id
    LEFT JOIN LATERAL (SELECT min(sd.received_at) AS at FROM public.supplier_delivery_documents sd
                        WHERE sd.purchase_order_id = o.id AND sd.link_status = 'collegato' AND sd.seller_company_id = c) d ON true
   WHERE o.sent_at IS NOT NULL AND o.status <> 'annullato' AND o.origin IS DISTINCT FROM 'telefonico_ddt'
     AND (coalesce(op.ready_at, d.at) AT TIME ZONE 'Europe/Rome')::date = v_day;

  -- Trevi Incassi: DDT del giorno (numero e totale) e pagamenti registrati oggi.
  SELECT count(*), coalesce(sum(h.totale), 0) INTO v_ddt, v_invoiced
    FROM public.hub_contab_documenti h
   WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data = v_day AND NOT h.annullato;
  SELECT coalesce(sum(p.importo), 0) INTO v_collected
    FROM public.hub_contab_pagamenti p
   WHERE p.seller_company_id = c AND (p.data AT TIME ZONE 'Europe/Rome')::date = v_day;

  SELECT count(*) INTO v_delivered
    FROM public.supplier_delivery_documents sd
   WHERE sd.seller_company_id = c AND sd.doc_type = 'ddt' AND sd.consegna_stato = 'consegnato'
     AND (sd.consegna_at AT TIME ZONE 'Europe/Rome')::date = v_day;

  -- Più venduto: per valore, sulle righe dei DDT di oggi arrivati in app.
  SELECT t.descr INTO v_top FROM (
    SELECT max(nullif(btrim(e.x->>'description'), '')) AS descr,
           sum(CASE WHEN jsonb_typeof(e.x->'total') = 'number' THEN (e.x->>'total')::numeric
                    WHEN jsonb_typeof(e.x->'qty') = 'number' AND jsonb_typeof(e.x->'price') = 'number' THEN (e.x->>'qty')::numeric * (e.x->>'price')::numeric
                    ELSE 0 END) AS val
      FROM public.supplier_delivery_documents sd, jsonb_array_elements(coalesce(sd.lines, '[]'::jsonb)) e(x)
     WHERE sd.seller_company_id = c AND sd.doc_type = 'ddt' AND sd.doc_date = v_day
       AND btrim(coalesce(e.x->>'code', '')) <> ''
     GROUP BY lower(btrim(e.x->>'code'))
  ) t WHERE t.val > 0 AND t.descr IS NOT NULL ORDER BY t.val DESC, t.descr LIMIT 1;

  -- Attenzione: stessi insiemi delle pagine esistenti (DDT da abbinare non ignorati, richieste in attesa, chiusure automatiche aperte).
  SELECT count(*) INTO v_pending
    FROM public.supplier_delivery_documents sd
   WHERE sd.seller_company_id = c AND sd.purchase_order_id IS NULL AND sd.doc_type = 'ddt' AND sd.order_ref IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.source_document_id = sd.id)
     AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_document_ignores i WHERE i.document_id = sd.id);
  SELECT count(*) INTO v_changes FROM public.purchase_order_change_requests q
   WHERE q.seller_company_id = c AND q.status = 'in_attesa';
  SELECT count(*) INTO v_issues FROM public.purchase_order_auto_close_issues a
   WHERE a.seller_company_id = c AND a.resolved_at IS NULL;

  RETURN jsonb_build_object('day', v_day, 'toPrepare', v_todo, 'inProgress', v_doing, 'readyToday', v_ready,
    'deliveriesToday', v_ddt, 'deliveredToday', v_delivered, 'collectedToday', v_collected, 'invoicedToday', v_invoiced,
    'topProduct', v_top, 'pendingDdt', v_pending, 'changeRequests', v_changes, 'autoCloseIssues', v_issues);
END $$;
REVOKE ALL ON FUNCTION public.home_day_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_day_summary(uuid) TO authenticated, service_role;