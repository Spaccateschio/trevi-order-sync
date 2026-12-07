-- Home: grafici facoltativi degli ultimi 7 giorni. Solo letture: nessuna tabella, nessuna scrittura su dati operativi.

-- Blocchi visibili: gli otto di prima, invariati, più i due grafici.
CREATE OR REPLACE FUNCTION public.home_visible_blocks(_company_id uuid)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH me AS (
    SELECT coalesce(bool_or(r.role = 'amministratore'), false) AS a,
           coalesce(bool_or(r.role = 'operatore'), false) AS o,
           coalesce(bool_or(r.role = 'trasportatore'), false) AS t
      FROM public.company_members m
      JOIN public.company_member_roles r ON r.member_id = m.id
     WHERE m.company_id = _company_id AND m.user_id = auth.uid() AND m.status = 'attivo'
  ), co AS (
    SELECT c.can_sell, c.can_buy FROM public.companies c WHERE c.id = _company_id
  )
  SELECT coalesce((
    SELECT array_agg(b.k ORDER BY b.n) FILTER (WHERE b.ok)
      FROM me, co, LATERAL (VALUES
        (1, 'operations', co.can_sell AND (me.a OR me.o)),
        (2, 'deliveries', co.can_sell AND (me.a OR me.t)),
        (3, 'economy', co.can_sell AND public.can_see_amounts(_company_id)),
        (4, 'topProduct', co.can_sell AND (me.a OR me.o)),
        (5, 'alerts', co.can_sell AND (me.a OR me.o)),
        (6, 'hoppers', co.can_sell AND (me.a OR me.o)),
        (7, 'shopping', co.can_buy AND (me.a OR me.o)),
        (8, 'cash', me.a),
        (9, 'salesChart', co.can_sell AND public.can_see_amounts(_company_id)),
        (10, 'deliveriesChart', co.can_sell AND (me.a OR me.o OR me.t))) AS b(n, k, ok)), '{}'::text[]);
$$;
REVOKE ALL ON FUNCTION public.home_visible_blocks(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_visible_blocks(uuid) TO authenticated, service_role;

-- Preferenze: le due sezioni dei grafici entrano solo se il blocco è permesso; «shown» accende le sezioni che partono nascoste.
CREATE OR REPLACE FUNCTION public._home_clean_layout(_company_id uuid, _layout jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE b text[] := public.home_visible_blocks(_company_id); s text[]; i text[];
BEGIN
  s := ARRAY['attivita', 'aree']
    || CASE WHEN b && ARRAY['operations', 'deliveries'] THEN ARRAY['operativa'] ELSE '{}'::text[] END
    || CASE WHEN b && ARRAY['economy', 'cash'] THEN ARRAY['economico'] ELSE '{}'::text[] END
    || CASE WHEN 'topProduct' = ANY(b) THEN ARRAY['venduto'] ELSE '{}'::text[] END
    || CASE WHEN 'alerts' = ANY(b) THEN ARRAY['attenzione'] ELSE '{}'::text[] END
    || CASE WHEN 'salesChart' = ANY(b) THEN ARRAY['graficoVenduto'] ELSE '{}'::text[] END
    || CASE WHEN 'deliveriesChart' = ANY(b) THEN ARRAY['graficoConsegne'] ELSE '{}'::text[] END;
  i := CASE WHEN 'operations' = ANY(b) THEN ARRAY['toPrepare', 'inProgress', 'ready'] ELSE '{}'::text[] END
    || CASE WHEN 'deliveries' = ANY(b) THEN ARRAY['deliveries'] ELSE '{}'::text[] END;
  RETURN jsonb_build_object(
    'order', public._home_pick(_layout->'order', s),
    'hidden', public._home_pick(_layout->'hidden', s),
    'shown', public._home_pick(_layout->'shown', s),
    'hiddenIndicators', public._home_pick(_layout->'hiddenIndicators', i),
    'activities', CASE WHEN jsonb_typeof(_layout->'activities') = 'array' THEN coalesce((
        SELECT jsonb_agg(to_jsonb(x.v) ORDER BY x.o) FROM (
          SELECT t.v, min(t.o) AS o FROM jsonb_array_elements_text(_layout->'activities') WITH ORDINALITY t(v, o)
           WHERE t.v ~ '^[a-z]+\.[a-z-]+$' GROUP BY t.v ORDER BY min(t.o) LIMIT 8) x), '[]'::jsonb) END);
END $$;
REVOKE ALL ON FUNCTION public._home_clean_layout(uuid, jsonb) FROM PUBLIC, anon, authenticated;

-- Ultimi 7 giorni (ora di Roma): DDT consegnati per giorno e somma delle loro righe.
-- Solo i DDT di cui Trevi Incassi ha comunicato la consegna; l'importo non esce dal database senza il blocco salesChart.
CREATE FUNCTION public.home_week_charts(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; v_sales boolean; v_del boolean; v_days jsonb;
BEGIN
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;
  b := public.home_visible_blocks(c);
  v_sales := 'salesChart' = ANY(b);
  v_del := 'deliveriesChart' = ANY(b);
  IF NOT (v_sales OR v_del) THEN RETURN NULL; END IF;

  SELECT jsonb_agg(jsonb_build_object('day', g.d::date,
           'delivered', CASE WHEN v_del THEN coalesce(x.n, 0) END,
           'amount', CASE WHEN v_sales THEN coalesce(x.a, 0) END) ORDER BY g.d)
    INTO v_days
    FROM generate_series(v_day - 6, v_day, interval '1 day') g(d)
    LEFT JOIN (
      SELECT (sd.consegna_at AT TIME ZONE 'Europe/Rome')::date AS d, count(*) AS n, sum(lt.t) AS a
        FROM public.supplier_delivery_documents sd
        LEFT JOIN LATERAL (
          SELECT sum((e.x->>'total')::numeric) AS t
            FROM jsonb_array_elements(CASE WHEN jsonb_typeof(sd.lines) = 'array' THEN sd.lines ELSE '[]'::jsonb END) e(x)
           WHERE jsonb_typeof(e.x->'total') = 'number') lt ON true
       WHERE sd.seller_company_id = c AND sd.doc_type = 'ddt' AND sd.consegna_stato = 'consegnato'
         AND (sd.consegna_at AT TIME ZONE 'Europe/Rome')::date BETWEEN v_day - 6 AND v_day
       GROUP BY 1) x ON x.d = g.d::date;

  RETURN jsonb_build_object('sales', v_sales, 'deliveries', v_del, 'days', coalesce(v_days, '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.home_week_charts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_week_charts(uuid) TO authenticated, service_role;