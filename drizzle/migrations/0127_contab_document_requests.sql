ALTER TABLE public.hub_contab_documenti ADD COLUMN IF NOT EXISTS ha_pdf boolean NULL;

CREATE TABLE public.hub_contab_doc_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_company_id uuid NOT NULL,
  documento_id text NOT NULL,
  customer_code text NOT NULL,
  requested_by uuid NOT NULL,
  requester_company_id uuid NOT NULL REFERENCES public.companies(id),
  stato text NOT NULL DEFAULT 'aperta' CHECK (stato IN ('aperta','evasa')),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closed_by uuid
);
CREATE UNIQUE INDEX hub_contab_doc_requests_one_open ON public.hub_contab_doc_requests (seller_company_id, documento_id) WHERE stato = 'aperta';
CREATE INDEX hub_contab_doc_requests_user_day ON public.hub_contab_doc_requests (requested_by, created_at);
GRANT SELECT ON public.hub_contab_doc_requests TO authenticated;
GRANT ALL ON public.hub_contab_doc_requests TO service_role;
ALTER TABLE public.hub_contab_doc_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY hub_contab_doc_requests_read ON public.hub_contab_doc_requests FOR SELECT TO authenticated
  USING (public.is_company_member(seller_company_id)
    OR (seller_company_id, lower(btrim(customer_code))) IN (SELECT * FROM public.my_contab_customer_codes()));

-- Deduplica notifiche «documento caricato»: una sola per documento e azienda.
CREATE TABLE public.hub_contab_doc_notified (
  seller_company_id uuid NOT NULL, documento_id text NOT NULL, company_id uuid NOT NULL,
  notified_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seller_company_id, documento_id, company_id)
);
GRANT ALL ON public.hub_contab_doc_notified TO service_role;
ALTER TABLE public.hub_contab_doc_notified ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public._contab_doc_label(_tipo text, _sottotipo text, _numero text, _data date)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN _sottotipo = 'nota_credito' THEN 'Nota di credito' WHEN _tipo = 'I' THEN 'Fattura' ELSE 'DDT' END
    || ' n. ' || coalesce(_numero, '—') || CASE WHEN _data IS NULL THEN '' ELSE ' del ' || to_char(_data, 'DD/MM/YYYY') END
$$;

-- Aziende acquirenti di un codice cliente (relazione attiva, codice non condiviso), come my_contab_customer_codes.
CREATE OR REPLACE FUNCTION public._contab_code_buyers(_seller uuid, _code text)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH coded AS (
    SELECT DISTINCT r.buyer_company_id FROM public.supplier_customer_relations r
    JOIN public.customer_records cr ON cr.id = r.customer_record_id
    WHERE r.status = 'attivo' AND r.seller_company_id = _seller AND lower(btrim(cr.internal_reference)) = lower(btrim(_code))
  )
  SELECT buyer_company_id FROM coded WHERE (SELECT count(*) FROM coded) = 1
$$;
REVOKE ALL ON FUNCTION public._contab_code_buyers(uuid, text) FROM PUBLIC, anon, authenticated;

-- Documento caricato (FALSE→TRUE): chiude la richiesta aperta e avvisa l'acquirente una sola volta.
CREATE OR REPLACE FUNCTION public._contab_doc_uploaded(_seller uuid, _doc text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d record; _req uuid; _label text; c uuid;
BEGIN
  SELECT * INTO d FROM public.hub_contab_documenti x WHERE x.seller_company_id = _seller AND x.documento_id = _doc;
  IF d IS NULL OR d.annullato THEN RETURN; END IF;
  UPDATE public.hub_contab_doc_requests r SET stato = 'evasa', closed_at = now()
    WHERE r.seller_company_id = _seller AND r.documento_id = _doc AND r.stato = 'aperta'
    RETURNING r.requester_company_id INTO _req;
  _label := public._contab_doc_label(d.tipo, d.sottotipo, d.numero, d.data);
  FOR c IN SELECT _req WHERE _req IS NOT NULL UNION SELECT b FROM public._contab_code_buyers(_seller, d.customer_code) b WHERE _req IS NULL LOOP
    INSERT INTO public.hub_contab_doc_notified (seller_company_id, documento_id, company_id) VALUES (_seller, _doc, c) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      INSERT INTO public.notifications(company_id, type, title, body, link, entity_id)
      VALUES (c, 'documento_caricato', 'Documento disponibile', 'Il documento ' || _label || ' è ora disponibile',
        '/acquisti/documenti-fatture?doc=' || _doc, NULL);
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public._contab_doc_uploaded(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.hub_contab_apply(_seller uuid, _payload jsonb)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _code text := _payload->>'customer_code';
  _ver text := _payload->>'versione';
  _full boolean := (_payload->>'sostituzione')::boolean;
  e jsonb;
  _old_pdf boolean;
  _uploaded text[] := ARRAY[]::text[];
  _u text;
BEGIN
  IF _seller IS NULL OR btrim(coalesce(_code,'')) = '' OR btrim(coalesce(_ver,'')) = '' THEN
    RAISE EXCEPTION 'payload non valido';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hub_contab:' || _seller::text || ':' || lower(btrim(_code))));
  IF EXISTS (SELECT 1 FROM public.hub_contab_versioni v WHERE v.seller_company_id = _seller AND v.customer_code = lower(btrim(_code)) AND v.versione = _ver) THEN
    RETURN 'invariato';
  END IF;

  IF _full THEN
    DELETE FROM public.hub_contab_documenti d WHERE d.seller_company_id = _seller AND lower(btrim(d.customer_code)) = lower(btrim(_code))
      AND d.documento_id NOT IN (SELECT x->>'documento_id' FROM jsonb_array_elements(_payload->'documenti') x);
    DELETE FROM public.hub_contab_pagamenti p WHERE p.seller_company_id = _seller AND lower(btrim(p.customer_code)) = lower(btrim(_code))
      AND p.pagamento_id NOT IN (SELECT x->>'pagamento_id' FROM jsonb_array_elements(_payload->'pagamenti') x);
    DELETE FROM public.hub_contab_saldi s WHERE s.seller_company_id = _seller AND lower(btrim(s.customer_code)) = lower(btrim(_code))
      AND s.saldo_id NOT IN (SELECT x->>'saldo_id' FROM jsonb_array_elements(_payload->'saldi') x);
  END IF;

  FOR e IN SELECT * FROM jsonb_array_elements(_payload->'documenti') LOOP
    _old_pdf := NULL;
    SELECT d.ha_pdf INTO _old_pdf FROM public.hub_contab_documenti d WHERE d.seller_company_id = _seller AND d.documento_id = e->>'documento_id';
    INSERT INTO public.hub_contab_documenti (seller_company_id, documento_id, customer_code)
      VALUES (_seller, e->>'documento_id', _code) ON CONFLICT DO NOTHING;
    UPDATE public.hub_contab_documenti d SET
      tipo = CASE WHEN e ? 'tipo' THEN e->>'tipo' ELSE d.tipo END,
      sottotipo = CASE WHEN e ? 'sottotipo' THEN e->>'sottotipo' ELSE d.sottotipo END,
      numero = CASE WHEN e ? 'numero' THEN e->>'numero' ELSE d.numero END,
      anno = CASE WHEN e ? 'anno' THEN (e->>'anno')::integer ELSE d.anno END,
      data = CASE WHEN e ? 'data' THEN (e->>'data')::date ELSE d.data END,
      totale = CASE WHEN e ? 'totale' THEN (e->>'totale')::numeric ELSE d.totale END,
      importo_incasso = CASE WHEN e ? 'importo_incasso' THEN (e->>'importo_incasso')::numeric ELSE d.importo_incasso END,
      pagato = CASE WHEN e ? 'pagato' THEN (e->>'pagato')::numeric ELSE d.pagato END,
      residuo = CASE WHEN e ? 'residuo' THEN (e->>'residuo')::numeric ELSE d.residuo END,
      abbuono = CASE WHEN e ? 'abbuono' THEN (e->>'abbuono')::numeric ELSE d.abbuono END,
      rettifiche = CASE WHEN e ? 'rettifiche' THEN (e->>'rettifiche')::numeric ELSE d.rettifiche END,
      stato_pagamento = CASE WHEN e ? 'stato_pagamento' THEN e->>'stato_pagamento' ELSE d.stato_pagamento END,
      scadenza = CASE WHEN e ? 'scadenza' THEN (e->>'scadenza')::date ELSE d.scadenza END,
      scadenza_stato = CASE WHEN e ? 'scadenza_stato' THEN e->>'scadenza_stato' ELSE d.scadenza_stato END,
      fattura = CASE WHEN e ? 'fattura' THEN nullif(e->'fattura', 'null'::jsonb) ELSE d.fattura END,
      destinazione = CASE WHEN e ? 'destinazione' THEN nullif(e->'destinazione', 'null'::jsonb) ELSE d.destinazione END,
      annullato = CASE WHEN e ? 'annullato' THEN (e->>'annullato')::boolean ELSE d.annullato END,
      ha_pdf = CASE WHEN e ? 'ha_pdf' THEN (e->>'ha_pdf')::boolean ELSE d.ha_pdf END,
      updated_at = now()
    WHERE d.seller_company_id = _seller AND d.documento_id = e->>'documento_id';
    IF _old_pdf IS FALSE AND e ? 'ha_pdf' AND (e->>'ha_pdf')::boolean IS TRUE THEN
      _uploaded := _uploaded || (e->>'documento_id');
    END IF;
  END LOOP;

  FOR e IN SELECT * FROM jsonb_array_elements(_payload->'pagamenti') LOOP
    INSERT INTO public.hub_contab_pagamenti (seller_company_id, pagamento_id, customer_code)
      VALUES (_seller, e->>'pagamento_id', _code) ON CONFLICT DO NOTHING;
    UPDATE public.hub_contab_pagamenti p SET
      luogo_id = CASE WHEN e ? 'luogo_id' THEN e->>'luogo_id' ELSE p.luogo_id END,
      data = CASE WHEN e ? 'data' THEN (e->>'data')::timestamptz ELSE p.data END,
      importo = CASE WHEN e ? 'importo' THEN (e->>'importo')::numeric ELSE p.importo END,
      metodo = CASE WHEN e ? 'metodo' THEN e->>'metodo' ELSE p.metodo END,
      documento = CASE WHEN e ? 'documento' THEN nullif(e->'documento', 'null'::jsonb) ELSE p.documento END,
      updated_at = now()
    WHERE p.seller_company_id = _seller AND p.pagamento_id = e->>'pagamento_id';
  END LOOP;

  FOR e IN SELECT * FROM jsonb_array_elements(_payload->'saldi') LOOP
    INSERT INTO public.hub_contab_saldi (seller_company_id, saldo_id, customer_code)
      VALUES (_seller, e->>'saldo_id', _code) ON CONFLICT DO NOTHING;
    UPDATE public.hub_contab_saldi s SET
      luogo_id = CASE WHEN e ? 'luogo_id' THEN e->>'luogo_id' ELSE s.luogo_id END,
      luogo_nome = CASE WHEN e ? 'luogo_nome' THEN e->>'luogo_nome' ELSE s.luogo_nome END,
      totale = CASE WHEN e ? 'totale' THEN (e->>'totale')::boolean ELSE s.totale END,
      saldo = CASE WHEN e ? 'saldo' THEN (e->>'saldo')::numeric ELSE s.saldo END,
      credito = CASE WHEN e ? 'credito' THEN (e->>'credito')::numeric ELSE s.credito END,
      aggiornato_at = CASE WHEN e ? 'aggiornato_at' THEN (e->>'aggiornato_at')::timestamptz ELSE s.aggiornato_at END,
      updated_at = now()
    WHERE s.seller_company_id = _seller AND s.saldo_id = e->>'saldo_id';
  END LOOP;

  FOREACH _u IN ARRAY _uploaded LOOP
    PERFORM public._contab_doc_uploaded(_seller, _u);
  END LOOP;

  INSERT INTO public.hub_contab_versioni (seller_company_id, customer_code, versione, applied_at)
    VALUES (_seller, lower(btrim(_code)), _ver, now())
    ON CONFLICT (seller_company_id, customer_code) DO UPDATE SET versione = EXCLUDED.versione, applied_at = now();
  RETURN 'applicato';
END $$;
REVOKE ALL ON FUNCTION public.hub_contab_apply(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_contab_apply(uuid, jsonb) TO service_role;

-- Richiesta del cliente: solo documenti propri, una sola aperta per documento, massimo 10 al giorno per utente.
CREATE OR REPLACE FUNCTION public.request_contab_document(_documento_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d record; _buyer uuid; _name text; r record; _n integer; _id uuid; _at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autenticato'; END IF;
  SELECT x.* INTO d FROM public.hub_contab_documenti x
    WHERE x.documento_id = _documento_id AND x.annullato = false
      AND (x.seller_company_id, lower(btrim(x.customer_code))) IN (SELECT * FROM public.my_contab_customer_codes())
    LIMIT 1;
  IF d IS NULL THEN RAISE EXCEPTION 'Documento non disponibile'; END IF;
  SELECT b INTO _buyer FROM public._contab_code_buyers(d.seller_company_id, d.customer_code) b
    WHERE EXISTS (SELECT 1 FROM public.company_members m WHERE m.company_id = b AND m.user_id = auth.uid() AND m.status = 'attivo') LIMIT 1;
  IF _buyer IS NULL THEN RAISE EXCEPTION 'Documento non disponibile'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('contab_doc_req:' || d.seller_company_id::text || ':' || d.documento_id));
  SELECT q.id, q.created_at INTO r FROM public.hub_contab_doc_requests q
    WHERE q.seller_company_id = d.seller_company_id AND q.documento_id = d.documento_id AND q.stato = 'aperta';
  IF r.id IS NOT NULL THEN RETURN jsonb_build_object('status', 'gia_inviata', 'created_at', r.created_at); END IF;

  PERFORM pg_advisory_xact_lock(hashtext('contab_doc_req_user:' || auth.uid()::text));
  SELECT count(*) INTO _n FROM public.hub_contab_doc_requests q
    WHERE q.requested_by = auth.uid() AND (q.created_at AT TIME ZONE 'Europe/Rome')::date = (now() AT TIME ZONE 'Europe/Rome')::date;
  IF _n >= 10 THEN RAISE EXCEPTION 'Hai raggiunto il limite di richieste per oggi'; END IF;

  INSERT INTO public.hub_contab_doc_requests (seller_company_id, documento_id, customer_code, requested_by, requester_company_id)
    VALUES (d.seller_company_id, d.documento_id, d.customer_code, auth.uid(), _buyer) RETURNING id, created_at INTO _id, _at;
  SELECT c.legal_name INTO _name FROM public.companies c WHERE c.id = _buyer;
  INSERT INTO public.notifications(company_id, type, title, body, link, entity_id)
    VALUES (d.seller_company_id, 'richiesta_documento', 'Richiesta documento',
      'Il cliente ' || coalesce(_name, 'cliente') || ' chiede il documento ' || public._contab_doc_label(d.tipo, d.sottotipo, d.numero, d.data),
      '/vendite/clienti', _id);
  RETURN jsonb_build_object('status', 'creata', 'created_at', _at);
END $$;
REVOKE ALL ON FUNCTION public.request_contab_document(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_contab_document(text) TO authenticated;

-- Elenco richieste aperte per il fornitore (membro attivo).
CREATE OR REPLACE FUNCTION public.list_seller_document_requests()
RETURNS TABLE(id uuid, created_at timestamptz, customer_name text, documento text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT q.id, q.created_at, c.legal_name, public._contab_doc_label(d.tipo, d.sottotipo, d.numero, d.data)
  FROM public.hub_contab_doc_requests q
  JOIN public.companies c ON c.id = q.requester_company_id
  LEFT JOIN public.hub_contab_documenti d ON d.seller_company_id = q.seller_company_id AND d.documento_id = q.documento_id
  WHERE q.stato = 'aperta' AND public.is_company_member(q.seller_company_id)
  ORDER BY q.created_at
$$;
REVOKE ALL ON FUNCTION public.list_seller_document_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_seller_document_requests() TO authenticated;

CREATE OR REPLACE FUNCTION public.close_contab_document_request(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non autenticato'; END IF;
  UPDATE public.hub_contab_doc_requests q SET stato = 'evasa', closed_at = now(), closed_by = auth.uid()
    WHERE q.id = _id AND q.stato = 'aperta' AND public.is_company_member(q.seller_company_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Richiesta non trovata'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.close_contab_document_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_contab_document_request(uuid) TO authenticated;

-- Chiusura automatica dopo un link PDF 200 (solo server).
CREATE OR REPLACE FUNCTION public.auto_close_contab_document_request(_documento_id text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.hub_contab_doc_requests SET stato = 'evasa', closed_at = now()
  WHERE documento_id = _documento_id AND stato = 'aperta'
$$;
REVOKE ALL ON FUNCTION public.auto_close_contab_document_request(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_close_contab_document_request(text) TO service_role;