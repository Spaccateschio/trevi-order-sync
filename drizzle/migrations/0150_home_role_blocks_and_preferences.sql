-- Home per ruolo: solo letture, più la tabella delle preferenze personali. Nessuna scrittura su dati operativi.

-- Unica regola dei blocchi della home: qui (e solo qui) si decide chi vede cosa. Punto unico per future regole per persona.
CREATE FUNCTION public.home_visible_blocks(_company_id uuid)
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
        (8, 'cash', me.a)) AS b(n, k, ok)), '{}'::text[]);
$$;
REVOKE ALL ON FUNCTION public.home_visible_blocks(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_visible_blocks(uuid) TO authenticated, service_role;

-- Preferenze personali della home: una riga per persona e azienda.
CREATE TABLE public.user_home_preferences (
  user_id uuid NOT NULL,
  company_id uuid NOT NULL REFERENCES public.companies(id),
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, company_id)
);
CREATE INDEX user_home_preferences_company_idx ON public.user_home_preferences (company_id);
GRANT SELECT ON public.user_home_preferences TO authenticated;
GRANT ALL ON public.user_home_preferences TO service_role;
ALTER TABLE public.user_home_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ognuno legge solo le proprie preferenze della home" ON public.user_home_preferences
  FOR SELECT TO authenticated USING (user_id = auth.uid() AND public.is_company_member(company_id));

CREATE FUNCTION public._home_pick(_value jsonb, _allowed text[])
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce((SELECT jsonb_agg(to_jsonb(s.v) ORDER BY s.o) FROM (
    SELECT t.v, min(t.o) AS o
      FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(_value) = 'array' THEN _value ELSE '[]'::jsonb END) WITH ORDINALITY t(v, o)
     WHERE t.v = ANY(_allowed) GROUP BY t.v) s), '[]'::jsonb);
$$;
REVOKE ALL ON FUNCTION public._home_pick(jsonb, text[]) FROM PUBLIC, anon, authenticated;

-- Le preferenze non possono contenere blocchi non permessi dal ruolo: si ripulisce sia al salvataggio sia alla lettura.
CREATE FUNCTION public._home_clean_layout(_company_id uuid, _layout jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE b text[] := public.home_visible_blocks(_company_id); s text[]; i text[];
BEGIN
  s := ARRAY['attivita', 'aree']
    || CASE WHEN b && ARRAY['operations', 'deliveries'] THEN ARRAY['operativa'] ELSE '{}'::text[] END
    || CASE WHEN b && ARRAY['economy', 'cash'] THEN ARRAY['economico'] ELSE '{}'::text[] END
    || CASE WHEN 'topProduct' = ANY(b) THEN ARRAY['venduto'] ELSE '{}'::text[] END
    || CASE WHEN 'alerts' = ANY(b) THEN ARRAY['attenzione'] ELSE '{}'::text[] END;
  i := CASE WHEN 'operations' = ANY(b) THEN ARRAY['toPrepare', 'inProgress', 'ready'] ELSE '{}'::text[] END
    || CASE WHEN 'deliveries' = ANY(b) THEN ARRAY['deliveries'] ELSE '{}'::text[] END;
  RETURN jsonb_build_object(
    'order', public._home_pick(_layout->'order', s),
    'hidden', public._home_pick(_layout->'hidden', s),
    'hiddenIndicators', public._home_pick(_layout->'hiddenIndicators', i),
    'activities', CASE WHEN jsonb_typeof(_layout->'activities') = 'array' THEN coalesce((
        SELECT jsonb_agg(to_jsonb(x.v) ORDER BY x.o) FROM (
          SELECT t.v, min(t.o) AS o FROM jsonb_array_elements_text(_layout->'activities') WITH ORDINALITY t(v, o)
           WHERE t.v ~ '^[a-z]+\.[a-z-]+$' GROUP BY t.v ORDER BY min(t.o) LIMIT 8) x), '[]'::jsonb) END);
END $$;
REVOKE ALL ON FUNCTION public._home_clean_layout(uuid, jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.save_home_preferences(_member_id uuid, _layout jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v jsonb;
BEGIN
  SELECT m.company_id INTO c FROM public.company_members m
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo';
  IF c IS NULL THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF _layout IS NULL OR jsonb_typeof(_layout) <> 'object' OR length(_layout::text) > 8000 THEN RAISE EXCEPTION 'Preferenze non valide'; END IF;
  v := public._home_clean_layout(c, _layout);
  INSERT INTO public.user_home_preferences (user_id, company_id, layout) VALUES (auth.uid(), c, v)
  ON CONFLICT (user_id, company_id) DO UPDATE SET layout = EXCLUDED.layout, updated_at = now();
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.save_home_preferences(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_home_preferences(uuid, jsonb) TO authenticated, service_role;

-- Periodi della home, in giorni di Roma: settimana da lunedì, mese dal giorno 1.
CREATE FUNCTION public._home_period_range(_period text)
RETURNS TABLE(d_from date, d_to date) LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE _period WHEN 'oggi' THEN d.day WHEN 'ieri' THEN d.day - 1
                      WHEN 'settimana' THEN date_trunc('week', d.day)::date WHEN 'mese' THEN date_trunc('month', d.day)::date END,
         CASE _period WHEN 'ieri' THEN d.day - 1 ELSE d.day END
    FROM (SELECT (now() AT TIME ZONE 'Europe/Rome')::date AS day) d
   WHERE _period IN ('oggi', 'ieri', 'settimana', 'mese');
$$;
REVOKE ALL ON FUNCTION public._home_period_range(text) FROM PUBLIC, anon, authenticated;

-- Classifica dei prodotti per quantità, separata per unità di misura (mai somme tra unità diverse).
CREATE FUNCTION public._home_top_products(_company_id uuid, _from date, _to date, _limit int)
RETURNS TABLE(um text, um_rank int, pos int, code text, name text, qty numeric, val numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH l AS (
    SELECT lower(btrim(e.x->>'code')) AS code, nullif(btrim(e.x->>'description'), '') AS descr,
           coalesce(nullif(btrim(e.x->>'um_normalized'), ''), nullif(btrim(e.x->>'um'), ''), '') AS um,
           CASE WHEN jsonb_typeof(e.x->'qty') = 'number' THEN (e.x->>'qty')::numeric ELSE 0 END AS qty,
           CASE WHEN jsonb_typeof(e.x->'total') = 'number' THEN (e.x->>'total')::numeric
                WHEN jsonb_typeof(e.x->'qty') = 'number' AND jsonb_typeof(e.x->'price') = 'number' THEN (e.x->>'qty')::numeric * (e.x->>'price')::numeric
                ELSE 0 END AS val
      FROM public.supplier_delivery_documents sd, jsonb_array_elements(coalesce(sd.lines, '[]'::jsonb)) e(x)
     WHERE sd.seller_company_id = _company_id AND sd.doc_type = 'ddt' AND sd.doc_date BETWEEN _from AND _to
       AND btrim(coalesce(e.x->>'code', '')) <> ''
  ), u AS (
    SELECT l.um, row_number() OVER (ORDER BY count(*) DESC, l.um) AS rk FROM l WHERE l.qty > 0 GROUP BY l.um
  ), p AS (
    SELECT l.um, l.code, max(l.descr) AS descr, sum(l.qty) AS qty, sum(l.val) AS val,
           row_number() OVER (PARTITION BY l.um ORDER BY sum(l.qty) DESC, max(l.descr)) AS pos
      FROM l GROUP BY l.um, l.code HAVING sum(l.qty) > 0 AND max(l.descr) IS NOT NULL
  )
  SELECT p.um, u.rk::int, p.pos::int, p.code, p.descr, p.qty, p.val FROM p JOIN u ON u.um = p.um WHERE p.pos <= _limit;
$$;
REVOKE ALL ON FUNCTION public._home_top_products(uuid, date, date, int) FROM PUBLIC, anon, authenticated;

-- Riepilogo: il calcolo di prima resta com'è (ora interno); davanti c'è il filtro dei blocchi per ruolo.
ALTER FUNCTION public.home_day_summary(uuid) RENAME TO _home_day_summary_core;
REVOKE ALL ON FUNCTION public._home_day_summary_core(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.home_day_summary(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE j jsonb; c uuid; b text[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; v_rem int; v_linked int;
BEGIN
  j := public._home_day_summary_core(_member_id);
  IF j IS NULL THEN RETURN NULL; END IF;
  SELECT m.company_id INTO c FROM public.company_members m
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo';
  b := public.home_visible_blocks(c);

  IF 'deliveries' = ANY(b) THEN
    SELECT count(*) INTO v_rem FROM public.hub_contab_documenti h
     WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data = v_day AND NOT h.annullato
       AND NOT EXISTS (SELECT 1 FROM public.supplier_delivery_documents s
                        WHERE s.seller_company_id = c AND s.doc_type = 'ddt' AND s.external_id = h.documento_id AND s.consegna_stato = 'consegnato');
    j := j || jsonb_build_object('deliveriesRemaining', v_rem);
  ELSE
    j := j || '{"deliveriesToday": null, "deliveredToday": null, "deliveriesRemaining": null}'::jsonb;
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

-- Dettagli: stessi elenchi di prima (ora interni), consegnati solo per i blocchi visibili.
ALTER FUNCTION public.home_day_detail(uuid, text) RENAME TO _home_day_detail_core;
REVOKE ALL ON FUNCTION public._home_day_detail_core(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.home_day_detail(_member_id uuid, _panel text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; need text; d jsonb; v_rows jsonb;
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

  IF _panel = 'deliveriesRemaining' THEN
    d := public._home_day_detail_core(_member_id, 'deliveriesToday');
    RETURN jsonb_build_object('panel', _panel, 'canSeeAmounts', d->'canSeeAmounts', 'rows', coalesce((
      SELECT jsonb_agg(x.v ORDER BY x.o) FROM jsonb_array_elements(d->'rows') WITH ORDINALITY x(v, o)
       WHERE x.v->>'state' <> 'consegnato'), '[]'::jsonb));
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

-- Blocchi secondari in una sola lettura: andamento del periodo, più venduto, lista della spesa, tramogge, preferenze.
CREATE FUNCTION public.home_secondary(_member_id uuid, _period text DEFAULT 'oggi')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; v_amt boolean; f date; t date; v_inv numeric; v_col numeric; v_top jsonb; v_shop jsonb; v_hop jsonb;
  v_layout jsonb; v_list uuid; v_sells boolean; v_buys boolean;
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
    SELECT s.id INTO v_list FROM public.shopping_lists s
     WHERE s.company_id = c AND s.status = 'aperta' ORDER BY s.created_at DESC LIMIT 1;
    IF v_list IS NOT NULL THEN
      SELECT jsonb_build_object('items', count(*)) INTO v_shop FROM public.shopping_list_items i
       WHERE i.list_id = v_list AND i.excluded_at IS NULL AND i.decided_quantity > 0;
    END IF;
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

-- Elenchi per periodo: fatturato e incassato (per documento su un giorno, per giorno su più giorni) e primi 10 prodotti per U.M.
CREATE FUNCTION public.home_period_detail(_member_id uuid, _panel text, _period text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; v_amt boolean; f date; t date; v_rows jsonb;
BEGIN
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;
  SELECT r.d_from, r.d_to INTO f, t FROM public._home_period_range(_period) r;
  IF f IS NULL THEN RETURN NULL; END IF;
  b := public.home_visible_blocks(c);
  v_amt := public.can_see_amounts(c);

  IF _panel = 'invoiced' AND 'economy' = ANY(b) THEN
    IF f = t THEN
      SELECT jsonb_agg(x.j ORDER BY length(x.n), x.n) INTO v_rows FROM (
        SELECT jsonb_build_object('number', h.numero, 'customer', public._home_customer_name(c, h.customer_code), 'customerCode', h.customer_code,
                 'total', CASE WHEN v_amt THEN h.totale END) AS j, h.numero AS n
          FROM public.hub_contab_documenti h
         WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data = f AND NOT h.annullato) x;
    ELSE
      SELECT jsonb_agg(x.j ORDER BY x.d DESC) INTO v_rows FROM (
        SELECT jsonb_build_object('day', h.data, 'count', count(*), 'total', CASE WHEN v_amt THEN sum(h.totale) END) AS j, h.data AS d
          FROM public.hub_contab_documenti h
         WHERE h.seller_company_id = c AND h.tipo = 'D' AND h.data BETWEEN f AND t AND NOT h.annullato GROUP BY h.data) x;
    END IF;
  ELSIF _panel = 'collected' AND 'economy' = ANY(b) THEN
    IF f = t THEN
      SELECT jsonb_agg(x.j ORDER BY x.k DESC) INTO v_rows FROM (
        SELECT jsonb_build_object('amount', CASE WHEN v_amt THEN p.importo END, 'customer', public._home_customer_name(c, p.customer_code),
                 'customerCode', p.customer_code, 'method', p.metodo, 'at', p.data, 'docNumber', p.documento->>'numero') AS j, p.data AS k
          FROM public.hub_contab_pagamenti p
         WHERE p.seller_company_id = c AND (p.data AT TIME ZONE 'Europe/Rome')::date = f) x;
    ELSE
      SELECT jsonb_agg(x.j ORDER BY x.d DESC) INTO v_rows FROM (
        SELECT jsonb_build_object('day', (p.data AT TIME ZONE 'Europe/Rome')::date, 'count', count(*), 'total', CASE WHEN v_amt THEN sum(p.importo) END) AS j,
               (p.data AT TIME ZONE 'Europe/Rome')::date AS d
          FROM public.hub_contab_pagamenti p
         WHERE p.seller_company_id = c AND (p.data AT TIME ZONE 'Europe/Rome')::date BETWEEN f AND t GROUP BY 2) x;
    END IF;
  ELSIF _panel = 'topProducts' AND 'topProduct' = ANY(b) THEN
    SELECT jsonb_agg(jsonb_build_object('um', x.um, 'pos', x.pos, 'code', x.code, 'name', x.name, 'qty', x.qty,
             'value', CASE WHEN v_amt THEN x.val END) ORDER BY x.um_rank, x.pos) INTO v_rows
      FROM public._home_top_products(c, f, t, 10) x;
  ELSE
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object('panel', _panel, 'period', _period, 'from', f, 'to', t, 'byDay', f <> t,
    'canSeeAmounts', v_amt, 'rows', coalesce(v_rows, '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.home_period_detail(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_period_detail(uuid, text, text) TO authenticated, service_role;