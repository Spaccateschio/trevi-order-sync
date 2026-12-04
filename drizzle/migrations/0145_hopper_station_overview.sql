-- Tramogge: situazione di attesa per la scheda (sola lettura). Non tocca hopper_station_order né le postazioni.
CREATE FUNCTION public.hopper_station_overview(_key_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; ids uuid[]; v_todo int := 0; v_doing int := 0; v_today int := 0; v_last jsonb;
  v_now timestamptz := now(); v_day date := (now() AT TIME ZONE 'Europe/Rome')::date;
BEGIN
  SELECT k.company_id INTO c FROM public.hopper_read_keys k WHERE k.id = _key_id AND k.status = 'attivo';
  IF c IS NULL THEN RETURN NULL; END IF;

  -- Stesso perimetro dell'elenco Preparazione e stessa regola dei passaggi (_order_preparation_stage).
  SELECT coalesce(array_agg(o.id), '{}') INTO ids
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id
   WHERE r.seller_company_id = c AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled
     AND o.sent_at IS NOT NULL AND o.status IN ('inviato', 'parzialmente_consegnato');
  SELECT count(*) FILTER (WHERE x.stage = 'da_preparare'), count(*) FILTER (WHERE x.stage = 'in_lavorazione')
    INTO v_todo, v_doing
    FROM public._order_preparation_stage(c, ids) x;

  -- Preparati oggi: «Pronto» segnato oggi oppure, senza «Pronto», primo DDT collegato arrivato oggi. Ordini telefonici esclusi.
  SELECT count(*) INTO v_today
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = c
    LEFT JOIN public.order_preparations op ON op.order_id = o.id
    LEFT JOIN LATERAL (SELECT min(sd.received_at) AS at FROM public.supplier_delivery_documents sd
                        WHERE sd.purchase_order_id = o.id AND sd.link_status = 'collegato' AND sd.seller_company_id = c) d ON true
   WHERE o.sent_at IS NOT NULL AND o.status <> 'annullato' AND o.origin IS DISTINCT FROM 'telefonico_ddt'
     AND (coalesce(op.ready_at, d.at) AT TIME ZONE 'Europe/Rome')::date = v_day;

  -- Ultimo ordine ricevuto dal cliente (non annullato, non telefonico).
  SELECT jsonb_build_object('id', o.id, 'number', o.number, 'legalName', coalesce(b.legal_name, 'Cliente'), 'displayName', cs.display_name,
           'receivedAt', to_char(o.sent_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
           'receivedLocal', to_char(o.sent_at AT TIME ZONE 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS'))
    INTO v_last
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = c
    LEFT JOIN public.companies b ON b.id = o.company_id
    LEFT JOIN public.company_settings cs ON cs.company_id = o.company_id
   WHERE r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled
     AND o.sent_at IS NOT NULL AND o.status <> 'annullato' AND o.origin IS DISTINCT FROM 'telefonico_ddt'
   ORDER BY o.sent_at DESC, o.id DESC LIMIT 1;

  RETURN jsonb_build_object('toPrepare', v_todo, 'inProgress', v_doing, 'preparedToday', v_today, 'lastOrder', v_last,
    'serverNow', to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'serverLocal', to_char(v_now AT TIME ZONE 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS'));
END $$;
REVOKE ALL ON FUNCTION public.hopper_station_overview(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_station_overview(uuid) TO service_role;