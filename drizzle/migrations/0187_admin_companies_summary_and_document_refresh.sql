CREATE TABLE public.hub_document_refresh_state (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id),
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  last_outcome text,
  last_new_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.hub_document_refresh_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hub_document_refresh_state FROM anon, authenticated;
GRANT SELECT ON public.hub_document_refresh_state TO authenticated;
CREATE POLICY hub_document_refresh_state_read_member ON public.hub_document_refresh_state
  FOR SELECT TO authenticated USING (public.is_company_member(company_id));

CREATE OR REPLACE FUNCTION public._company_contab_codes(_company_ids uuid[])
RETURNS TABLE(seller_company_id uuid, buyer_company_id uuid, code text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH coded AS (
    SELECT r.seller_company_id, r.buyer_company_id, lower(btrim(cr.internal_reference)) AS code
    FROM public.supplier_customer_relations r
    JOIN public.customer_records cr ON cr.id = r.customer_record_id
    WHERE r.status = 'attivo' AND btrim(coalesce(cr.internal_reference, '')) <> ''
  ), uniq AS (
    SELECT c.seller_company_id, c.code FROM coded c GROUP BY 1, 2 HAVING count(DISTINCT c.buyer_company_id) = 1
  )
  SELECT DISTINCT c.seller_company_id, c.buyer_company_id, c.code FROM coded c
  JOIN uniq u ON u.seller_company_id = c.seller_company_id AND u.code = c.code
  WHERE c.buyer_company_id = ANY(_company_ids)
$$;
REVOKE ALL ON FUNCTION public._company_contab_codes(uuid[]) FROM PUBLIC, anon, authenticated;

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
           CASE WHEN jsonb_typeof(l->'total') = 'number' THEN (l->>'total')::numeric END AS total
    FROM public.supplier_delivery_documents d
    LEFT JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(d.lines) = 'array' THEN d.lines ELSE '[]'::jsonb END) l ON true
    WHERE d.buyer_company_id = ANY(_sel) AND d.doc_date BETWEEN _from AND _to
  ), sold AS (
    SELECT d.id, d.doc_date,
           nullif(btrim(coalesce(l->>'code', '')), '') AS code,
           nullif(btrim(coalesce(l->>'description', '')), '') AS description,
           lower(nullif(btrim(coalesce(l->>'um', '')), '')) AS um,
           CASE WHEN jsonb_typeof(l->'qty') = 'number' THEN (l->>'qty')::numeric END AS qty,
           CASE WHEN jsonb_typeof(l->'total') = 'number' THEN (l->>'total')::numeric END AS total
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
               AND o.sent_at IS NOT NULL AND (o.sent_at AT TIME ZONE 'Europe/Rome')::date BETWEEN _from AND _to)
  ) INTO _result;
  RETURN _result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_companies_summary(date, date, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_companies_summary(date, date, uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.documents_freshness(_company_ids uuid[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _ids uuid[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
  SELECT coalesce(array_agg(m.company_id), '{}') INTO _ids FROM public.company_members m
  WHERE m.user_id = auth.uid() AND m.status = 'attivo' AND (_company_ids IS NULL OR m.company_id = ANY(_company_ids));
  RETURN jsonb_build_object(
    'lastSyncAt', (SELECT max(x.at) FROM (
        SELECT max(d.updated_at) AS at FROM public.supplier_delivery_documents d WHERE d.buyer_company_id = ANY(_ids)
        UNION ALL
        SELECT max(v.applied_at) FROM public.hub_contab_versioni v
          JOIN public._company_contab_codes(_ids) k ON k.seller_company_id = v.seller_company_id AND k.code = lower(btrim(v.customer_code))
        UNION ALL
        SELECT max(s.last_success_at) FROM public.hub_document_refresh_state s WHERE s.company_id = ANY(_ids)
      ) x),
    'lastAttemptAt', (SELECT max(s.last_attempt_at) FROM public.hub_document_refresh_state s WHERE s.company_id = ANY(_ids)),
    'lastOutcome', (SELECT s.last_outcome FROM public.hub_document_refresh_state s WHERE s.company_id = ANY(_ids) ORDER BY s.last_attempt_at DESC LIMIT 1)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.documents_freshness(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.documents_freshness(uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_documents_refresh(_company_ids uuid[], _seller uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _ids uuid[];
  _claimed uuid[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
  SELECT coalesce(array_agg(x.company_id), '{}') INTO _ids FROM (
    SELECT m.company_id FROM public.company_members m
    WHERE m.user_id = auth.uid() AND m.status = 'attivo' AND m.company_id = ANY(coalesce(_company_ids, '{}'))
    ORDER BY m.company_id LIMIT 20) x;

  WITH up AS (
    INSERT INTO public.hub_document_refresh_state AS s (company_id, last_attempt_at, updated_at)
    SELECT x, now(), now() FROM unnest(_ids) x
    ON CONFLICT (company_id) DO UPDATE SET last_attempt_at = now(), updated_at = now()
      WHERE s.last_attempt_at < now() - interval '5 minutes'
    RETURNING s.company_id
  )
  SELECT coalesce(array_agg(company_id), '{}') INTO _claimed FROM up;

  RETURN jsonb_build_object(
    'companies', to_jsonb(_ids),
    'claimed', to_jsonb(_claimed),
    'codes', (SELECT coalesce(jsonb_agg(DISTINCT k.code), '[]') FROM public._company_contab_codes(_claimed) k WHERE k.seller_company_id = _seller),
    'since', (SELECT min(x.last_day) FROM (
        SELECT (SELECT max(d.doc_date) FROM public.supplier_delivery_documents d WHERE d.buyer_company_id = c AND d.seller_company_id = _seller) AS last_day
        FROM unnest(_claimed) c) x)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.claim_documents_refresh(uuid[], uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_documents_refresh(uuid[], uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_documents_refresh(_company_ids uuid[], _outcome text, _new_count integer)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _outcome NOT IN ('aggiornato', 'gia_aggiornato', 'non_riuscito') THEN RAISE EXCEPTION 'Esito non valido'; END IF;
  UPDATE public.hub_document_refresh_state s
  SET last_outcome = _outcome,
      last_new_count = greatest(coalesce(_new_count, 0), 0),
      last_success_at = CASE WHEN _outcome = 'non_riuscito' THEN s.last_success_at ELSE now() END,
      updated_at = now()
  WHERE s.company_id = ANY(coalesce(_company_ids, '{}'));
END;
$$;
REVOKE ALL ON FUNCTION public.record_documents_refresh(uuid[], text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_documents_refresh(uuid[], text, integer) TO service_role;