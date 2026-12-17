-- Dashboard amministratore: stesse chiavi di prima più dailyByCompany, lists, inventories e recent (solo lettura, solo aziende amministrate dal chiamante).
CREATE OR REPLACE FUNCTION public.admin_companies_summary(_from date, _to date, _company_ids uuid[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _adm uuid[];
  _sel uuid[];
  _sell uuid[];
  _result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
  IF _from IS NULL OR _to IS NULL OR _to < _from OR _to - _from > 1100 THEN RAISE EXCEPTION 'Periodo non valido'; END IF;

  SELECT coalesce(array_agg(c.id), '{}') INTO _adm FROM public.companies c WHERE public.has_company_role(c.id, 'amministratore'::public.app_role);
  SELECT coalesce(array_agg(x), '{}') INTO _sel FROM unnest(_adm) x WHERE _company_ids IS NULL OR x = ANY(_company_ids);
  SELECT coalesce(array_agg(c.id), '{}') INTO _sell FROM public.companies c WHERE c.id = ANY(_sel) AND c.can_sell;

  WITH bought AS (
    SELECT d.id, d.buyer_company_id AS company_id, d.seller_company_id, d.doc_date,
           nullif(btrim(coalesce(l->>'code', '')), '') AS code,
           nullif(btrim(coalesce(l->>'description', '')), '') AS description,
           lower(nullif(btrim(coalesce(l->>'um', '')), '')) AS um,
           CASE WHEN jsonb_typeof(l->'qty') = 'number' THEN (l->>'qty')::numeric END AS qty,
           CASE WHEN jsonb_typeof(l->'price') = 'number' THEN (l->>'price')::numeric END AS price,
           CASE WHEN jsonb_typeof(l->'total') = 'number' THEN (l->>'total')::numeric
                WHEN jsonb_typeof(l->'qty') = 'number' AND jsonb_typeof(l->'price') = 'number' THEN round((l->>'qty')::numeric * (l->>'price')::numeric, 2) END AS total
    FROM public.supplier_delivery_documents d
    LEFT JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(d.lines) = 'array' THEN d.lines ELSE '[]'::jsonb END) l ON true
    WHERE d.buyer_company_id = ANY(_sel) AND d.doc_date BETWEEN _from AND _to
  ), sold AS (
    SELECT d.id, d.doc_date,
           nullif(btrim(coalesce(l->>'code', '')), '') AS code,
           nullif(btrim(coalesce(l->>'description', '')), '') AS description,
           lower(nullif(btrim(coalesce(l->>'um', '')), '')) AS um,
           CASE WHEN jsonb_typeof(l->'qty') = 'number' THEN (l->>'qty')::numeric END AS qty,
           CASE WHEN jsonb_typeof(l->'total') = 'number' THEN (l->>'total')::numeric
                WHEN jsonb_typeof(l->'qty') = 'number' AND jsonb_typeof(l->'price') = 'number' THEN round((l->>'qty')::numeric * (l->>'price')::numeric, 2) END AS total
    FROM public.supplier_delivery_documents d
    JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(d.lines) = 'array' THEN d.lines ELSE '[]'::jsonb END) l ON true
    WHERE d.seller_company_id = ANY(_sell) AND d.doc_date BETWEEN _from AND _to
  ), top_bought AS (
    SELECT b.code, b.um, b.seller_company_id,
           (array_agg(b.description ORDER BY b.doc_date DESC))[1] AS description,
           sum(b.qty) AS qty, sum(b.total) AS total,
           (array_agg(b.price ORDER BY b.doc_date DESC, b.id) FILTER (WHERE b.price IS NOT NULL))[1] AS last_price,
           CASE WHEN sum(b.qty) FILTER (WHERE b.total IS NOT NULL) > 0
                THEN round(sum(b.total) / sum(b.qty) FILTER (WHERE b.total IS NOT NULL), 4) END AS avg_price
    FROM bought b WHERE b.code IS NOT NULL AND b.qty IS NOT NULL
    GROUP BY b.code, b.um, b.seller_company_id
    ORDER BY sum(b.total) DESC NULLS LAST, sum(b.qty) DESC LIMIT 10
  ), top_sold AS (
    SELECT s.code, s.um, (array_agg(s.description ORDER BY s.doc_date DESC))[1] AS description,
           sum(s.qty) AS qty, sum(s.total) AS total
    FROM sold s WHERE s.code IS NOT NULL AND s.qty IS NOT NULL
    GROUP BY s.code, s.um
    ORDER BY sum(s.total) DESC NULLS LAST, sum(s.qty) DESC LIMIT 10
  ), contab AS (
    SELECT h.documento_id, h.tipo, h.sottotipo, h.numero, h.anno, h.data, h.totale, h.pagato, h.residuo, h.scadenza,
           h.stato_pagamento, h.fattura, k.buyer_company_id AS company_id, h.seller_company_id
    FROM public.hub_contab_documenti h
    JOIN public._company_contab_codes(_sel) k ON k.seller_company_id = h.seller_company_id AND k.code = lower(btrim(h.customer_code))
    WHERE h.annullato = false AND h.data BETWEEN _from AND _to
  )
  SELECT jsonb_build_object(
    'companies', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.legal_name, 'sells', c.can_sell) ORDER BY c.legal_name), '[]') FROM public.companies c WHERE c.id = ANY(_adm)),
    'selected', to_jsonb(_sel),
    'byCompany', (SELECT coalesce(jsonb_agg(jsonb_build_object('companyId', x.company_id, 'total', x.total, 'documents', x.documents)), '[]')
                  FROM (SELECT company_id, sum(total) AS total, count(DISTINCT id) AS documents FROM bought GROUP BY 1) x),
    'daily', (SELECT coalesce(jsonb_agg(jsonb_build_object('day', x.doc_date, 'total', x.total, 'documents', x.documents) ORDER BY x.doc_date), '[]')
              FROM (SELECT doc_date, sum(total) AS total, count(DISTINCT id) AS documents FROM bought GROUP BY 1) x),
    'topBought', (SELECT coalesce(jsonb_agg(jsonb_build_object('code', t.code, 'description', t.description, 'unit', t.um, 'quantity', t.qty, 'total', t.total,
                    'lastPrice', t.last_price, 'averagePrice', t.avg_price, 'supplier', s.legal_name)), '[]')
                  FROM top_bought t LEFT JOIN public.companies s ON s.id = t.seller_company_id),
    'sells', cardinality(_sell) > 0,
    'topSold', (SELECT coalesce(jsonb_agg(jsonb_build_object('code', t.code, 'description', t.description, 'unit', t.um, 'quantity', t.qty, 'total', t.total)), '[]') FROM top_sold t),
    'documents', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.documento_id, 'type', x.tipo, 'subtype', x.sottotipo, 'number', x.numero, 'year', x.anno, 'date', x.data,
                    'total', x.totale, 'paid', x.pagato, 'residual', x.residuo, 'dueDate', x.scadenza, 'paymentState', x.stato_pagamento, 'invoice', x.fattura,
                    'companyId', x.company_id, 'supplier', x.seller_name) ORDER BY x.data DESC, x.numero DESC), '[]')
                  FROM (SELECT c.*, s.legal_name AS seller_name FROM contab c LEFT JOIN public.companies s ON s.id = c.seller_company_id ORDER BY c.data DESC, c.numero DESC LIMIT 500) x),
    'documentTotals', (SELECT jsonb_build_object('count', count(*), 'total', sum(totale), 'residual', sum(residuo)) FROM contab),
    'orders', (SELECT count(*) FROM public.purchase_orders o WHERE o.company_id = ANY(_sel) AND o.status <> 'bozza'
               AND o.sent_at IS NOT NULL AND (o.sent_at AT TIME ZONE 'Europe/Rome')::date BETWEEN _from AND _to),
    'dailyByCompany', (SELECT coalesce(jsonb_agg(jsonb_build_object('day', x.doc_date, 'companyId', x.company_id, 'total', x.total, 'documents', x.documents) ORDER BY x.doc_date), '[]')
               FROM (SELECT doc_date, company_id, sum(total) AS total, count(DISTINCT id) AS documents FROM bought GROUP BY 1, 2) x),
    'lists', (SELECT coalesce(jsonb_agg(jsonb_build_object('companyId', x.company_id, 'count', x.n)), '[]')
               FROM (SELECT l.company_id, count(*) AS n FROM public.shopping_lists l
                     WHERE l.company_id = ANY(_sel) AND l.confirmed_at IS NOT NULL
                       AND (l.confirmed_at AT TIME ZONE 'Europe/Rome')::date BETWEEN _from AND _to GROUP BY 1) x),
    'inventories', (SELECT coalesce(jsonb_agg(jsonb_build_object('companyId', x.company_id, 'count', x.n)), '[]')
               FROM (SELECT s.company_id, count(*) AS n FROM public.inventory_sessions s
                     WHERE s.company_id = ANY(_sel) AND s.finished_at IS NOT NULL
                       AND (s.finished_at AT TIME ZONE 'Europe/Rome')::date BETWEEN _from AND _to GROUP BY 1) x),
    'recent', (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', r.kind, 'date', r.day, 'companyId', r.company_id, 'number', r.number, 'supplier', r.supplier, 'total', r.total)
                      ORDER BY r.day DESC, r.kind, r.number DESC NULLS LAST), '[]')
               FROM (
                 SELECT * FROM (
                   SELECT 'ddt'::text AS kind, b.doc_date AS day, b.company_id, d.doc_number AS number, s.legal_name AS supplier, b.total
                   FROM (SELECT id, company_id, seller_company_id, doc_date, sum(total) AS total FROM bought GROUP BY 1, 2, 3, 4) b
                   JOIN public.supplier_delivery_documents d ON d.id = b.id
                   LEFT JOIN public.companies s ON s.id = b.seller_company_id
                   UNION ALL
                   SELECT 'fattura', c.data, c.company_id, c.numero, s.legal_name, c.totale
                   FROM contab c LEFT JOIN public.companies s ON s.id = c.seller_company_id WHERE c.tipo = 'I'
                   UNION ALL
                   -- Ordini inviati: solo numero e data, mai importi.
                   SELECT 'ordine', (o.sent_at AT TIME ZONE 'Europe/Rome')::date, o.company_id, o.number, NULL::text, NULL::numeric
                   FROM public.purchase_orders o WHERE o.company_id = ANY(_sel) AND o.status <> 'bozza'
                     AND o.sent_at IS NOT NULL AND (o.sent_at AT TIME ZONE 'Europe/Rome')::date BETWEEN _from AND _to
                 ) u ORDER BY u.day DESC, u.kind, u.number DESC NULLS LAST LIMIT 15
               ) r)
  ) INTO _result;
  RETURN _result;
END;
$$;
