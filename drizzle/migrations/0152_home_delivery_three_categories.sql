-- Home, consegne di oggi in tre categorie. Solo letture: nessuna tabella, nessuna scrittura.

-- Unico punto della regola: la categoria di un DDT del giorno dipende solo dalla riga di stato ricevuta da Trevi Incassi
-- (supplier_delivery_documents con external_id = documento_id). Quando Incassi invierà lo stato anche dei DDT senza ORD,
-- le righe compariranno e i conteggi si sposteranno da soli.
CREATE FUNCTION public._home_delivery_rows(_company_id uuid, _day date)
RETURNS TABLE(number text, customer text, customer_code text, category text, state text, at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT h.numero::text,
         public._home_customer_name(_company_id, h.customer_code),
         h.customer_code::text,
         CASE WHEN sd.found IS NULL THEN 'non_comunicato'
              WHEN sd.consegna_stato = 'consegnato' THEN 'consegnato'
              ELSE 'da_consegnare' END,
         CASE WHEN sd.found IS NULL THEN 'non_comunicato'
              WHEN sd.consegna_stato = 'consegnato' THEN 'consegnato'
              WHEN sd.consegna_stato = 'non_consegnato' THEN 'non_consegnato'
              WHEN sd.in_carico_at IS NOT NULL THEN 'in_carico'
              ELSE 'da_prendere_in_carico' END,
         CASE WHEN sd.consegna_stato IS NOT NULL THEN sd.consegna_at ELSE sd.in_carico_at END
    FROM public.hub_contab_documenti h
    LEFT JOIN LATERAL (
      SELECT true AS found, s.consegna_stato, s.consegna_at, s.in_carico_at
        FROM public.supplier_delivery_documents s
       WHERE s.seller_company_id = _company_id AND s.doc_type = 'ddt' AND s.external_id = h.documento_id
       ORDER BY (s.consegna_stato = 'consegnato') DESC NULLS LAST, s.updated_at DESC
       LIMIT 1) sd ON true
   WHERE h.seller_company_id = _company_id AND h.tipo = 'D' AND h.data = _day AND NOT h.annullato;
$$;
REVOKE ALL ON FUNCTION public._home_delivery_rows(uuid, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.home_day_summary(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE j jsonb; c uuid; b text[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; v_linked int;
  v_del int; v_pen int; v_unr int;
BEGIN
  j := public._home_day_summary_core(_member_id);
  IF j IS NULL THEN RETURN NULL; END IF;
  SELECT m.company_id INTO c FROM public.company_members m
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo';
  b := public.home_visible_blocks(c);

  IF 'deliveries' = ANY(b) THEN
    -- Tre categorie distinte: i DDT senza stato da Incassi non sono «da consegnare».
    SELECT count(*) FILTER (WHERE d.category = 'consegnato'), count(*) FILTER (WHERE d.category = 'da_consegnare'),
           count(*) FILTER (WHERE d.category = 'non_comunicato')
      INTO v_del, v_pen, v_unr
      FROM public._home_delivery_rows(c, v_day) d;
    j := j || jsonb_build_object('deliveriesDelivered', v_del, 'deliveriesPending', v_pen, 'deliveriesUnreported', v_unr,
                                 'deliveriesRemaining', v_pen);
  ELSE
    j := j || '{"deliveriesToday": null, "deliveredToday": null, "deliveriesRemaining": null, "deliveriesDelivered": null, "deliveriesPending": null, "deliveriesUnreported": null}'::jsonb;
  END IF;
  IF NOT 'operations' = ANY(b) THEN j := j || '{"toPrepare": null, "inProgress": null, "readyToday": null}'::jsonb; END IF;
  IF NOT 'economy' = ANY(b) THEN j := j || '{"collectedToday": null, "invoicedToday": null}'::jsonb; END IF;
  IF NOT 'topProduct' = ANY(b) THEN j := j || '{"topProduct": null}'::jsonb; END IF;
  IF 'alerts' = ANY(b) THEN
    -- Urgenti solo i DDT senza ordine di clienti collegati all'app; gli altri sono informativi.
    SELECT count(*) INTO v_linked FROM public.supplier_delivery_documents sd
     WHERE sd.seller_company_id = c AND sd.purchase_order_id IS NULL AND sd.doc_type = 'ddt' AND sd.order_ref IS NULL
       AND sd.buyer_company_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.source_document_id = sd.id)
       AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_document_ignores i WHERE i.document_id = sd.id);
    j := j || jsonb_build_object('pendingDdtLinked', v_linked);
  ELSE
    j := j || '{"pendingDdt": null, "pendingDdtLinked": null, "changeRequests": null, "autoCloseIssues": null}'::jsonb;
  END IF;
  RETURN j || jsonb_build_object('blocks', to_jsonb(b));
END $$;
REVOKE ALL ON FUNCTION public.home_day_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_day_summary(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.home_day_detail(_member_id uuid, _panel text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; need text; v_rows jsonb; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date;
BEGIN
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;
  b := public.home_visible_blocks(c);
  need := CASE WHEN _panel IN ('toPrepare', 'inProgress', 'readyToday') THEN 'operations'
               WHEN _panel IN ('deliveriesToday', 'deliveredToday', 'deliveriesRemaining') THEN 'deliveries'
               WHEN _panel IN ('collectedToday', 'invoicedToday') THEN 'economy'
               WHEN _panel = 'topProducts' THEN 'topProduct'
               WHEN _panel IN ('pendingDdt', 'pendingDdtLinked', 'pendingDdtOther', 'autoCloseIssues', 'changeRequests') THEN 'alerts' END;
  IF need IS NULL OR NOT need = ANY(b) THEN RETURN NULL; END IF;

  IF _panel IN ('deliveriesToday', 'deliveriesRemaining') THEN
    -- Stessa classificazione del riepilogo; «rimaste» = solo i DDT con stato comunicato e non ancora consegnati.
    SELECT jsonb_agg(jsonb_build_object('number', d.number, 'customer', d.customer, 'customerCode', d.customer_code,
                       'category', d.category, 'state', d.state, 'at', d.at) ORDER BY length(d.number), d.number)
      INTO v_rows
      FROM public._home_delivery_rows(c, v_day) d
     WHERE _panel = 'deliveriesToday' OR d.category = 'da_consegnare';
    RETURN jsonb_build_object('panel', _panel, 'canSeeAmounts', public.can_see_amounts(c), 'rows', coalesce(v_rows, '[]'::jsonb));
  ELSIF _panel IN ('pendingDdtLinked', 'pendingDdtOther') THEN
    SELECT jsonb_agg(t.j ORDER BY t.k DESC, t.n DESC) INTO v_rows FROM (
      SELECT jsonb_build_object('number', sd.doc_number, 'date', sd.doc_date, 'customer', public._home_customer_name(c, sd.customer_code),
               'customerCode', sd.customer_code) AS j, sd.doc_date AS k, sd.doc_number AS n
        FROM public.supplier_delivery_documents sd
       WHERE sd.seller_company_id = c AND sd.purchase_order_id IS NULL AND sd.doc_type = 'ddt' AND sd.order_ref IS NULL
         AND (sd.buyer_company_id IS NOT NULL) = (_panel = 'pendingDdtLinked')
         AND NOT EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.source_document_id = sd.id)
         AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_document_ignores i WHERE i.document_id = sd.id)
       ORDER BY sd.doc_date DESC, sd.doc_number DESC LIMIT 200
    ) t;
    RETURN jsonb_build_object('panel', _panel, 'canSeeAmounts', public.can_see_amounts(c), 'rows', coalesce(v_rows, '[]'::jsonb));
  END IF;
  RETURN public._home_day_detail_core(_member_id, _panel);
END $$;
REVOKE ALL ON FUNCTION public.home_day_detail(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_day_detail(uuid, text) TO authenticated, service_role;