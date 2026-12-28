
-- Esporta file Danea e riscarico: una sola regola delle righe per file e scarico automatico.
-- Solo aggiunte: nessuna colonna tolta, numero Danea mai rigenerato, giacenza e stato dell'ordine mai toccati.

-- 1) Stato dello scarico per ordine («Scaricato in Danea» / «Da riscaricare»)
CREATE TABLE public.danea_order_download_state (
  order_id uuid PRIMARY KEY REFERENCES public.purchase_orders(id),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  last_at timestamptz NOT NULL,
  kind text NOT NULL CHECK (kind IN ('file','automatico')),
  actor_user_id uuid,
  content_signature text,
  incomplete boolean NOT NULL DEFAULT false,
  legacy boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX danea_order_download_state_company_idx ON public.danea_order_download_state(company_id);
GRANT SELECT ON public.danea_order_download_state TO authenticated;
GRANT ALL ON public.danea_order_download_state TO service_role;
ALTER TABLE public.danea_order_download_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY danea_order_download_state_read ON public.danea_order_download_state FOR SELECT TO authenticated
  USING (public.preparation_actor_allowed(company_id) OR public.is_company_admin(company_id));
COMMENT ON COLUMN public.danea_order_download_state.legacy IS 'Scaricato con la regola precedente (quantità ordinate): il riscarico senza modifiche resta identico a prima.';

-- 2) Storico delle esportazioni a mano
CREATE TABLE public.danea_manual_order_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  actor_user_id uuid NOT NULL,
  order_ids uuid[] NOT NULL DEFAULT '{}',
  order_count integer NOT NULL DEFAULT 0,
  incomplete_order_ids uuid[] NOT NULL DEFAULT '{}',
  redownload_order_ids uuid[] NOT NULL DEFAULT '{}',
  excluded jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_list_updated_at timestamptz,
  payload_bytes integer,
  payload_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX danea_manual_order_exports_company_idx ON public.danea_manual_order_exports(company_id, created_at DESC);
GRANT SELECT ON public.danea_manual_order_exports TO authenticated;
GRANT ALL ON public.danea_manual_order_exports TO service_role;
ALTER TABLE public.danea_manual_order_exports ENABLE ROW LEVEL SECURITY;
CREATE POLICY danea_manual_order_exports_read ON public.danea_manual_order_exports FOR SELECT TO authenticated
  USING (public.preparation_actor_allowed(company_id) OR public.is_company_admin(company_id));

-- 3) Prezzi fotografati per le righe uscite (riga ordinata oppure riga «Aggiunto»)
CREATE TABLE public.danea_order_export_prepared_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  order_id uuid NOT NULL REFERENCES public.purchase_orders(id),
  item_id uuid REFERENCES public.purchase_order_items(id),
  added_line_id uuid REFERENCES public.order_preparation_added_lines(id),
  manual_export_id uuid REFERENCES public.danea_manual_order_exports(id),
  export_id uuid REFERENCES public.danea_order_exports(id),
  quantity numeric,
  line_unit_code text,
  seller_product_id uuid,
  price numeric,
  price_unit_id uuid,
  price_unit_code text,
  list_number smallint,
  list_price numeric,
  price_list_updated_at timestamptz,
  customer_price numeric,
  customer_price_unit_code text,
  reason text CHECK (reason IS NULL OR reason IN ('rapporto_non_attivo','listino_non_assegnato','prezzo_mancante','um_diversa','articolo_mancante')),
  reused boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(item_id, added_line_id) = 1),
  CHECK (num_nonnulls(manual_export_id, export_id) = 1)
);
CREATE INDEX danea_export_prepared_lines_order_idx ON public.danea_order_export_prepared_lines(order_id, created_at);
CREATE INDEX danea_export_prepared_lines_item_idx ON public.danea_order_export_prepared_lines(item_id) WHERE item_id IS NOT NULL;
CREATE INDEX danea_export_prepared_lines_added_idx ON public.danea_order_export_prepared_lines(added_line_id) WHERE added_line_id IS NOT NULL;
CREATE INDEX danea_export_prepared_lines_manual_idx ON public.danea_order_export_prepared_lines(manual_export_id) WHERE manual_export_id IS NOT NULL;
CREATE INDEX danea_export_prepared_lines_export_idx ON public.danea_order_export_prepared_lines(export_id) WHERE export_id IS NOT NULL;
CREATE INDEX danea_export_prepared_lines_company_idx ON public.danea_order_export_prepared_lines(company_id);
GRANT SELECT ON public.danea_order_export_prepared_lines TO authenticated;
GRANT ALL ON public.danea_order_export_prepared_lines TO service_role;
ALTER TABLE public.danea_order_export_prepared_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY danea_order_export_prepared_lines_read ON public.danea_order_export_prepared_lines FOR SELECT TO authenticated
  USING (public.is_company_admin(company_id));
CREATE TRIGGER danea_order_export_prepared_lines_immutable BEFORE UPDATE OR DELETE ON public.danea_order_export_prepared_lines
  FOR EACH ROW EXECUTE FUNCTION public._danea_export_lines_immutable();

-- 4) Regola unica delle righe: lavorata = quantità preparata (a peso: netto), non toccata = ordinata,
--    «Aggiunto» incluse, «Non disponibile» e tolte escluse. _legacy = righe come prima (solo ordinate).
CREATE FUNCTION public._danea_order_lines(_order_id uuid, _seller uuid, _legacy boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(x.j ORDER BY x.ord, x.created_at, x.id), '[]'::jsonb) FROM (
    SELECT 0 AS ord, i.created_at, i.id, jsonb_build_object(
      'item_id', i.id, 'added', false, 'seller_product_id', sp.id,
      'seller_code', NULLIF(trim(sp.code), ''),
      'description', COALESCE(sp.description, i.product_name),
      'quantity', CASE WHEN w.touched THEN w.qty ELSE COALESCE(i.purchase_quantity, i.ordered_quantity) END,
      'unit', CASE WHEN w.touched THEN w.unit ELSE COALESCE(i.purchase_unit_code, i.unit_code) END,
      'ordered_quantity', CASE WHEN w.touched THEN COALESCE(i.purchase_quantity, i.ordered_quantity) END,
      'ordered_unit', CASE WHEN w.touched THEN COALESCE(i.purchase_unit_code, i.unit_code) END,
      'price', i.unit_cost, 'price_unit', i.price_unit_code,
      'vat_code', sp.vat_code, 'vat_perc', sp.vat_perc, 'notes', i.notes) AS j
    FROM public.purchase_order_items i
    LEFT JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
    LEFT JOIN public.products sp ON sp.id = l.b2b_item_id AND sp.company_id = _seller
    LEFT JOIN public.order_preparation_lines pl ON pl.item_id = i.id AND NOT COALESCE(_legacy, false)
    CROSS JOIN LATERAL (
      SELECT pl.prepared_quantity IS NOT NULL AS touched,
             public.preparation_field_mode(COALESCE(NULLIF(btrim(i.purchase_unit_code), ''), pl.unit_code), i.price_unit_code) = 'count-weight'
               AND pl.effective_weight_kg IS NOT NULL AS by_weight) m
    CROSS JOIN LATERAL (
      SELECT m.touched,
             CASE WHEN m.by_weight THEN pl.effective_weight_kg ELSE pl.prepared_quantity END AS qty,
             CASE WHEN m.by_weight THEN CASE WHEN public.preparation_normalize_unit(i.price_unit_code) = 'kg' THEN btrim(i.price_unit_code) ELSE 'kg' END
                  ELSE COALESCE(NULLIF(btrim(pl.unit_code), ''), i.purchase_unit_code, i.unit_code) END AS unit) w
    WHERE i.order_id = _order_id AND COALESCE(pl.state, 'pending') <> 'missing'
    UNION ALL
    SELECT 1, al.created_at, al.id, jsonb_build_object(
      'item_id', al.id, 'added', true, 'seller_product_id', sp.id,
      'seller_code', NULLIF(trim(sp.code), ''),
      'description', COALESCE(sp.description, al.product_name),
      'quantity', CASE WHEN al.prepared_quantity IS NULL THEN al.requested_quantity WHEN m.by_weight THEN al.effective_weight_kg ELSE al.prepared_quantity END,
      'unit', CASE WHEN al.prepared_quantity IS NULL THEN al.unit_code
                   WHEN m.by_weight THEN CASE WHEN public.preparation_normalize_unit(al.price_unit_code) = 'kg' THEN btrim(al.price_unit_code) ELSE 'kg' END
                   ELSE COALESCE(NULLIF(btrim(al.prepared_unit_code), ''), al.unit_code) END,
      'ordered_quantity', NULL, 'ordered_unit', NULL, 'price', NULL, 'price_unit', al.price_unit_code,
      'vat_code', sp.vat_code, 'vat_perc', sp.vat_perc, 'notes', NULL)
    FROM public.order_preparation_added_lines al
    LEFT JOIN public.products sp ON sp.id = al.product_id AND sp.company_id = _seller
    CROSS JOIN LATERAL (
      SELECT public.preparation_field_mode(al.unit_code, al.price_unit_code) = 'count-weight' AND al.effective_weight_kg IS NOT NULL AS by_weight) m
    WHERE al.order_id = _order_id AND al.removed_at IS NULL AND al.state <> 'missing' AND NOT COALESCE(_legacy, false)
  ) x;
$$;
REVOKE ALL ON FUNCTION public._danea_order_lines(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_order_lines(uuid, uuid, boolean) TO service_role;

-- Impronta di ciò che esce nel file (senza prezzi): cambia solo se cambia il contenuto.
CREATE FUNCTION public._danea_order_content_signature(_order_id uuid, _seller uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT md5(jsonb_build_object(
    'date', po.delivery_date, 'from', po.delivery_time_from, 'to', po.delivery_time_to,
    'address', po.delivery_address_text, 'destination', po.destination_address_id, 'notes', po.notes,
    'lines', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('k', l.j->>'item_id', 'q', trim_scale((l.j->>'quantity')::numeric)::text,
               'u', lower(btrim(COALESCE(l.j->>'unit', ''))), 'c', l.j->>'seller_code', 'n', l.j->>'notes') ORDER BY l.j->>'item_id')
        FROM jsonb_array_elements(public._danea_order_lines(po.id, _seller, false)) l(j)), '[]'::jsonb))::text)
  FROM public.purchase_orders po WHERE po.id = _order_id;
$$;
REVOKE ALL ON FUNCTION public._danea_order_content_signature(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_order_content_signature(uuid, uuid) TO service_role;

CREATE FUNCTION public._danea_needs_redownload(_order_id uuid, _seller uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((
    SELECT st.content_signature IS DISTINCT FROM public._danea_order_content_signature(po.id, _seller)
      FROM public.purchase_orders po
      JOIN public.danea_order_download_state st ON st.order_id = po.id
     WHERE po.id = _order_id AND po.danea_exported_at IS NOT NULL), false);
$$;
REVOKE ALL ON FUNCTION public._danea_needs_redownload(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_needs_redownload(uuid, uuid) TO service_role;

-- «Da completare»: preparazione iniziata e ordine non ancora pronto.
CREATE FUNCTION public._danea_order_incomplete(_order_id uuid, _seller uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT st.stage <> 'pronto' FROM public._order_preparation_stage(_seller, ARRAY[_order_id]) st), false)
     AND (EXISTS (SELECT 1 FROM public.order_preparation_lines pl WHERE pl.order_id = _order_id AND (pl.state <> 'pending' OR pl.prepared_quantity IS NOT NULL))
       OR EXISTS (SELECT 1 FROM public.order_preparation_added_lines al WHERE al.order_id = _order_id AND al.removed_at IS NULL));
$$;
REVOKE ALL ON FUNCTION public._danea_order_incomplete(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_order_incomplete(uuid, uuid) TO service_role;

-- 5) Un ordine nel formato comune dello scarico. _archive_id NULL = file a mano (nessuna postazione).
--    _fresh = sempre come primo scarico (esportazione a mano).
CREATE FUNCTION public._danea_order_candidate(_order_id uuid, _seller uuid, _station_id uuid, _archive_id uuid, _fresh boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'order_id', po.id,
    'number', po.number,
    'danea_number', CASE WHEN po.danea_number_seller_id = _seller THEN po.danea_number END,
    'already_exported', f.same,
    'legacy_format', f.legacy,
    'downloaded_at', po.danea_exported_at,
    'download_kind', st.kind,
    'needs_redownload', f.needs,
    'incomplete', public._danea_order_incomplete(po.id, _seller),
    'archive_id', cr.archive_id,
    'sent_at', po.sent_at,
    'order_date', (po.sent_at AT TIME ZONE 'Europe/Rome')::date,
    'delivery_date', po.delivery_date,
    'delivery_time_from', po.delivery_time_from,
    'delivery_time_to', po.delivery_time_to,
    'delivery_address_text', po.delivery_address_text,
    'delivery', CASE WHEN f.same AND f.legacy THEN (
        SELECT e.deliveries -> po.id::text
          FROM public.danea_order_exports e
         WHERE e.station_id = _station_id AND e.company_id = _seller
           AND e.outcome = 'scaricato' AND po.id = ANY(e.order_ids)
         ORDER BY e.created_at DESC LIMIT 1)
      ELSE public._danea_order_delivery(_seller, cr.id, po.destination_address_id) END,
    'notes', po.notes,
    'buyer_name', bc.legal_name,
    'customer', CASE WHEN cr.id IS NULL THEN NULL ELSE jsonb_build_object(
      'code', NULLIF(trim(cr.internal_reference), ''),
      'name', cr.legal_name, 'address', cr.address_line, 'postcode', cr.postal_code,
      'city', cr.city, 'province', cr.province, 'country', cr.country,
      'fiscal_code', cr.tax_code, 'vat_code', cr.vat_number, 'email', cr.email,
      'phone', cr.phone, 'sdi_code', cr.sdi_code, 'pec', cr.pec,
      'archive_ok', _archive_id IS NULL OR cr.archive_id IS NOT DISTINCT FROM _archive_id) END,
    'lines', public._danea_order_lines(po.id, _seller, f.same AND f.legacy))
  FROM public.purchase_orders po
  JOIN public.supplier_customer_relations r ON r.id = po.relation_id AND r.seller_company_id = _seller
  LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id AND cr.seller_company_id = _seller
  LEFT JOIN public.companies bc ON bc.id = po.company_id
  LEFT JOIN public.danea_order_download_state st ON st.order_id = po.id
  CROSS JOIN LATERAL (SELECT public._danea_needs_redownload(po.id, _seller) AS needs) n
  CROSS JOIN LATERAL (
    SELECT n.needs,
           po.danea_exported_at IS NOT NULL AND NOT n.needs AND NOT COALESCE(_fresh, false) AS same,
           COALESCE(st.legacy, true) AS legacy) f
  WHERE po.id = _order_id;
$$;
REVOKE ALL ON FUNCTION public._danea_order_candidate(uuid, uuid, uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_order_candidate(uuid, uuid, uuid, uuid, boolean) TO service_role;

-- 6) Scarico automatico: stessi filtri, in più gli ordini «Da riscaricare»; righe dalla regola unica.
CREATE OR REPLACE FUNCTION public.danea_orders_export_candidates(_station_id uuid, _include_exported boolean)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s public.danea_stations; v jsonb;
BEGIN
  s := public._danea_order_station(_station_id);
  SELECT COALESCE(jsonb_agg(q.x ORDER BY q.x->>'sent_at'), '[]'::jsonb) INTO v FROM (
    SELECT public._danea_order_candidate(po.id, s.company_id, s.id, s.archive_id, false) AS x
    FROM public.purchase_orders po
    JOIN public.supplier_customer_relations r ON r.id = po.relation_id
    WHERE r.seller_company_id = s.company_id
      AND po.relation_id IS NOT NULL
      AND po.status NOT IN ('bozza','annullato')
      AND po.sent_at IS NOT NULL AND po.origin <> 'telefonico_ddt'
      AND (po.danea_exported_at IS NULL
           OR public._danea_needs_redownload(po.id, s.company_id)
           OR (COALESCE(_include_exported, false) AND po.danea_exported_station_id = s.id))
  ) q;
  RETURN v;
END $function$;

-- 7) Prezzi: ogni riga riusa il prezzo fotografato al primo scarico (stessa U.M.); le righe nuove prendono il listino del momento.
CREATE FUNCTION public._danea_snapshot_order_prices(_seller uuid, _order_ids uuid[], _export_id uuid, _manual_export_id uuid, _price_list_updated_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ln record; prev jsonb; d jsonb; v_reused boolean; v_added boolean; v_key uuid; v_unit text; out_lines jsonb := '[]'::jsonb;
BEGIN
  FOR ln IN
    SELECT po.id AS order_id, po.relation_id, l.j
      FROM public.purchase_orders po
      CROSS JOIN LATERAL jsonb_array_elements(public._danea_order_lines(po.id, _seller, false)) l(j)
     WHERE po.id = ANY(_order_ids)
  LOOP
    v_key := (ln.j->>'item_id')::uuid; v_added := (ln.j->>'added')::boolean; v_unit := ln.j->>'unit';
    prev := NULL;
    SELECT to_jsonb(q) INTO prev FROM (
      SELECT x.price, x.price_unit_id, x.price_unit_code, x.list_number, x.list_price, x.price_list_updated_at,
             x.customer_price, x.customer_price_unit_code, x.reason, x.line_unit_code, x.created_at
        FROM public.danea_order_export_lines x WHERE NOT v_added AND x.item_id = v_key
      UNION ALL
      SELECT y.price, y.price_unit_id, y.price_unit_code, y.list_number, y.list_price, y.price_list_updated_at,
             y.customer_price, y.customer_price_unit_code, y.reason, y.line_unit_code, y.created_at
        FROM public.danea_order_export_prepared_lines y
       WHERE (NOT v_added AND y.item_id = v_key) OR (v_added AND y.added_line_id = v_key)
      ORDER BY created_at LIMIT 1) q;
    IF prev IS NOT NULL AND lower(btrim(COALESCE(prev->>'line_unit_code', ''))) = lower(btrim(COALESCE(v_unit, ''))) THEN
      d := prev; v_reused := true;
    ELSE
      d := public._danea_export_line_price(ln.relation_id, _seller, (ln.j->>'seller_product_id')::uuid, v_unit)
           || jsonb_build_object('customer_price', ln.j->'price',
                'customer_price_unit_code', CASE WHEN v_added THEN NULL ELSE ln.j->>'price_unit' END,
                'price_list_updated_at', _price_list_updated_at);
      v_reused := false;
    END IF;
    IF _export_id IS NOT NULL AND NOT v_added THEN
      INSERT INTO public.danea_order_export_lines(export_id, company_id, order_id, item_id, seller_product_id, line_unit_code,
        price, price_unit_id, price_unit_code, list_number, list_price, price_list_updated_at, customer_price, customer_price_unit_code, reason)
      VALUES (_export_id, _seller, ln.order_id, v_key, (ln.j->>'seller_product_id')::uuid, v_unit,
        (d->>'price')::numeric, (d->>'price_unit_id')::uuid, d->>'price_unit_code', (d->>'list_number')::smallint,
        (d->>'list_price')::numeric, (d->>'price_list_updated_at')::timestamptz, (d->>'customer_price')::numeric, d->>'customer_price_unit_code', d->>'reason');
    ELSE
      INSERT INTO public.danea_order_export_prepared_lines(company_id, order_id, item_id, added_line_id, manual_export_id, export_id,
        quantity, line_unit_code, seller_product_id, price, price_unit_id, price_unit_code, list_number, list_price,
        price_list_updated_at, customer_price, customer_price_unit_code, reason, reused)
      VALUES (_seller, ln.order_id, CASE WHEN v_added THEN NULL ELSE v_key END, CASE WHEN v_added THEN v_key END, _manual_export_id, _export_id,
        (ln.j->>'quantity')::numeric, v_unit, (ln.j->>'seller_product_id')::uuid,
        (d->>'price')::numeric, (d->>'price_unit_id')::uuid, d->>'price_unit_code', (d->>'list_number')::smallint,
        (d->>'list_price')::numeric, (d->>'price_list_updated_at')::timestamptz, (d->>'customer_price')::numeric, d->>'customer_price_unit_code', d->>'reason', v_reused);
    END IF;
    out_lines := out_lines || jsonb_build_object('item_id', v_key, 'order_id', ln.order_id, 'price', d->'price',
      'price_unit_code', d->'price_unit_code', 'list_number', d->'list_number', 'list_price', d->'list_price', 'reason', d->'reason',
      'customer_price', d->'customer_price', 'customer_price_unit_code', d->'customer_price_unit_code',
      'price_list_updated_at', d->'price_list_updated_at');
  END LOOP;
  RETURN out_lines;
END $$;
REVOKE ALL ON FUNCTION public._danea_snapshot_order_prices(uuid, uuid[], uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_snapshot_order_prices(uuid, uuid[], uuid, uuid, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.danea_export_orders_priced(_station_id uuid, _order_ids uuid[], _excluded jsonb, _warnings jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.danea_stations; v_ok integer; v_export uuid; v_upd timestamptz; o record; v_lines jsonb;
BEGIN
  s := public._danea_order_station(_station_id);
  IF _order_ids IS NULL OR cardinality(_order_ids) = 0 THEN RAISE EXCEPTION 'DANEA_NO_ORDERS'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('danea_orders:' || s.company_id::text));
  PERFORM pg_advisory_xact_lock_shared(hashtext('danea_price_list:' || s.company_id::text));

  SELECT count(*) INTO v_ok FROM (
    SELECT po.id FROM public.purchase_orders po
    JOIN public.supplier_customer_relations r ON r.id = po.relation_id
    WHERE po.id = ANY(_order_ids) AND r.seller_company_id = s.company_id
      AND po.status NOT IN ('bozza','annullato') AND po.sent_at IS NOT NULL AND po.origin <> 'telefonico_ddt'
      AND (po.danea_exported_at IS NULL OR public._danea_needs_redownload(po.id, s.company_id))
    FOR UPDATE OF po) t;
  IF v_ok <> cardinality(_order_ids) THEN RAISE EXCEPTION 'DANEA_CONCURRENT'; END IF;

  SELECT last_price_update_at INTO v_upd FROM public.seller_price_info WHERE company_id = s.company_id;

  INSERT INTO public.danea_order_exports(company_id, station_id, archive_id, outcome, order_ids, order_count, excluded, warnings, price_list_updated_at)
  VALUES (s.company_id, s.id, s.archive_id, 'scaricato', _order_ids, cardinality(_order_ids),
          COALESCE(_excluded,'[]'::jsonb), COALESCE(_warnings,'[]'::jsonb), v_upd)
  RETURNING id INTO v_export;

  v_lines := public._danea_snapshot_order_prices(s.company_id, _order_ids, v_export, NULL, v_upd);

  FOR o IN SELECT id, company_id FROM public.purchase_orders WHERE id = ANY(_order_ids) LOOP
    UPDATE public.purchase_orders
       SET danea_exported_at = now(), danea_export_id = v_export, danea_exported_station_id = s.id,
           seen_by_supplier_at = COALESCE(seen_by_supplier_at, now()), updated_at = now()
     WHERE id = o.id;
    INSERT INTO public.purchase_order_changes(order_id, buyer_company_id, seller_company_id, field, label, old_value, new_value, changed_by)
    VALUES (o.id, o.company_id, s.company_id, 'export_danea', 'Scaricato da Danea', NULL, s.name, NULL);
    INSERT INTO public.danea_order_download_state(order_id, company_id, last_at, kind, actor_user_id, content_signature, incomplete, legacy)
    VALUES (o.id, s.company_id, now(), 'automatico', NULL, public._danea_order_content_signature(o.id, s.company_id),
            public._danea_order_incomplete(o.id, s.company_id), false)
    ON CONFLICT (order_id) DO UPDATE SET last_at = EXCLUDED.last_at, kind = EXCLUDED.kind, actor_user_id = NULL,
      content_signature = EXCLUDED.content_signature, incomplete = EXCLUDED.incomplete, legacy = false, updated_at = now();
  END LOOP;

  RETURN jsonb_build_object('export_id', v_export, 'price_list_updated_at', v_upd, 'lines', v_lines);
END $$;

-- Riscarico senza modifiche chiesto da Danea: prezzi già registrati, comprese le righe «Aggiunto».
CREATE OR REPLACE FUNCTION public.danea_export_stored_prices(_station_id uuid, _order_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.danea_stations; v_ids uuid[];
BEGIN
  s := public._danea_order_station(_station_id);
  SELECT COALESCE(array_agg(id), '{}') INTO v_ids FROM public.danea_order_exports
   WHERE station_id = s.id AND company_id = s.company_id AND outcome = 'scaricato';
  RETURN public._danea_export_lines_json(v_ids, _order_ids) || COALESCE((
    SELECT jsonb_agg(jsonb_build_object('item_id', x.added_line_id, 'order_id', x.order_id, 'price', x.price,
      'price_unit_code', x.price_unit_code, 'list_number', x.list_number, 'list_price', x.list_price, 'reason', x.reason,
      'customer_price', x.customer_price, 'customer_price_unit_code', x.customer_price_unit_code,
      'price_list_updated_at', x.price_list_updated_at))
    FROM (SELECT DISTINCT ON (l.added_line_id) l.* FROM public.danea_order_export_prepared_lines l
           WHERE l.company_id = s.company_id AND l.order_id = ANY(_order_ids) AND l.added_line_id IS NOT NULL
           ORDER BY l.added_line_id, l.created_at DESC) x), '[]'::jsonb);
END $$;

-- 8) Esportazione a mano: anteprima (sola lettura) e registrazione. L'azienda viene dall'utente, mai dal browser.
CREATE FUNCTION public._danea_manual_orders_company(_order_ids uuid[])
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v_ok integer;
BEGIN
  IF auth.uid() IS NULL OR _order_ids IS NULL OR cardinality(_order_ids) = 0 OR cardinality(_order_ids) > 200 THEN RAISE EXCEPTION 'DANEA_FILE_INVALID'; END IF;
  SELECT r.seller_company_id INTO c FROM public.purchase_orders po
    JOIN public.supplier_customer_relations r ON r.id = po.relation_id WHERE po.id = _order_ids[1];
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'DANEA_FILE_FORBIDDEN'; END IF;
  SELECT count(DISTINCT po.id) INTO v_ok FROM public.purchase_orders po
    JOIN public.supplier_customer_relations r ON r.id = po.relation_id
   WHERE po.id = ANY(_order_ids) AND r.seller_company_id = c
     AND po.status NOT IN ('bozza','annullato') AND po.sent_at IS NOT NULL AND po.origin <> 'telefonico_ddt';
  IF v_ok <> (SELECT count(DISTINCT x) FROM unnest(_order_ids) x) THEN RAISE EXCEPTION 'DANEA_FILE_INVALID'; END IF;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public._danea_manual_orders_company(uuid[]) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.danea_manual_export_preview(_order_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  c := public._danea_manual_orders_company(_order_ids);
  RETURN jsonb_build_object(
    'company_name', (SELECT legal_name FROM public.companies WHERE id = c),
    'candidates', COALESCE((
      SELECT jsonb_agg(q.x || jsonb_build_object('downloaded_by',
               (SELECT COALESCE(NULLIF(trim(concat_ws(' ', p.first_name, p.last_name)), ''), 'Operatore')
                  FROM public.danea_order_download_state st JOIN public.profiles p ON p.user_id = st.actor_user_id
                 WHERE st.order_id = (q.x->>'order_id')::uuid)) ORDER BY q.x->>'sent_at')
        FROM (SELECT public._danea_order_candidate(po.id, c, NULL, NULL, true) AS x
                FROM public.purchase_orders po WHERE po.id = ANY(_order_ids)) q), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.danea_manual_export_preview(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.danea_manual_export_preview(uuid[]) TO authenticated, service_role;

CREATE FUNCTION public.danea_manual_export_orders(_order_ids uuid[], _excluded jsonb, _warnings jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v_next integer; v_export uuid; v_upd timestamptz; o record; v_lines jsonb; v_inc boolean;
  v_incomplete uuid[] := '{}'; v_redo uuid[] := '{}'; v_ids uuid[];
BEGIN
  c := public._danea_manual_orders_company(_order_ids);
  SELECT array_agg(DISTINCT x) INTO v_ids FROM unnest(_order_ids) x;
  PERFORM pg_advisory_xact_lock(hashtext('danea_orders:' || c::text));
  PERFORM pg_advisory_xact_lock_shared(hashtext('danea_price_list:' || c::text));
  PERFORM pg_advisory_xact_lock(hashtextextended('danea_order_number:' || c::text, 0));
  PERFORM 1 FROM public.purchase_orders po WHERE po.id = ANY(v_ids) ORDER BY po.id FOR UPDATE;
  -- Dopo i blocchi: stessi controlli, tutti prima della prima scrittura.
  c := public._danea_manual_orders_company(v_ids);

  -- Numero Danea: assegnato una sola volta dalla numerazione del fornitore, mai rigenerato.
  SELECT COALESCE(max(danea_number), 0) INTO v_next FROM public.purchase_orders WHERE danea_number_seller_id = c;
  FOR o IN SELECT po.id FROM public.purchase_orders po WHERE po.id = ANY(v_ids) AND po.danea_number IS NULL ORDER BY po.sent_at, po.id LOOP
    v_next := v_next + 1;
    UPDATE public.purchase_orders SET danea_number = v_next, danea_number_seller_id = c WHERE id = o.id;
  END LOOP;

  SELECT last_price_update_at INTO v_upd FROM public.seller_price_info WHERE company_id = c;
  INSERT INTO public.danea_manual_order_exports(company_id, actor_user_id, order_ids, order_count, excluded, warnings, price_list_updated_at)
  VALUES (c, auth.uid(), v_ids, cardinality(v_ids), COALESCE(_excluded, '[]'::jsonb), COALESCE(_warnings, '[]'::jsonb), v_upd)
  RETURNING id INTO v_export;

  v_lines := public._danea_snapshot_order_prices(c, v_ids, NULL, v_export, v_upd);

  FOR o IN SELECT po.id, po.company_id, po.danea_exported_at, po.danea_number FROM public.purchase_orders po WHERE po.id = ANY(v_ids) LOOP
    v_inc := public._danea_order_incomplete(o.id, c);
    IF v_inc THEN v_incomplete := v_incomplete || o.id; END IF;
    IF o.danea_exported_at IS NOT NULL THEN v_redo := v_redo || o.id; END IF;
    UPDATE public.purchase_orders
       SET danea_exported_at = now(), seen_by_supplier_at = COALESCE(seen_by_supplier_at, now()), updated_at = now()
     WHERE id = o.id;
    INSERT INTO public.purchase_order_changes(order_id, buyer_company_id, seller_company_id, field, label, old_value, new_value, changed_by)
    VALUES (o.id, o.company_id, c, 'export_danea_file', 'Scaricato per Danea (file)', o.danea_exported_at::text,
            CASE WHEN v_inc THEN 'Da completare' END, auth.uid());
    INSERT INTO public.order_preparation_events(order_id, company_id, item_id, action, actor_user_id, assigned_member_id, before_data, after_data)
    SELECT p.order_id, c, NULL, 'danea_file', auth.uid(), p.assigned_member_id, NULL,
           jsonb_build_object('incomplete', v_inc, 'redownload', o.danea_exported_at IS NOT NULL, 'danea_number', o.danea_number, 'export_id', v_export)
      FROM public.order_preparations p WHERE p.order_id = o.id;
    INSERT INTO public.danea_order_download_state(order_id, company_id, last_at, kind, actor_user_id, content_signature, incomplete, legacy)
    VALUES (o.id, c, now(), 'file', auth.uid(), public._danea_order_content_signature(o.id, c), v_inc, false)
    ON CONFLICT (order_id) DO UPDATE SET last_at = EXCLUDED.last_at, kind = EXCLUDED.kind, actor_user_id = EXCLUDED.actor_user_id,
      content_signature = EXCLUDED.content_signature, incomplete = EXCLUDED.incomplete, legacy = false, updated_at = now();
  END LOOP;
  UPDATE public.danea_manual_order_exports SET incomplete_order_ids = v_incomplete, redownload_order_ids = v_redo WHERE id = v_export;

  RETURN jsonb_build_object('export_id', v_export, 'exported_at', now(),
    'company_name', (SELECT legal_name FROM public.companies WHERE id = c),
    'incomplete_order_ids', to_jsonb(v_incomplete),
    'candidates', COALESCE((SELECT jsonb_agg(q.x ORDER BY q.x->>'sent_at')
        FROM (SELECT public._danea_order_candidate(po.id, c, NULL, NULL, true) AS x FROM public.purchase_orders po WHERE po.id = ANY(v_ids)) q), '[]'::jsonb),
    'lines', v_lines);
END $$;
REVOKE ALL ON FUNCTION public.danea_manual_export_orders(uuid[], jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.danea_manual_export_orders(uuid[], jsonb, jsonb) TO authenticated, service_role;

CREATE FUNCTION public.danea_manual_export_set_payload(_export_id uuid, _payload_bytes integer, _payload_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.danea_manual_order_exports SET payload_bytes = _payload_bytes, payload_hash = _payload_hash
   WHERE id = _export_id AND actor_user_id = auth.uid() AND payload_hash IS NULL;
END $$;
REVOKE ALL ON FUNCTION public.danea_manual_export_set_payload(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.danea_manual_export_set_payload(uuid, integer, text) TO authenticated, service_role;

-- 9) Preparazione: «Scaricato in Danea» e «Da riscaricare» per gli ordini in elenco.
CREATE FUNCTION public.preparation_danea_state(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  SELECT company_id INTO c FROM public.company_members WHERE id = _member_id AND user_id = auth.uid() AND status = 'attivo';
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('orderId', po.id, 'downloadedAt', po.danea_exported_at, 'kind', st.kind,
             'redownload', public._danea_needs_redownload(po.id, c)))
      FROM public.purchase_orders po
      JOIN public.supplier_customer_relations r ON r.id = po.relation_id AND r.seller_company_id = c
      LEFT JOIN public.danea_order_download_state st ON st.order_id = po.id
     WHERE po.danea_exported_at IS NOT NULL AND po.sent_at IS NOT NULL AND po.status IN ('inviato','parzialmente_consegnato')), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.preparation_danea_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_danea_state(uuid) TO authenticated, service_role;

-- 10) Ordini scaricati prima di questa regola: restano «Scaricato», diventano «Da riscaricare» solo se modificati dopo.
INSERT INTO public.danea_order_download_state(order_id, company_id, last_at, kind, actor_user_id, content_signature, incomplete, legacy)
SELECT po.id, r.seller_company_id, po.danea_exported_at, 'automatico', NULL,
       public._danea_order_content_signature(po.id, r.seller_company_id), false, true
  FROM public.purchase_orders po
  JOIN public.supplier_customer_relations r ON r.id = po.relation_id
 WHERE po.danea_exported_at IS NOT NULL;

-- 11) Un ordine scaricato resta modificabile in Preparazione (sostituisce «ordini scaricati intoccabili»).

CREATE OR REPLACE FUNCTION public.manage_order_preparation(_order_id uuid, _action text, _source_signature text, _version integer, _item_id uuid, _line_version integer, _assigned_member_id uuid, _quantity numeric, _weight_kg numeric, _unit_code text, _preparer_note text, _notify_customer boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE outcome_value text; mode_value text; previous_outcome text; u_id uuid; u_code text; q numeric; w numeric; st text; prev jsonb; c uuid; o public.purchase_orders; p public.order_preparations; i public.purchase_order_items; ln public.order_preparation_lines; old_data jsonb; new_data jsonb; s text;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.supplier_customer_relations r WHERE r.id=o.relation_id AND r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 IF o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
 PERFORM 1 FROM public.purchase_order_items WHERE order_id=o.id ORDER BY id FOR UPDATE;
 s := public.preparation_order_signature(o.id);
 IF s IS DISTINCT FROM _source_signature THEN RAISE EXCEPTION 'PREP_SOURCE_CHANGED'; END IF;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 IF p.ready_at IS NOT NULL THEN RAISE EXCEPTION 'PREP_READY'; END IF;
 IF _action NOT IN ('assign','confirm','missing','unlock','ready','correct','add','restore','ready_incomplete','finish','resume','replace','note') THEN RAISE EXCEPTION 'PREP_INVALID_ACTION'; END IF;
 -- Guardie nuove: assegnare ad altri solo l'amministratore; righe e «Pronto» solo chi ha preso l'ordine.
 IF _action='assign' AND NOT public.is_company_admin(c) THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action <> 'assign' AND NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo') THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action IN ('assign','ready','ready_incomplete') AND coalesce(p.version,0) IS DISTINCT FROM _version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
 IF _action='assign' AND _assigned_member_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=_assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
 IF _action IN ('confirm','missing','unlock','correct','add','restore','finish','resume','replace','note') THEN
  SELECT * INTO i FROM public.purchase_order_items WHERE id=_item_id AND order_id=o.id;
  IF i.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  SELECT * INTO ln FROM public.order_preparation_lines WHERE item_id=i.id FOR UPDATE;
  IF coalesce(ln.version,0) IS DISTINCT FROM _line_version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
  IF _action='confirm' AND ln.state IN ('confirmed','missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  -- «Non disponibile» con un tocco anche su una riga già compilata: il dato resta nel registro (before_data).
  IF _action='missing' AND ln.state='missing' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('correct','add') AND (ln.item_id IS NULL OR ln.state<>'confirmed') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='restore' AND (ln.item_id IS NULL OR (ln.state<>'missing' AND ln.outcome IS DISTINCT FROM 'finished')) THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='unlock' AND (ln.item_id IS NULL OR ln.state='pending') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('confirm','correct','add') AND (_quantity IS NULL OR _quantity <= 0 OR _quantity >= 'Infinity'::numeric OR (_weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric))) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  -- U.M. della riga: quella scritta nell'ordine (anche senza id); solo se l'ordine non la indica vale quella scelta dal preparatore
  -- tra le U.M. attive dell'azienda. Un'aggiunta resta sempre nella U.M. già registrata: mai somme tra unità diverse.
  IF _action='add' AND ln.unit_code IS NOT NULL THEN u_code := ln.unit_code; u_id := ln.unit_id;
  ELSIF public.preparation_field_mode(i.purchase_unit_code,i.price_unit_code)='sale-unit' THEN u_code := i.price_unit_code; u_id := i.price_unit_id;
  ELSIF nullif(btrim(i.purchase_unit_code),'') IS NOT NULL THEN u_code := i.purchase_unit_code; u_id := i.purchase_unit_id;
  ELSIF _action IN ('confirm','correct','finish','resume','replace','note') AND nullif(btrim(_unit_code),'') IS NOT NULL THEN
   SELECT u.id,u.code INTO u_id,u_code FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo' AND lower(btrim(u.code))=lower(btrim(_unit_code));
   u_code := coalesce(u_code,nullif(btrim(_unit_code),''));
  ELSE u_code := ln.unit_code; u_id := ln.unit_id; END IF;
  -- Senza sigla si conserva comunque il lavoro: la riga resterà parziale.

 END IF;
 IF _quantity IS NOT NULL AND (_quantity <= 0 OR _quantity >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF _weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF length(coalesce(_preparer_note,'')) > 2000 THEN RAISE EXCEPTION 'PREP_INVALID_NOTE'; END IF;
 IF _action IN ('ready','ready_incomplete') THEN
  IF p.assigned_member_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.purchase_order_items WHERE order_id=o.id) OR (_action='ready' AND (EXISTS(SELECT 1 FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id WHERE x.order_id=o.id AND (pl.item_id IS NULL OR NOT public.preparation_line_complete(pl,x) OR pl.source_signature<>md5(to_jsonb(x)::text))) OR EXISTS(SELECT 1 FROM public.order_preparation_added_lines al WHERE al.order_id=o.id AND al.removed_at IS NULL AND NOT public.preparation_added_line_complete(al)))) THEN RAISE EXCEPTION 'PREP_INCOMPLETE'; END IF;
 END IF;
 -- All rejections above precede the first write; failures below raise and roll back.
 INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT(order_id) DO NOTHING;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 old_data := to_jsonb(p);
 IF _action='assign' THEN
  UPDATE public.order_preparations SET assigned_member_id=_assigned_member_id,version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
 ELSIF _action IN ('ready','ready_incomplete') THEN
  UPDATE public.order_preparations SET ready_at=now(),ready_by=auth.uid(),version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
  -- Chiusura con righe non completate: restano registrate come tali, mai portate a zero.
  IF _action='ready_incomplete' THEN
   new_data := new_data || jsonb_build_object('closed_incomplete', true, 'incomplete_lines', coalesce((
     SELECT jsonb_agg(jsonb_build_object('item_id',x.id,'name',x.product_name,'requested',x.purchase_quantity,'unit_code',x.purchase_unit_code,'prepared',pl.prepared_quantity,'state',coalesce(pl.state,'pending')) ORDER BY x.created_at,x.id)
       FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id
      WHERE x.order_id=o.id AND coalesce(pl.state,'pending')<>'missing' AND (pl.item_id IS NULL OR NOT public.preparation_line_complete(pl,x))),'[]'::jsonb));
  END IF;
 ELSE
  old_data := CASE WHEN ln.item_id IS NULL THEN NULL ELSE to_jsonb(ln) END;
  -- Mai una somma implicita: «add» somma solo su richiesta esplicita, «correct» sostituisce; il dato di prima resta in before_data.
  IF _action IN ('finish','resume','replace','note') THEN
   q := coalesce(_quantity,ln.prepared_quantity); w := coalesce(_weight_kg,ln.effective_weight_kg);
   st := CASE WHEN _action='note' THEN coalesce(ln.state,'pending') WHEN q IS NOT NULL THEN 'confirmed' WHEN _action='finish' THEN 'missing' ELSE 'pending' END;
   outcome_value := CASE _action WHEN 'finish' THEN 'finished' WHEN 'resume' THEN 'resume' WHEN 'replace' THEN 'replace' ELSE ln.outcome END;
  ELSIF _action IN ('confirm','correct') THEN q := _quantity; w := _weight_kg; st := 'confirmed';
  ELSIF _action='add' THEN q := ln.prepared_quantity + _quantity; w := CASE WHEN _weight_kg IS NULL THEN ln.effective_weight_kg ELSE coalesce(ln.effective_weight_kg,0) + _weight_kg END; st := 'confirmed';
  ELSIF _action='missing' THEN q := NULL; w := NULL; st := 'missing';
  ELSIF _action='restore' THEN
   SELECT e.before_data INTO prev FROM public.order_preparation_events e WHERE e.item_id=i.id AND e.action IN ('missing','finish') ORDER BY e.created_at DESC, e.id DESC LIMIT 1;
   IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN q := (prev->>'prepared_quantity')::numeric; w := (prev->>'effective_weight_kg')::numeric; st := 'confirmed';
   ELSE q := NULL; w := NULL; st := 'pending'; END IF;
   outcome_value := prev->>'outcome';
  ELSE q := NULL; w := NULL; st := 'pending'; END IF;
  INSERT INTO public.order_preparation_lines(item_id,order_id,company_id,requested_quantity,unit_id,unit_code,prepared_quantity,effective_weight_kg,state,source_signature,version,confirmed_by,confirmed_at,outcome,preparer_note,customer_notified_at)
  VALUES(i.id,o.id,c,i.purchase_quantity,u_id,u_code,q,w,st,md5(to_jsonb(i)::text),coalesce(ln.version,0)+1,CASE WHEN st<>'pending' THEN auth.uid() END,CASE WHEN st<>'pending' THEN now() END,outcome_value,coalesce(_preparer_note,ln.preparer_note),ln.customer_notified_at)
  ON CONFLICT(item_id) DO UPDATE SET requested_quantity=EXCLUDED.requested_quantity,unit_id=EXCLUDED.unit_id,unit_code=EXCLUDED.unit_code,prepared_quantity=EXCLUDED.prepared_quantity,effective_weight_kg=EXCLUDED.effective_weight_kg,state=EXCLUDED.state,source_signature=EXCLUDED.source_signature,version=EXCLUDED.version,confirmed_by=EXCLUDED.confirmed_by,confirmed_at=EXCLUDED.confirmed_at,outcome=EXCLUDED.outcome,preparer_note=EXCLUDED.preparer_note,customer_notified_at=EXCLUDED.customer_notified_at,updated_at=now()
  RETURNING to_jsonb(order_preparation_lines.*) INTO new_data;
  IF _action='finish' AND coalesce(_notify_customer,false) AND ln.customer_notified_at IS NULL THEN
   INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(o.company_id,'preparation_line_finished','Preparazione ordine '||coalesce(o.number,''),coalesce(i.product_name,'Prodotto')||CASE WHEN q IS NULL THEN ': oggi non disponibile' ELSE ': quantità preparata '||q::text||' '||coalesce(u_code,'') END,'/acquisti/ordini',o.id);
   UPDATE public.order_preparation_lines SET customer_notified_at=now() WHERE item_id=i.id RETURNING to_jsonb(order_preparation_lines.*) INTO new_data;
  END IF;
  UPDATE public.order_preparations SET version=version+1,updated_at=now() WHERE order_id=o.id;
 END IF;
 INSERT INTO public.order_preparation_events(order_id,company_id,item_id,action,actor_user_id,assigned_member_id,before_data,after_data) VALUES(o.id,c,CASE WHEN _action IN ('confirm','missing','unlock','correct','add','restore','finish','resume','replace','note') THEN i.id END,CASE WHEN _action='ready_incomplete' THEN 'ready' ELSE _action END,auth.uid(),CASE WHEN _action='assign' THEN _assigned_member_id ELSE p.assigned_member_id END,old_data,new_data);
 RETURN jsonb_build_object('ok',true);
END $function$;

CREATE OR REPLACE FUNCTION public.manage_preparation_added_line(_order_id uuid, _action text, _source_signature text, _line_id uuid, _line_version integer, _product_id uuid, _quantity numeric, _weight_kg numeric, _unit_code text, _preparer_note text, _notify_customer boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; o public.purchase_orders; p public.order_preparations; pr public.products; a public.order_preparation_added_lines; old_data jsonb; new_data jsonb; q numeric; w numeric; st text; outcome_value text; prev jsonb; u_id uuid; u_code text; found_code text; was_notified boolean;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.supplier_customer_relations r WHERE r.id=o.relation_id AND r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 IF o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
 IF public.preparation_order_signature(o.id) IS DISTINCT FROM _source_signature THEN RAISE EXCEPTION 'PREP_SOURCE_CHANGED'; END IF;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 IF p.ready_at IS NOT NULL THEN RAISE EXCEPTION 'PREP_READY'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo') THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action NOT IN ('create','remove','confirm','missing','unlock','correct','add','restore','finish','resume','replace','note') THEN RAISE EXCEPTION 'PREP_INVALID_ACTION'; END IF;
 IF _quantity IS NOT NULL AND (_quantity <= 0 OR _quantity >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF _weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 IF length(coalesce(_preparer_note,'')) > 2000 THEN RAISE EXCEPTION 'PREP_INVALID_NOTE'; END IF;
 IF _action='create' THEN
  SELECT * INTO pr FROM public.products WHERE id=_product_id AND company_id=c;
  IF pr.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_PRODUCT'; END IF;
  IF _quantity IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  u_code := coalesce(nullif(btrim(_unit_code),''),nullif(btrim(pr.danea_um),''));
  IF u_code IS NULL THEN RAISE EXCEPTION 'PREP_UNIT_REQUIRED'; END IF;
  SELECT u.id,u.code INTO u_id,found_code FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo' AND lower(btrim(u.code))=lower(u_code) ORDER BY u.id LIMIT 1;
  u_code := coalesce(found_code,u_code);
  INSERT INTO public.order_preparation_added_lines(order_id,company_id,product_id,product_name,product_code,requested_quantity,unit_id,unit_code,price_unit_code,added_by)
  VALUES(o.id,c,pr.id,coalesce(nullif(btrim(pr.description),''),'Prodotto'),pr.code,_quantity,u_id,u_code,coalesce(nullif(btrim(pr.danea_um),''),u_code),auth.uid()) RETURNING * INTO a;
 ELSE
  SELECT * INTO a FROM public.order_preparation_added_lines WHERE id=_line_id AND order_id=o.id AND removed_at IS NULL FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  IF a.version IS DISTINCT FROM _line_version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
  IF _action='confirm' AND a.state IN ('confirmed','missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='missing' AND a.state='missing' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('correct','add') AND a.state<>'confirmed' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='restore' AND a.state<>'missing' AND a.outcome IS DISTINCT FROM 'finished' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='unlock' AND a.state='pending' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('confirm','correct','add') AND _quantity IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  -- Tutti i rifiuti precedono la prima scrittura.
  old_data := to_jsonb(a); was_notified := a.customer_notified_at IS NOT NULL;
  IF _action='remove' THEN
   UPDATE public.order_preparation_added_lines SET removed_at=now(),removed_by=auth.uid(),version=version+1,updated_at=now() WHERE id=a.id RETURNING * INTO a;
  ELSE
   u_code := CASE WHEN _action='add' AND a.prepared_unit_code IS NOT NULL THEN a.prepared_unit_code WHEN public.preparation_field_mode(a.unit_code,a.price_unit_code)='sale-unit' THEN a.price_unit_code ELSE a.unit_code END;
   IF _action IN ('finish','resume','replace','note') THEN
    q := coalesce(_quantity,a.prepared_quantity); w := CASE WHEN q IS NULL THEN NULL ELSE coalesce(_weight_kg,a.effective_weight_kg) END;
    st := CASE WHEN _action='note' THEN a.state WHEN q IS NOT NULL THEN 'confirmed' WHEN _action='finish' THEN 'missing' ELSE 'pending' END;
    outcome_value := CASE _action WHEN 'finish' THEN 'finished' WHEN 'resume' THEN 'resume' WHEN 'replace' THEN 'replace' ELSE a.outcome END;
   ELSIF _action IN ('confirm','correct') THEN q := _quantity; w := _weight_kg; st := 'confirmed';
   ELSIF _action='add' THEN q := a.prepared_quantity + _quantity; w := CASE WHEN _weight_kg IS NULL THEN a.effective_weight_kg ELSE coalesce(a.effective_weight_kg,0) + _weight_kg END; st := 'confirmed';
   ELSIF _action='missing' THEN q := NULL; w := NULL; st := 'missing';
   ELSIF _action='restore' THEN
    SELECT e.before_data INTO prev FROM public.order_preparation_events e WHERE e.added_line_id=a.id AND e.action IN ('missing','finish') ORDER BY e.created_at DESC, e.id DESC LIMIT 1;
    IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN q := (prev->>'prepared_quantity')::numeric; w := (prev->>'effective_weight_kg')::numeric; st := 'confirmed';
    ELSE q := NULL; w := NULL; st := 'pending'; END IF;
    outcome_value := prev->>'outcome';
   ELSE q := NULL; w := NULL; st := 'pending'; END IF;
   UPDATE public.order_preparation_added_lines SET prepared_quantity=q,effective_weight_kg=w,state=st,outcome=outcome_value,prepared_unit_code=CASE WHEN q IS NULL THEN NULL ELSE u_code END,
     preparer_note=coalesce(_preparer_note,preparer_note),version=version+1,confirmed_by=CASE WHEN st<>'pending' THEN auth.uid() END,confirmed_at=CASE WHEN st<>'pending' THEN now() END,updated_at=now()
    WHERE id=a.id RETURNING * INTO a;
   IF _action='finish' AND coalesce(_notify_customer,false) AND NOT was_notified THEN
    INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(o.company_id,'preparation_line_finished','Preparazione ordine '||coalesce(o.number,''),a.product_name||' (aggiunto dal fornitore)'||CASE WHEN q IS NULL THEN ': oggi non disponibile' ELSE ': quantità preparata '||replace(trim_scale(q)::text,'.',',')||' '||coalesce(u_code,'') END,'/acquisti/ordini',o.id);
    UPDATE public.order_preparation_added_lines SET customer_notified_at=now() WHERE id=a.id RETURNING * INTO a;
   END IF;
  END IF;
 END IF;
 new_data := to_jsonb(a);
 UPDATE public.order_preparations SET version=version+1,updated_at=now() WHERE order_id=o.id;
 INSERT INTO public.order_preparation_events(order_id,company_id,added_line_id,action,actor_user_id,assigned_member_id,before_data,after_data)
 VALUES(o.id,c,a.id,CASE _action WHEN 'create' THEN 'added_create' WHEN 'remove' THEN 'added_remove' ELSE _action END,auth.uid(),p.assigned_member_id,old_data,new_data);
 RETURN jsonb_build_object('ok',true,'id',a.id);
END $function$;

CREATE OR REPLACE FUNCTION public._order_preparation_stage(_company_id uuid, _order_ids uuid[])
 RETURNS TABLE(order_id uuid, stage text, taken_by_member_id uuid, has_ddt boolean, danea_exported boolean, hopper_eligible boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT x.id, x.stage, x.assigned_member_id, x.has_ddt, x.danea_exported,
         x.stage = 'in_lavorazione'
    FROM (
      SELECT o.id, op.assigned_member_id, d.has_ddt, o.danea_exported_at IS NOT NULL AS danea_exported,
             CASE WHEN op.ready_at IS NOT NULL OR d.has_ddt THEN 'pronto'
                  WHEN op.assigned_member_id IS NOT NULL
                    OR EXISTS (SELECT 1 FROM public.order_preparation_lines pl WHERE pl.order_id = o.id AND pl.state <> 'pending') THEN 'in_lavorazione'
                  ELSE 'da_preparare' END AS stage
        FROM public.purchase_orders o
        JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = _company_id
        LEFT JOIN public.order_preparations op ON op.order_id = o.id
        CROSS JOIN LATERAL (
          SELECT EXISTS (SELECT 1 FROM public.supplier_delivery_documents sd
                          WHERE sd.purchase_order_id = o.id AND sd.link_status = 'collegato' AND sd.seller_company_id = _company_id) AS has_ddt) d
       WHERE o.id = ANY (_order_ids)) x;
$function$;

-- 12) «Locale da abbinare»: stesso criterio dei candidati.
CREATE OR REPLACE FUNCTION public.danea_orders_delivery_unmatched(_company_id uuid)
 RETURNS TABLE(order_id uuid, number text, buyer_name text, customer_record_id uuid, place text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_company_member(_company_id) THEN
    RAISE EXCEPTION 'Azienda non accessibile';
  END IF;
  RETURN QUERY
    SELECT q.id, q.number, q.legal_name, q.cr_id,
           COALESCE(NULLIF(btrim(q.delivery_address_text), ''), q.d ->> 'place')
    FROM (
      SELECT po.id, po.number, bc.legal_name, cr.id AS cr_id, po.delivery_address_text, po.sent_at,
             public._danea_order_delivery(_company_id, cr.id, po.destination_address_id) AS d
      FROM public.purchase_orders po
      JOIN public.supplier_customer_relations r ON r.id = po.relation_id
      LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id AND cr.seller_company_id = _company_id
      LEFT JOIN public.companies bc ON bc.id = po.company_id
      WHERE r.seller_company_id = _company_id
        AND po.status NOT IN ('bozza','annullato')
        AND po.sent_at IS NOT NULL AND po.origin <> 'telefonico_ddt'
        AND (po.danea_exported_at IS NULL OR public._danea_needs_redownload(po.id, _company_id))
        AND po.destination_address_id IS NOT NULL
    ) q
    WHERE q.d ->> 'status' = 'da_abbinare'
    ORDER BY q.sent_at, q.id;
END;
$function$;
