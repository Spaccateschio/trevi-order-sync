-- Fatti d'ordine per riga: una riga è «in ordine» quando le sue quote attive hanno una riga d'ordine reale (non annullata) della stessa Lista.
CREATE FUNCTION public._shopping_list_order_facts(_list_id uuid)
RETURNS TABLE(item_id uuid, order_state text, done boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ord AS (
    SELECT poi.source_assignment_id, poi.product_id, poi.product_supplier_link_id, po.supplier_record_id,
           (po.sent_at IS NOT NULL OR po.status <> 'bozza') AS sent
      FROM public.purchase_orders po JOIN public.purchase_order_items poi ON poi.order_id = po.id
     WHERE po.shopping_list_id = _list_id AND po.status <> 'annullato'
  ), asg AS (
    SELECT i.id AS item_id, count(a.id) AS n,
           count(a.id) FILTER (WHERE m.hit) AS hits,
           count(a.id) FILTER (WHERE m.sent) AS sent_hits
      FROM public.shopping_list_items i
      LEFT JOIN public.shopping_list_item_suppliers a ON a.item_id = i.id AND a.deselected_at IS NULL
      LEFT JOIN LATERAL (
        SELECT count(*) > 0 AS hit, coalesce(bool_or(o.sent), false) AS sent
          FROM ord o
         WHERE o.source_assignment_id = a.id
            OR (o.product_id = i.product_id
                AND (o.product_supplier_link_id = a.product_supplier_link_id OR o.supplier_record_id = a.supplier_record_id))
      ) m ON a.id IS NOT NULL
     WHERE i.list_id = _list_id
     GROUP BY i.id
  )
  SELECT i.id,
         CASE WHEN g.n > 0 AND g.hits = g.n THEN 'ordinato'
              WHEN g.hits > 0 THEN 'in_parte'
              WHEN g.n = 0 AND p.hit THEN 'ordinato'
              ELSE 'da_ordinare' END,
         -- «Fatto» per la Home: tutte le quote in ordini inviati e l'eventuale acquisto diretto già eseguito.
         (CASE WHEN g.n > 0 THEN g.sent_hits = g.n
               WHEN i.manual_purchase_quantity IS NOT NULL THEN true
               ELSE p.sent END)
         AND (i.manual_purchase_quantity IS NULL OR i.manual_purchase_done_at IS NOT NULL)
    FROM public.shopping_list_items i
    JOIN asg g ON g.item_id = i.id
    CROSS JOIN LATERAL (
      SELECT count(*) > 0 AS hit, coalesce(bool_or(o.sent), false) AS sent FROM ord o WHERE o.product_id = i.product_id
    ) p
   WHERE i.list_id = _list_id;
$$;
REVOKE ALL ON FUNCTION public._shopping_list_order_facts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._shopping_list_order_facts(uuid) TO service_role;

CREATE FUNCTION public.shopping_list_order_facts(_list_id uuid)
RETURNS TABLE(item_id uuid, order_state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.item_id, f.order_state
    FROM public.shopping_lists sl
    CROSS JOIN LATERAL public._shopping_list_order_facts(sl.id) f
   WHERE sl.id = _list_id AND public.is_company_member(sl.company_id);
$$;
REVOKE ALL ON FUNCTION public.shopping_list_order_facts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shopping_list_order_facts(uuid) TO authenticated, service_role;

-- Lista corrente dell'azienda: una sola regola per Home e pagina. Nessuna scrittura.
CREATE FUNCTION public._shopping_current_list(c uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  v_list uuid; v_delivery date; v_total int; v_with int; v_todo int; v_sent_at timestamptz; v_names jsonb; v_state text; v_open boolean := true;
BEGIN
  SELECT s.id, s.delivery_date INTO v_list, v_delivery FROM public.shopping_lists s
   WHERE s.company_id = c AND s.status = 'aperta' ORDER BY s.created_at DESC LIMIT 1;
  IF v_list IS NULL THEN
    -- Nessuna lista aperta: l'ultimo ordine inviato resta visibile finché la consegna non è passata (o fino al giorno dopo l'invio).
    v_open := false;
    SELECT s.id, s.delivery_date INTO v_list, v_delivery FROM public.shopping_lists s
     WHERE s.company_id = c AND s.status IN ('chiusa', 'confermata')
       AND EXISTS (SELECT 1 FROM public.purchase_orders po
                    WHERE po.shopping_list_id = s.id AND po.status <> 'annullato' AND po.sent_at IS NOT NULL
                      AND (coalesce(po.delivery_date, s.delivery_date) >= v_today
                           OR (po.sent_at AT TIME ZONE 'Europe/Rome')::date >= v_today - 1))
     ORDER BY s.created_at DESC LIMIT 1;
    IF v_list IS NULL THEN RETURN jsonb_build_object('state', 'nessuna', 'today', v_today); END IF;
  END IF;

  SELECT count(*), count(*) FILTER (WHERE i.decided_quantity > 0),
         count(*) FILTER (WHERE i.decided_quantity > 0 AND NOT f.done)
    INTO v_total, v_with, v_todo
    FROM public.shopping_list_items i JOIN public._shopping_list_order_facts(v_list) f ON f.item_id = i.id
   WHERE i.list_id = v_list AND i.excluded_at IS NULL;

  SELECT max(po.sent_at), coalesce(jsonb_agg(DISTINCT sr.legal_name), '[]'::jsonb) INTO v_sent_at, v_names
    FROM public.purchase_orders po JOIN public.supplier_records sr ON sr.id = po.supplier_record_id
   WHERE po.shopping_list_id = v_list AND po.status <> 'annullato' AND po.sent_at IS NOT NULL;

  v_state := CASE
    WHEN NOT v_open THEN 'ordine_inviato'
    WHEN v_with > 0 AND v_todo = 0 AND v_sent_at IS NOT NULL THEN 'ordine_inviato'
    WHEN v_delivery IS NOT NULL AND v_delivery < v_today AND (v_todo > 0 OR v_sent_at IS NULL) THEN 'da_chiudere'
    WHEN v_with = 0 THEN 'vuota'
    ELSE 'corrente' END;

  RETURN jsonb_build_object('state', v_state, 'listId', v_list, 'deliveryDate', v_delivery, 'today', v_today,
    'total', v_total, 'withQuantity', v_with, 'toOrder', v_todo, 'suppliers', v_names, 'sentAt', v_sent_at,
    -- Compatibilità con la lettura precedente della Home.
    'items', v_todo);
END $$;
REVOKE ALL ON FUNCTION public._shopping_current_list(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._shopping_current_list(uuid) TO service_role;

CREATE FUNCTION public.shopping_current_list(_company_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.is_company_member(_company_id) THEN public._shopping_current_list(_company_id) END;
$$;
REVOKE ALL ON FUNCTION public.shopping_current_list(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shopping_current_list(uuid) TO authenticated, service_role;

-- Home: il blocco Lista della Spesa usa la stessa regola della pagina.
CREATE OR REPLACE FUNCTION public.home_secondary(_member_id uuid, _period text DEFAULT 'oggi')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; v_amt boolean; f date; t date; v_inv numeric; v_col numeric; v_top jsonb; v_shop jsonb; v_hop jsonb;
  v_layout jsonb; v_sells boolean; v_buys boolean;
BEGIN
  SELECT m.company_id, co.can_sell, co.can_buy INTO c, v_sells, v_buys
    FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo';
  IF c IS NULL THEN RETURN NULL; END IF;
  SELECT r.d_from, r.d_to INTO f, t FROM public._home_period_range(_period) r;
  IF f IS NULL THEN RETURN NULL; END IF;
  b := public.home_visible_blocks(c);
  v_amt := public.can_see_amounts(c);

  IF 'economy' = ANY(b) THEN
    SELECT coalesce(sum(h.totale), 0) INTO v_inv FROM public.hub_contab_documenti h
     WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data BETWEEN f AND t AND NOT h.annullato;
    SELECT coalesce(sum(p.importo), 0) INTO v_col FROM public.hub_contab_pagamenti p
     WHERE p.seller_company_id = c AND (p.data AT TIME ZONE 'Europe/Rome')::date BETWEEN f AND t;
  END IF;

  IF 'topProduct' = ANY(b) THEN
    SELECT jsonb_build_object('name', x.name, 'qty', x.qty, 'um', x.um, 'value', CASE WHEN v_amt THEN x.val END) INTO v_top
      FROM public._home_top_products(c, f, t, 1) x WHERE x.um_rank = 1 AND x.pos = 1;
  END IF;

  IF 'shopping' = ANY(b) THEN
    v_shop := public._shopping_current_list(c);
  END IF;

  IF 'hoppers' = ANY(b) THEN
    -- Stesse soglie della pagina Tramogge: occupata = segnale negli ultimi 2 minuti, collegata = lettura negli ultimi 45 secondi.
    SELECT jsonb_build_object('total', count(*), 'occupied', count(*) FILTER (WHERE x.occ), 'free', count(*) FILTER (WHERE NOT x.occ),
             'online', count(*) FILTER (WHERE x.onl), 'offline', count(*) FILTER (WHERE NOT x.onl)) INTO v_hop
      FROM (SELECT EXISTS (SELECT 1 FROM public.hopper_station_sessions ss
                            WHERE ss.station_id = s.id AND ss.last_seen_at > now() - interval '2 minutes') AS occ,
                   coalesce((SELECT k.last_used_at > now() - interval '45 seconds' FROM public.hopper_read_keys k
                              WHERE k.station_id = s.id ORDER BY (k.status = 'attivo') DESC, k.created_at DESC LIMIT 1), false) AS onl
              FROM public.hopper_stations s WHERE s.company_id = c AND s.is_active) x;
  END IF;

  SELECT public._home_clean_layout(c, p.layout) INTO v_layout FROM public.user_home_preferences p
   WHERE p.user_id = auth.uid() AND p.company_id = c;

  RETURN jsonb_build_object('blocks', to_jsonb(b), 'canSeeAmounts', v_amt, 'sells', v_sells, 'buys', v_buys,
    'period', _period, 'from', f, 'to', t, 'invoiced', v_inv, 'collected', v_col,
    'topProduct', v_top, 'shopping', v_shop, 'hoppers', v_hop, 'layout', v_layout);
END $$;
REVOKE ALL ON FUNCTION public.home_secondary(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_secondary(uuid, text) TO authenticated, service_role;