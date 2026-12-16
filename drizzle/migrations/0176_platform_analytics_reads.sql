CREATE TABLE public.platform_test_companies (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_test_companies TO authenticated;
GRANT ALL ON public.platform_test_companies TO service_role;
ALTER TABLE public.platform_test_companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "platform super reads test companies" ON public.platform_test_companies
  FOR SELECT TO authenticated USING (public._is_active_platform_super());

INSERT INTO public.platform_test_companies (company_id, note)
SELECT c.id, 'Azienda di prova' FROM public.companies c
WHERE upper(btrim(c.legal_name)) = '3 EMME ROMA SRL'
ON CONFLICT DO NOTHING;

CREATE FUNCTION public._platform_min_companies() RETURNS integer
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$ SELECT 5 $$;

CREATE FUNCTION public._platform_norm_name(_name text) RETURNS text
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NULLIF(upper(btrim(regexp_replace(coalesce(_name, ''), '\s+', ' ', 'g'))), '')
$$;

CREATE FUNCTION public._platform_num(_value text) RETURNS numeric
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN _value ~ '^-?[0-9]+(\.[0-9]+)?$' THEN _value::numeric END
$$;

CREATE FUNCTION public._platform_days(_days integer) RETURNS integer
LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _days IS NULL OR _days NOT IN (7, 30, 90, 365) THEN RAISE EXCEPTION 'Periodo non valido'; END IF;
  RETURN _days;
END $$;

CREATE FUNCTION public._platform_require_super() RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public._is_active_platform_super() THEN
    RAISE EXCEPTION 'Accesso riservato al super amministratore';
  END IF;
END $$;

CREATE FUNCTION public._platform_orders(_include_test boolean)
RETURNS TABLE(order_id uuid, buyer_id uuid, seller_id uuid, supplier_record_id uuid, sent_at timestamptz, sent_day date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.id, o.company_id, r.seller_company_id, o.supplier_record_id, o.sent_at,
         (o.sent_at AT TIME ZONE 'Europe/Rome')::date
  FROM public.purchase_orders o
  LEFT JOIN public.supplier_customer_relations r ON r.id = o.relation_id
  WHERE o.sent_at IS NOT NULL
    AND o.status NOT IN ('bozza', 'annullato')
    AND (coalesce(_include_test, false) OR NOT EXISTS (
      SELECT 1 FROM public.platform_test_companies t
      WHERE t.company_id = o.company_id OR t.company_id = r.seller_company_id))
$$;

CREATE FUNCTION public.platform_home_todo() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._platform_require_super();
  RETURN jsonb_build_object(
    'sell_pending', (SELECT count(*) FROM public.company_sell_requests WHERE status = 'in_attesa'),
    'sell_oldest_at', (SELECT min(created_at) FROM public.company_sell_requests WHERE status = 'in_attesa'),
    'danea_failed_24h', (SELECT count(*) FROM public.danea_sync_runs
                          WHERE outcome = 'fallito' AND coalesce(finished_at, started_at, created_at) >= now() - interval '24 hours'),
    'danea_issues_24h', (SELECT count(*) FROM public.danea_sync_issues WHERE created_at >= now() - interval '24 hours'),
    'danea_auth_failures_24h', (SELECT count(*) FROM public.danea_auth_failures WHERE created_at >= now() - interval '24 hours')
  );
END $$;

CREATE FUNCTION public.platform_home_today(_include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _inc boolean := coalesce(_include_test, false);
BEGIN
  PERFORM public._platform_require_super();
  RETURN jsonb_build_object(
    'companies_active', (SELECT count(*) FROM public.companies c WHERE c.status = 'attivo'
        AND (_inc OR NOT EXISTS (SELECT 1 FROM public.platform_test_companies t WHERE t.company_id = c.id))),
    'working_today', (SELECT count(DISTINCT x.cid) FROM (
        SELECT buyer_id AS cid FROM public._platform_orders(_inc) WHERE sent_day = _today
        UNION SELECT seller_id FROM public._platform_orders(_inc) WHERE sent_day = _today AND seller_id IS NOT NULL) x),
    'working_yesterday', (SELECT count(DISTINCT x.cid) FROM (
        SELECT buyer_id AS cid FROM public._platform_orders(_inc) WHERE sent_day = _today - 1
        UNION SELECT seller_id FROM public._platform_orders(_inc) WHERE sent_day = _today - 1 AND seller_id IS NOT NULL) x),
    'orders_today', (SELECT count(*) FROM public._platform_orders(_inc) WHERE sent_day = _today),
    'orders_yesterday', (SELECT count(*) FROM public._platform_orders(_inc) WHERE sent_day = _today - 1),
    'users_today', (SELECT count(*) FROM public.profiles p WHERE (p.created_at AT TIME ZONE 'Europe/Rome')::date = _today),
    'users_yesterday', (SELECT count(*) FROM public.profiles p WHERE (p.created_at AT TIME ZONE 'Europe/Rome')::date = _today - 1),
    'visits_today', (SELECT count(DISTINCT e.visit_id) FROM public.platform_usage_events e
        WHERE e.area = 'aziende' AND (e.occurred_at AT TIME ZONE 'Europe/Rome')::date = _today),
    'visits_yesterday', (SELECT count(DISTINCT e.visit_id) FROM public.platform_usage_events e
        WHERE e.area = 'aziende' AND (e.occurred_at AT TIME ZONE 'Europe/Rome')::date = _today - 1),
    'danea_last_ok_at', (SELECT max(s.finished_at) FROM public.danea_sync_runs s WHERE s.outcome = 'completato'
        AND (_inc OR NOT EXISTS (SELECT 1 FROM public.platform_test_companies t WHERE t.company_id = s.company_id))),
    'danea_failed_24h', (SELECT count(*) FROM public.danea_sync_runs s
        WHERE s.outcome = 'fallito' AND coalesce(s.finished_at, s.started_at, s.created_at) >= now() - interval '24 hours')
  );
END $$;

CREATE FUNCTION public.platform_activity_series(_days integer, _include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _inc boolean := coalesce(_include_test, false);
  _min integer := public._platform_min_companies();
  _start date; _prev date;
  _ok boolean; _prev_ok boolean; _sellers_ok boolean; _prev_sellers_ok boolean;
  _result jsonb;
BEGIN
  PERFORM public._platform_require_super();
  PERFORM public._platform_days(_days);
  _start := _today - (_days - 1);
  _prev := _start - _days;
  SELECT count(DISTINCT buyer_id) FILTER (WHERE sent_day >= _start) >= _min,
         count(DISTINCT buyer_id) FILTER (WHERE sent_day < _start) >= _min,
         count(DISTINCT seller_id) FILTER (WHERE sent_day >= _start) >= _min,
         count(DISTINCT seller_id) FILTER (WHERE sent_day < _start) >= _min
    INTO _ok, _prev_ok, _sellers_ok, _prev_sellers_ok
  FROM public._platform_orders(_inc) WHERE sent_day BETWEEN _prev AND _today;

  WITH days AS (SELECT d::date AS day FROM generate_series(_prev, _today, interval '1 day') d),
  ord AS (
    SELECT sent_day, count(*) AS orders, count(DISTINCT seller_id) AS sellers
    FROM public._platform_orders(_inc) WHERE sent_day BETWEEN _prev AND _today GROUP BY 1),
  work AS (
    SELECT x.sent_day, count(DISTINCT x.cid) AS companies FROM (
      SELECT sent_day, buyer_id AS cid FROM public._platform_orders(_inc) WHERE sent_day BETWEEN _prev AND _today
      UNION SELECT sent_day, seller_id FROM public._platform_orders(_inc) WHERE sent_day BETWEEN _prev AND _today AND seller_id IS NOT NULL) x
    GROUP BY 1),
  usr AS (
    SELECT (p.created_at AT TIME ZONE 'Europe/Rome')::date AS day, count(*) AS users
    FROM public.profiles p WHERE p.created_at >= (_prev::timestamp AT TIME ZONE 'Europe/Rome') GROUP BY 1),
  vis AS (
    SELECT (e.occurred_at AT TIME ZONE 'Europe/Rome')::date AS day, count(DISTINCT e.visit_id) AS visits
    FROM public.platform_usage_events e
    WHERE e.area = 'aziende' AND e.occurred_at >= (_prev::timestamp AT TIME ZONE 'Europe/Rome') GROUP BY 1)
  SELECT jsonb_agg(jsonb_build_object(
      'day', days.day,
      'orders', CASE WHEN (days.day >= _start AND _ok) OR (days.day < _start AND _prev_ok) THEN coalesce(ord.orders, 0) END,
      'companies', CASE WHEN (days.day >= _start AND _ok) OR (days.day < _start AND _prev_ok) THEN coalesce(work.companies, 0) END,
      'sellers', CASE WHEN (days.day >= _start AND _sellers_ok) OR (days.day < _start AND _prev_sellers_ok) THEN coalesce(ord.sellers, 0) END,
      'users', coalesce(usr.users, 0),
      'visits', coalesce(vis.visits, 0)) ORDER BY days.day)
    INTO _result
  FROM days
  LEFT JOIN ord ON ord.sent_day = days.day
  LEFT JOIN work ON work.sent_day = days.day
  LEFT JOIN usr ON usr.day = days.day
  LEFT JOIN vis ON vis.day = days.day;

  RETURN jsonb_build_object('days', _days, 'ok', _ok, 'previous_ok', _prev_ok,
    'sellers_ok', _sellers_ok, 'previous_sellers_ok', _prev_sellers_ok, 'series', coalesce(_result, '[]'::jsonb));
END $$;

CREATE FUNCTION public.platform_market_products(_days integer, _include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _inc boolean := coalesce(_include_test, false);
  _min integer := public._platform_min_companies();
  _start date; _prev date; _result jsonb;
BEGIN
  PERFORM public._platform_require_super();
  PERFORM public._platform_days(_days);
  _start := _today - (_days - 1);
  _prev := _start - _days;
  WITH base AS (
    SELECT public._platform_norm_name(i.product_name) AS name, lower(btrim(coalesce(i.unit_code, ''))) AS unit,
           i.ordered_quantity AS qty, o.buyer_id, o.sent_day >= _start AS cur
    FROM public.purchase_order_items i
    JOIN public._platform_orders(_inc) o ON o.order_id = i.order_id
    WHERE o.sent_day BETWEEN _prev AND _today),
  g AS (
    SELECT name, unit,
      count(*) FILTER (WHERE cur) AS lines,
      coalesce(sum(qty) FILTER (WHERE cur), 0) AS quantity,
      count(DISTINCT buyer_id) FILTER (WHERE cur) AS companies,
      count(*) FILTER (WHERE NOT cur) AS prev_lines,
      count(DISTINCT buyer_id) FILTER (WHERE NOT cur) AS prev_companies
    FROM base WHERE name IS NOT NULL GROUP BY 1, 2),
  shown AS (SELECT * FROM g WHERE companies >= _min ORDER BY lines DESC, name LIMIT 30)
  SELECT jsonb_build_object(
    'rows', coalesce((SELECT jsonb_agg(jsonb_build_object('name', name, 'unit', unit, 'lines', lines, 'quantity', quantity,
        'companies', companies, 'previous_lines', CASE WHEN prev_companies >= _min THEN prev_lines END) ORDER BY lines DESC, name) FROM shown), '[]'::jsonb),
    'hidden', (SELECT count(*) FROM g WHERE companies < _min AND lines > 0))
  INTO _result;
  RETURN _result;
END $$;

CREATE FUNCTION public.platform_market_prices(_days integer, _include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _inc boolean := coalesce(_include_test, false);
  _min integer := public._platform_min_companies();
  _start date; _prev date; _result jsonb;
BEGIN
  PERFORM public._platform_require_super();
  PERFORM public._platform_days(_days);
  _start := _today - (_days - 1);
  _prev := _start - _days;
  WITH ddt AS (
    SELECT public._platform_norm_name(l ->> 'description') AS name, lower(btrim(coalesce(l ->> 'um', ''))) AS unit,
           public._platform_num(l ->> 'qty') AS qty, public._platform_num(l ->> 'price') AS price,
           d.buyer_company_id AS buyer, d.seller_company_id AS seller, d.doc_date >= _start AS cur
    FROM public.supplier_delivery_documents d
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(d.lines) = 'array' THEN d.lines ELSE '[]'::jsonb END) l
    WHERE d.doc_type = 'ddt' AND d.buyer_company_id IS NOT NULL AND d.doc_date BETWEEN _prev AND _today
      AND (_inc OR NOT EXISTS (SELECT 1 FROM public.platform_test_companies t
                               WHERE t.company_id = d.buyer_company_id OR t.company_id = d.seller_company_id))),
  g AS (
    SELECT name, unit,
      sum(price * qty) FILTER (WHERE cur) / NULLIF(sum(qty) FILTER (WHERE cur), 0) AS price,
      count(DISTINCT buyer) FILTER (WHERE cur) AS companies,
      count(DISTINCT seller) FILTER (WHERE cur) AS sellers,
      sum(price * qty) FILTER (WHERE NOT cur) / NULLIF(sum(qty) FILTER (WHERE NOT cur), 0) AS prev_price,
      count(DISTINCT buyer) FILTER (WHERE NOT cur) AS prev_companies
    FROM ddt WHERE name IS NOT NULL AND qty > 0 AND price > 0 GROUP BY 1, 2),
  ord AS (
    SELECT public._platform_norm_name(i.product_name) AS name,
           lower(btrim(coalesce(i.price_unit_code, i.unit_code, ''))) AS unit,
           avg(i.unit_cost) AS price, count(DISTINCT o.buyer_id) AS companies
    FROM public.purchase_order_items i
    JOIN public._platform_orders(_inc) o ON o.order_id = i.order_id
    WHERE o.sent_day BETWEEN _start AND _today AND i.unit_cost > 0
    GROUP BY 1, 2),
  shown AS (SELECT * FROM g WHERE companies >= _min AND price IS NOT NULL ORDER BY companies DESC, name LIMIT 50)
  SELECT jsonb_build_object(
    'rows', coalesce((SELECT jsonb_agg(jsonb_build_object('name', s.name, 'unit', s.unit, 'price', round(s.price, 2),
        'previous', CASE WHEN s.prev_companies >= _min THEN round(s.prev_price, 2) END,
        'companies', s.companies, 'few_sellers', s.sellers < 3,
        'ordered', (SELECT round(o.price, 2) FROM ord o WHERE o.name = s.name AND o.unit = s.unit AND o.companies >= _min))
        ORDER BY s.companies DESC, s.name) FROM shown s), '[]'::jsonb),
    'hidden', (SELECT count(*) FROM g WHERE companies < _min AND companies > 0))
  INTO _result;
  RETURN _result;
END $$;

CREATE FUNCTION public.platform_market_zones(_days integer, _include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _inc boolean := coalesce(_include_test, false);
  _min integer := public._platform_min_companies();
  _start date; _prev date; _result jsonb;
BEGIN
  PERFORM public._platform_require_super();
  PERFORM public._platform_days(_days);
  _start := _today - (_days - 1);
  _prev := _start - _days;
  WITH base AS (
    SELECT upper(coalesce(NULLIF(btrim(c.delivery_province), ''), NULLIF(btrim(c.province), ''))) AS zone,
           o.buyer_id, o.sent_day >= _start AS cur
    FROM public._platform_orders(_inc) o JOIN public.companies c ON c.id = o.buyer_id
    WHERE o.sent_day BETWEEN _prev AND _today),
  g AS (
    SELECT zone, count(*) FILTER (WHERE cur) AS orders, count(DISTINCT buyer_id) FILTER (WHERE cur) AS companies,
           count(*) FILTER (WHERE NOT cur) AS prev_orders, count(DISTINCT buyer_id) FILTER (WHERE NOT cur) AS prev_companies
    FROM base GROUP BY 1)
  SELECT jsonb_build_object(
    'rows', coalesce((SELECT jsonb_agg(jsonb_build_object('zone', zone, 'orders', orders, 'companies', companies,
        'previous_orders', CASE WHEN prev_companies >= _min THEN prev_orders END) ORDER BY orders DESC, zone)
        FROM g WHERE zone IS NOT NULL AND companies >= _min), '[]'::jsonb),
    'hidden', (SELECT count(*) FROM g WHERE orders > 0 AND (zone IS NULL OR companies < _min)))
  INTO _result;
  RETURN _result;
END $$;

CREATE FUNCTION public.platform_market_sellers(_days integer, _include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _inc boolean := coalesce(_include_test, false);
  _min integer := public._platform_min_companies();
  _start date;
  _labels text[] := ARRAY['Pochi ordini (1–5 al mese)', 'Attività media (6–20 al mese)', 'Molto attivi (oltre 20 al mese)'];
  _counts integer[];
  _small integer; _first integer; _n integer; _total integer;
  _bands jsonb := '[]'::jsonb;
BEGIN
  PERFORM public._platform_require_super();
  PERFORM public._platform_days(_days);
  _start := _today - (_days - 1);
  WITH s AS (
    SELECT seller_id, count(*) * 30.0 / _days AS rate
    FROM public._platform_orders(_inc)
    WHERE seller_id IS NOT NULL AND sent_day BETWEEN _start AND _today GROUP BY 1)
  SELECT ARRAY[count(*) FILTER (WHERE rate <= 5), count(*) FILTER (WHERE rate > 5 AND rate <= 20), count(*) FILTER (WHERE rate > 20)]::integer[]
    INTO _counts FROM s;
  _total := _counts[1] + _counts[2] + _counts[3];
  IF _total < _min THEN
    RETURN jsonb_build_object('total', NULL, 'bands', '[]'::jsonb);
  END IF;
  LOOP
    _n := array_length(_counts, 1);
    _small := NULL;
    FOR i IN 1.._n LOOP
      IF _counts[i] < _min THEN _small := i; EXIT; END IF;
    END LOOP;
    EXIT WHEN _small IS NULL OR _n < 2;
    _first := CASE WHEN _small = 1 THEN 1 ELSE _small - 1 END;
    _labels := _labels[1:_first - 1] || ARRAY[_labels[_first] || ' + ' || _labels[_first + 1]] || _labels[_first + 2:_n];
    _counts := _counts[1:_first - 1] || ARRAY[_counts[_first] + _counts[_first + 1]] || _counts[_first + 2:_n];
  END LOOP;
  FOR i IN 1..array_length(_counts, 1) LOOP
    _bands := _bands || jsonb_build_object('label', _labels[i], 'sellers', _counts[i]);
  END LOOP;
  RETURN jsonb_build_object('total', _total, 'bands', _bands);
END $$;

CREATE FUNCTION public.platform_recent_orders(_limit integer DEFAULT 50, _include_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _result jsonb;
BEGIN
  PERFORM public._platform_require_super();
  SELECT coalesce(jsonb_agg(jsonb_build_object('sent_at', x.sent_at, 'buyer', x.buyer, 'seller', x.seller) ORDER BY x.sent_at DESC), '[]'::jsonb)
    INTO _result
  FROM (
    SELECT o.sent_at, b.legal_name AS buyer, coalesce(s.legal_name, sr.legal_name) AS seller
    FROM public._platform_orders(coalesce(_include_test, false)) o
    JOIN public.companies b ON b.id = o.buyer_id
    LEFT JOIN public.companies s ON s.id = o.seller_id
    LEFT JOIN public.supplier_records sr ON sr.id = o.supplier_record_id
    ORDER BY o.sent_at DESC
    LIMIT least(greatest(coalesce(_limit, 50), 1), 200)) x;
  RETURN _result;
END $$;

REVOKE ALL ON FUNCTION public._platform_min_companies(), public._platform_norm_name(text), public._platform_num(text),
  public._platform_days(integer), public._platform_require_super(), public._platform_orders(boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.platform_home_todo(), public.platform_home_today(boolean), public.platform_activity_series(integer, boolean),
  public.platform_market_products(integer, boolean), public.platform_market_prices(integer, boolean), public.platform_market_zones(integer, boolean),
  public.platform_market_sellers(integer, boolean), public.platform_recent_orders(integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_home_todo(), public.platform_home_today(boolean), public.platform_activity_series(integer, boolean),
  public.platform_market_products(integer, boolean), public.platform_market_prices(integer, boolean), public.platform_market_zones(integer, boolean),
  public.platform_market_sellers(integer, boolean), public.platform_recent_orders(integer, boolean) TO authenticated;