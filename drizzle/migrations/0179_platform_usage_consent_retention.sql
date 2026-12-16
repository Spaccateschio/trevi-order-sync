ALTER TABLE public.platform_usage_events
  ADD COLUMN role text CHECK (role IS NULL OR role IN ('amministratore', 'operatore', 'trasportatore')),
  ADD COLUMN company_kind text CHECK (company_kind IS NULL OR company_kind IN ('compra', 'vende', 'compra_vende'));

CREATE OR REPLACE FUNCTION public.record_platform_usage_event(_event_type text, _page_key text, _element_key text, _device text, _visit_id uuid, _metric_value numeric DEFAULT NULL::numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _area text;
  _members integer;
  _member_id uuid;
  _company_id uuid;
  _role text;
  _kind text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticazione richiesta';
  END IF;
  _element_key := NULLIF(_element_key, '');
  IF _event_type NOT IN ('page_view', 'click', 'page_load', 'page_engagement', 'error') THEN
    RAISE EXCEPTION 'Tipo evento non valido';
  END IF;
  IF _page_key NOT IN (
    'lista-spesa', 'ordini-clienti', 'inventario', 'prodotti', 'preparazione', 'catalogo',
    'piattaforma-pannello', 'piattaforma-aziende', 'piattaforma-utenti', 'piattaforma-registro',
    'piattaforma-statistiche'
  ) THEN
    RAISE EXCEPTION 'Pagina non valida';
  END IF;
  IF _device NOT IN ('smartphone', 'computer') THEN
    RAISE EXCEPTION 'Dispositivo non valido';
  END IF;
  IF _visit_id IS NULL THEN
    RAISE EXCEPTION 'Visita non valida';
  END IF;
  IF _event_type = 'click' AND (_element_key IS NULL OR _element_key !~ '^[a-z0-9][a-z0-9-]{0,79}$') THEN
    RAISE EXCEPTION 'Comando non valido';
  END IF;
  IF _event_type <> 'click' AND _element_key IS NOT NULL THEN
    RAISE EXCEPTION 'Comando non ammesso per questo evento';
  END IF;
  IF _event_type IN ('page_load', 'page_engagement') AND (_metric_value IS NULL OR _metric_value < 0 OR _metric_value > 86400000) THEN
    RAISE EXCEPTION 'Durata non valida';
  END IF;
  IF _event_type NOT IN ('page_load', 'page_engagement') AND _metric_value IS NOT NULL THEN
    RAISE EXCEPTION 'Durata non ammessa per questo evento';
  END IF;

  -- Senza consenso alla versione corrente del testo non si registra nulla (uscita prima di ogni scrittura).
  IF NOT EXISTS (
    SELECT 1 FROM public.platform_consents c
    WHERE c.user_id = auth.uid() AND c.text_version = public._platform_consent_version()
  ) THEN
    RETURN;
  END IF;

  _area := CASE WHEN _page_key LIKE 'piattaforma-%' THEN 'piattaforma' ELSE 'aziende' END;

  -- Ruolo e tipo azienda solo quando l'utente appartiene a una sola azienda: mai l'utente o l'azienda.
  IF _area = 'aziende' THEN
    SELECT count(*) INTO _members FROM public.company_members m WHERE m.user_id = auth.uid() AND m.status = 'attivo';
    IF _members = 1 THEN
      SELECT m.id, m.company_id INTO _member_id, _company_id
      FROM public.company_members m WHERE m.user_id = auth.uid() AND m.status = 'attivo' LIMIT 1;
      SELECT r.role::text INTO _role FROM public.company_member_roles r
      WHERE r.member_id = _member_id AND r.role::text IN ('amministratore', 'operatore', 'trasportatore')
      ORDER BY CASE r.role::text WHEN 'amministratore' THEN 1 WHEN 'operatore' THEN 2 ELSE 3 END LIMIT 1;
      SELECT CASE WHEN c.can_buy AND c.can_sell THEN 'compra_vende' WHEN c.can_sell THEN 'vende' WHEN c.can_buy THEN 'compra' END
        INTO _kind FROM public.companies c WHERE c.id = _company_id;
    END IF;
  END IF;

  INSERT INTO public.platform_usage_events (
    event_type, page_key, element_key, area, device, visit_id, metric_value, role, company_kind
  ) VALUES (
    _event_type, _page_key, _element_key, _area, _device, _visit_id, _metric_value, _role, _kind
  );
END;
$function$;

CREATE FUNCTION public.platform_market_usage(_days integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Europe/Rome')::date;
  _start timestamptz; _prev timestamptz; _min integer := public._platform_min_companies();
  _result jsonb;
BEGIN
  PERFORM public._platform_require_super();
  PERFORM public._platform_days(_days);
  _start := ((_today - (_days - 1))::timestamp AT TIME ZONE 'Europe/Rome');
  _prev := _start - _days * interval '1 day';
  WITH ev AS (
    SELECT * FROM public.platform_usage_events e WHERE e.area = 'aziende' AND e.occurred_at >= _start),
  total AS (SELECT count(DISTINCT visit_id) AS visits FROM ev),
  last_page AS (
    SELECT DISTINCT ON (visit_id) visit_id, page_key FROM ev WHERE event_type = 'page_view' ORDER BY visit_id, occurred_at DESC),
  pages AS (
    SELECT page_key,
      count(*) FILTER (WHERE event_type = 'page_view') AS views,
      coalesce(sum(metric_value) FILTER (WHERE event_type = 'page_engagement'), 0) AS active_ms
    FROM ev GROUP BY 1),
  visit_roles AS (SELECT visit_id, max(role) AS role, max(company_kind) AS kind FROM ev GROUP BY 1),
  roles AS (
    SELECT CASE WHEN n >= _min THEN role ELSE 'altri' END AS role, sum(n) AS visits
    FROM (SELECT coalesce(role, 'non_indicato') AS role, count(*) AS n FROM visit_roles GROUP BY 1) x GROUP BY 1),
  kinds AS (
    SELECT CASE WHEN n >= _min THEN kind ELSE 'altri' END AS kind, sum(n) AS visits
    FROM (SELECT coalesce(kind, 'non_indicato') AS kind, count(*) AS n FROM visit_roles GROUP BY 1) x GROUP BY 1)
  SELECT jsonb_build_object(
    'visits', (SELECT visits FROM total),
    'previous_visits', (SELECT count(DISTINCT e.visit_id) FROM public.platform_usage_events e
                         WHERE e.area = 'aziende' AND e.occurred_at >= _prev AND e.occurred_at < _start),
    'pages', coalesce((SELECT jsonb_agg(jsonb_build_object('page_key', p.page_key, 'views', p.views,
        'seconds', CASE WHEN p.views > 0 THEN round(p.active_ms / 1000.0 / p.views) ELSE 0 END,
        'exit_percent', CASE WHEN (SELECT visits FROM total) > 0
          THEN round(100.0 * (SELECT count(*) FROM last_page l WHERE l.page_key = p.page_key) / (SELECT visits FROM total)) ELSE 0 END)
        ORDER BY p.views DESC, p.page_key) FROM pages p WHERE p.views > 0), '[]'::jsonb),
    'roles', coalesce((SELECT jsonb_agg(jsonb_build_object('role', role, 'visits', visits) ORDER BY visits DESC) FROM roles), '[]'::jsonb),
    'kinds', coalesce((SELECT jsonb_agg(jsonb_build_object('kind', kind, 'visits', visits) ORDER BY visits DESC) FROM kinds), '[]'::jsonb),
    'collection_started_at', (SELECT min(occurred_at) FROM public.platform_usage_events))
  INTO _result;
  RETURN _result;
END $$;
REVOKE ALL ON FUNCTION public.platform_market_usage(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_market_usage(integer) TO authenticated;

CREATE FUNCTION public.purge_platform_usage_events() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _deleted integer;
BEGIN
  DELETE FROM public.platform_usage_events WHERE occurred_at < now() - interval '13 months';
  GET DIAGNOSTICS _deleted = ROW_COUNT;
  RETURN _deleted;
END $$;
REVOKE ALL ON FUNCTION public.purge_platform_usage_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_platform_usage_events() TO service_role;

SELECT cron.schedule('purge-platform-usage-events', '14 2 * * *', $$SELECT public.purge_platform_usage_events();$$);