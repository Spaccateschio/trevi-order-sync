-- Home: riquadri cliccabili. Solo letture: nessuna tabella, nessuna scrittura.

-- Unica regola su chi vede gli importi: amministratore o operatore dell'azienda (anche con altri ruoli); solo trasportatore no.
CREATE FUNCTION public.can_see_amounts(_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members m
      JOIN public.company_member_roles r ON r.member_id = m.id
     WHERE m.company_id = _company_id AND m.user_id = auth.uid() AND m.status = 'attivo'
       AND r.role IN ('amministratore', 'operatore'));
$$;
REVOKE ALL ON FUNCTION public.can_see_amounts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_see_amounts(uuid) TO authenticated, service_role;

-- Nome del cliente dal codice Danea del documento: uso interno delle letture della home.
CREATE FUNCTION public._home_customer_name(_company_id uuid, _code text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cr.legal_name FROM public.customer_records cr
   WHERE cr.seller_company_id = _company_id AND _code IS NOT NULL AND cr.internal_reference = _code
   ORDER BY (cr.status = 'attivo') DESC, cr.updated_at DESC LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public._home_customer_name(uuid, text) FROM PUBLIC, anon, authenticated;

-- Riepilogo: identico a prima, ma incassato e fatturato escono NULL per chi non può vedere gli importi.
CREATE OR REPLACE FUNCTION public.home_day_summary(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; ids uuid[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; v_amt boolean;
  v_todo int := 0; v_doing int := 0; v_ready int := 0; v_ddt int := 0; v_invoiced numeric := 0; v_collected numeric := 0;
  v_delivered int := 0; v_top text; v_pending int := 0; v_changes int := 0; v_issues int := 0;
BEGIN
  -- L'azienda nasce dall'appartenenza attiva dell'utente autenticato, mai da un id azienda del browser.
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;
  v_amt := public.can_see_amounts(c);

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
    'deliveriesToday', v_ddt, 'deliveredToday', v_delivered,
    'collectedToday', CASE WHEN v_amt THEN v_collected END, 'invoicedToday', CASE WHEN v_amt THEN v_invoiced END,
    'canSeeAmounts', v_amt,
    'topProduct', v_top, 'pendingDdt', v_pending, 'changeRequests', v_changes, 'autoCloseIssues', v_issues);
END $$;

-- Dettaglio di un riquadro: stessi insiemi del riepilogo, una riga per elemento. Gli importi escono solo con can_see_amounts.
CREATE FUNCTION public.home_day_detail(_member_id uuid, _panel text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; ids uuid[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; v_amt boolean; v_rows jsonb;
BEGIN
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;
  v_amt := public.can_see_amounts(c);

  IF _panel IN ('toPrepare', 'inProgress') THEN
    SELECT coalesce(array_agg(o.id), '{}') INTO ids
      FROM public.purchase_orders o
      JOIN public.supplier_customer_relations r ON r.id = o.relation_id
     WHERE r.seller_company_id = c AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled
       AND o.sent_at IS NOT NULL AND o.status IN ('inviato', 'parzialmente_consegnato');
    SELECT jsonb_agg(t.j ORDER BY t.k1 NULLS LAST, t.k2 NULLS LAST, t.k3) INTO v_rows FROM (
      SELECT jsonb_build_object('orderId', o.id, 'number', o.number, 'customer', coalesce(cr.legal_name, co.legal_name),
               'sentAt', o.sent_at, 'deliveryDate', o.delivery_date, 'deliveryFrom', o.delivery_time_from, 'deliveryTo', o.delivery_time_to) AS j,
             o.delivery_date AS k1, o.delivery_time_from AS k2, o.sent_at AS k3
        FROM public._order_preparation_stage(c, ids) x
        JOIN public.purchase_orders o ON o.id = x.order_id
        JOIN public.supplier_customer_relations r ON r.id = o.relation_id
        LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id
        LEFT JOIN public.companies co ON co.id = o.company_id
       WHERE x.stage = CASE _panel WHEN 'toPrepare' THEN 'da_preparare' ELSE 'in_lavorazione' END
    ) t;

  ELSIF _panel = 'readyToday' THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('orderId', o.id, 'number', o.number, 'customer', coalesce(cr.legal_name, co.legal_name),
               'readyAt', coalesce(op.ready_at, d.at)) AS j, coalesce(op.ready_at, d.at) AS k
        FROM public.purchase_orders o
        JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = c
        LEFT JOIN public.order_preparations op ON op.order_id = o.id
        LEFT JOIN LATERAL (SELECT min(sd.received_at) AS at FROM public.supplier_delivery_documents sd
                            WHERE sd.purchase_order_id = o.id AND sd.link_status = 'collegato' AND sd.seller_company_id = c) d ON true
        LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id
        LEFT JOIN public.companies co ON co.id = o.company_id
       WHERE o.sent_at IS NOT NULL AND o.status <> 'annullato' AND o.origin IS DISTINCT FROM 'telefonico_ddt'
         AND (coalesce(op.ready_at, d.at) AT TIME ZONE 'Europe/Rome')::date = v_day
    ) t;

  ELSIF _panel = 'deliveriesToday' THEN
    -- Stato solo quando Trevi Incassi lo ha comunicato: altrimenti «non disponibile», mai uno stato dedotto.
    SELECT jsonb_agg(t.j ORDER BY length(t.n), t.n) INTO v_rows FROM (
      SELECT jsonb_build_object('number', h.numero, 'customer', public._home_customer_name(c, h.customer_code), 'customerCode', h.customer_code,
               'state', CASE WHEN sd.consegna_stato = 'consegnato' THEN 'consegnato' WHEN sd.in_carico_at IS NOT NULL THEN 'in_carico' ELSE 'non_disponibile' END,
               'at', CASE WHEN sd.consegna_stato = 'consegnato' THEN sd.consegna_at ELSE sd.in_carico_at END) AS j, h.numero AS n
        FROM public.hub_contab_documenti h
        LEFT JOIN LATERAL (SELECT s.consegna_stato, s.consegna_at, s.in_carico_at FROM public.supplier_delivery_documents s
                            WHERE s.seller_company_id = c AND s.doc_type = 'ddt' AND s.external_id = h.documento_id LIMIT 1) sd ON true
       WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data = v_day AND NOT h.annullato
    ) t;

  ELSIF _panel = 'deliveredToday' THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('number', sd.doc_number, 'customer', public._home_customer_name(c, sd.customer_code), 'customerCode', sd.customer_code,
               'at', sd.consegna_at) AS j, sd.consegna_at AS k
        FROM public.supplier_delivery_documents sd
       WHERE sd.seller_company_id = c AND sd.doc_type = 'ddt' AND sd.consegna_stato = 'consegnato'
         AND (sd.consegna_at AT TIME ZONE 'Europe/Rome')::date = v_day
    ) t;

  ELSIF _panel = 'collectedToday' THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('amount', CASE WHEN v_amt THEN p.importo END, 'customer', public._home_customer_name(c, p.customer_code),
               'customerCode', p.customer_code, 'method', p.metodo, 'at', p.data,
               'docNumber', p.documento->>'numero', 'docType', p.documento->>'tipo') AS j, p.data AS k
        FROM public.hub_contab_pagamenti p
       WHERE p.seller_company_id = c AND (p.data AT TIME ZONE 'Europe/Rome')::date = v_day
    ) t;

  ELSIF _panel = 'invoicedToday' THEN
    SELECT jsonb_agg(t.j ORDER BY length(t.n), t.n) INTO v_rows FROM (
      SELECT jsonb_build_object('number', h.numero, 'customer', public._home_customer_name(c, h.customer_code), 'customerCode', h.customer_code,
               'total', CASE WHEN v_amt THEN h.totale END) AS j, h.numero AS n
        FROM public.hub_contab_documenti h
       WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data = v_day AND NOT h.annullato
    ) t;

  ELSIF _panel = 'topProducts' THEN
    -- Primi 5 per valore; quantità sommate solo dentro la stessa unità di misura.
    WITH l AS (
      SELECT lower(btrim(e.x->>'code')) AS code, nullif(btrim(e.x->>'description'), '') AS descr,
             coalesce(nullif(btrim(e.x->>'um_normalized'), ''), nullif(btrim(e.x->>'um'), ''), '') AS um,
             CASE WHEN jsonb_typeof(e.x->'qty') = 'number' THEN (e.x->>'qty')::numeric ELSE 0 END AS qty,
             CASE WHEN jsonb_typeof(e.x->'total') = 'number' THEN (e.x->>'total')::numeric
                  WHEN jsonb_typeof(e.x->'qty') = 'number' AND jsonb_typeof(e.x->'price') = 'number' THEN (e.x->>'qty')::numeric * (e.x->>'price')::numeric
                  ELSE 0 END AS val
        FROM public.supplier_delivery_documents sd, jsonb_array_elements(coalesce(sd.lines, '[]'::jsonb)) e(x)
       WHERE sd.seller_company_id = c AND sd.doc_type = 'ddt' AND sd.doc_date = v_day
         AND btrim(coalesce(e.x->>'code', '')) <> ''
    ), p AS (
      SELECT l.code, max(l.descr) AS descr, sum(l.val) AS val FROM l GROUP BY l.code
      HAVING sum(l.val) > 0 AND max(l.descr) IS NOT NULL ORDER BY sum(l.val) DESC, max(l.descr) LIMIT 5
    ), q AS (
      SELECT l.code, l.um, sum(l.qty) AS qty FROM l GROUP BY l.code, l.um HAVING sum(l.qty) <> 0
    )
    SELECT jsonb_agg(jsonb_build_object('code', p.code, 'name', p.descr, 'value', CASE WHEN v_amt THEN p.val END,
             'quantities', coalesce((SELECT jsonb_agg(jsonb_build_object('qty', q.qty, 'um', q.um) ORDER BY q.qty DESC, q.um) FROM q WHERE q.code = p.code), '[]'::jsonb))
           ORDER BY p.val DESC, p.descr) INTO v_rows FROM p;

  ELSIF _panel = 'pendingDdt' THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC, t.n DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('number', sd.doc_number, 'date', sd.doc_date, 'customer', public._home_customer_name(c, sd.customer_code),
               'customerCode', sd.customer_code) AS j, sd.doc_date AS k, sd.doc_number AS n
        FROM public.supplier_delivery_documents sd
       WHERE sd.seller_company_id = c AND sd.purchase_order_id IS NULL AND sd.doc_type = 'ddt' AND sd.order_ref IS NULL
         AND NOT EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.source_document_id = sd.id)
         AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_document_ignores i WHERE i.document_id = sd.id)
       ORDER BY sd.doc_date DESC, sd.doc_number DESC LIMIT 200
    ) t;

  ELSIF _panel = 'autoCloseIssues' THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('orderId', o.id, 'number', o.number, 'customer', coalesce(cr.legal_name, co.legal_name),
               'reason', a.reason, 'at', a.first_detected_at) AS j, a.first_detected_at AS k
        FROM public.purchase_order_auto_close_issues a
        JOIN public.purchase_orders o ON o.id = a.order_id
        LEFT JOIN public.supplier_customer_relations r ON r.id = o.relation_id
        LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id
        LEFT JOIN public.companies co ON co.id = o.company_id
       WHERE a.seller_company_id = c AND a.resolved_at IS NULL
       ORDER BY a.first_detected_at DESC LIMIT 200
    ) t;

  ELSIF _panel = 'changeRequests' THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('orderId', o.id, 'number', o.number, 'customer', coalesce(cr.legal_name, co.legal_name),
               'note', q.note, 'at', q.requested_at) AS j, q.requested_at AS k
        FROM public.purchase_order_change_requests q
        JOIN public.purchase_orders o ON o.id = q.order_id
        LEFT JOIN public.supplier_customer_relations r ON r.id = o.relation_id
        LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id
        LEFT JOIN public.companies co ON co.id = o.company_id
       WHERE q.seller_company_id = c AND q.status = 'in_attesa'
       ORDER BY q.requested_at DESC LIMIT 200
    ) t;

  ELSE
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object('panel', _panel, 'canSeeAmounts', v_amt, 'rows', coalesce(v_rows, '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.home_day_detail(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_day_detail(uuid, text) TO authenticated, service_role;