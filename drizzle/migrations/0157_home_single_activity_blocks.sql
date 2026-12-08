CREATE OR REPLACE FUNCTION public._home_clean_layout(_company_id uuid, _layout jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE b text[] := public.home_visible_blocks(_company_id); s text[]; i text[]; a text[];
BEGIN
  i := CASE WHEN 'operations' = ANY(b) THEN ARRAY['toPrepare', 'inProgress', 'ready'] ELSE '{}'::text[] END
    || CASE WHEN 'deliveries' = ANY(b) THEN ARRAY['deliveries'] ELSE '{}'::text[] END;
  s := ARRAY['attivita', 'aree']
    || CASE WHEN b && ARRAY['operations', 'deliveries'] THEN ARRAY['operativa'] ELSE '{}'::text[] END
    || CASE WHEN b && ARRAY['economy', 'cash'] THEN ARRAY['economico'] ELSE '{}'::text[] END
    || CASE WHEN 'topProduct' = ANY(b) THEN ARRAY['venduto'] ELSE '{}'::text[] END
    || CASE WHEN 'alerts' = ANY(b) THEN ARRAY['attenzione'] ELSE '{}'::text[] END
    || CASE WHEN 'salesChart' = ANY(b) THEN ARRAY['graficoVenduto'] ELSE '{}'::text[] END
    || CASE WHEN 'deliveriesChart' = ANY(b) THEN ARRAY['graficoConsegne'] ELSE '{}'::text[] END
    || i;
  -- Le chiavi activity: modulo sono soltanto preferenze di presentazione; la schermata le filtra sulle pagine autorizzate.
  SELECT coalesce(array_agg(x.v), '{}'::text[]) INTO a FROM (
    SELECT DISTINCT t.v
      FROM jsonb_array_elements_text(
        (CASE WHEN jsonb_typeof(_layout->'order') = 'array' THEN _layout->'order' ELSE '[]'::jsonb END)
        || (CASE WHEN jsonb_typeof(_layout->'hidden') = 'array' THEN _layout->'hidden' ELSE '[]'::jsonb END)
      ) AS t(v)
     WHERE t.v ~ '^activity:[a-z]+\.[a-z-]+$'
  ) x;
  RETURN jsonb_build_object(
    'order', public._home_pick(_layout->'order', s || a),
    'hidden', public._home_pick(_layout->'hidden', s || a),
    'shown', public._home_pick(_layout->'shown', s),
    'hiddenIndicators', public._home_pick(_layout->'hiddenIndicators', i),
    'shownIndicators', public._home_pick(_layout->'shownIndicators', i),
    'activities', CASE WHEN jsonb_typeof(_layout->'activities') = 'array' THEN coalesce((
        SELECT jsonb_agg(to_jsonb(x.v) ORDER BY x.o) FROM (
          SELECT t.v, min(t.o) AS o FROM jsonb_array_elements_text(_layout->'activities') WITH ORDINALITY t(v, o)
           WHERE t.v ~ '^[a-z]+\.[a-z-]+$' GROUP BY t.v ORDER BY min(t.o) LIMIT 16) x), '[]'::jsonb) END);
END $$;
REVOKE ALL ON FUNCTION public._home_clean_layout(uuid, jsonb) FROM PUBLIC, anon, authenticated;