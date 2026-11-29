CREATE TABLE public.hub_contab_documenti (
  seller_company_id uuid NOT NULL, documento_id text NOT NULL, customer_code text NOT NULL,
  tipo text, sottotipo text, numero text, anno integer, data date, totale numeric, importo_incasso numeric,
  pagato numeric, residuo numeric, abbuono numeric, rettifiche numeric, stato_pagamento text, scadenza date,
  scadenza_stato text, fattura jsonb, destinazione jsonb, annullato boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (seller_company_id, documento_id));
CREATE TABLE public.hub_contab_pagamenti (
  seller_company_id uuid NOT NULL, pagamento_id text NOT NULL, customer_code text NOT NULL,
  luogo_id text, data timestamptz, importo numeric, metodo text, documento jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (seller_company_id, pagamento_id));
CREATE TABLE public.hub_contab_saldi (
  seller_company_id uuid NOT NULL, saldo_id text NOT NULL, customer_code text NOT NULL,
  luogo_id text, luogo_nome text, totale boolean NOT NULL DEFAULT false, saldo numeric, credito numeric, aggiornato_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (seller_company_id, saldo_id));
CREATE TABLE public.hub_contab_versioni (
  seller_company_id uuid NOT NULL, customer_code text NOT NULL, versione text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (seller_company_id, customer_code));
CREATE INDEX hub_contab_documenti_code ON public.hub_contab_documenti (seller_company_id, lower(btrim(customer_code)));
CREATE INDEX hub_contab_pagamenti_code ON public.hub_contab_pagamenti (seller_company_id, lower(btrim(customer_code)));
CREATE INDEX hub_contab_saldi_code ON public.hub_contab_saldi (seller_company_id, lower(btrim(customer_code)));

GRANT SELECT ON public.hub_contab_documenti, public.hub_contab_pagamenti, public.hub_contab_saldi TO authenticated;
GRANT ALL ON public.hub_contab_documenti, public.hub_contab_pagamenti, public.hub_contab_saldi, public.hub_contab_versioni TO service_role;
ALTER TABLE public.hub_contab_documenti ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hub_contab_pagamenti ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hub_contab_saldi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hub_contab_versioni ENABLE ROW LEVEL SECURITY;

-- Codici cliente Danea dell'utente: relazione attiva, membro attivo dell'acquirente, codice non condiviso con altri acquirenti.
CREATE OR REPLACE FUNCTION public.my_contab_customer_codes()
RETURNS TABLE(seller_company_id uuid, code text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH coded AS (
    SELECT r.seller_company_id, r.buyer_company_id, lower(btrim(cr.internal_reference)) AS code
    FROM public.supplier_customer_relations r
    JOIN public.customer_records cr ON cr.id = r.customer_record_id
    WHERE r.status = 'attivo' AND btrim(coalesce(cr.internal_reference, '')) <> ''
  ), uniq AS (
    SELECT c.seller_company_id, c.code FROM coded c GROUP BY 1, 2 HAVING count(DISTINCT c.buyer_company_id) = 1
  )
  SELECT DISTINCT c.seller_company_id, c.code FROM coded c
  JOIN uniq u ON u.seller_company_id = c.seller_company_id AND u.code = c.code
  JOIN public.company_members m ON m.company_id = c.buyer_company_id AND m.user_id = auth.uid() AND m.status = 'attivo'
$$;
REVOKE ALL ON FUNCTION public.my_contab_customer_codes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_contab_customer_codes() TO authenticated;

CREATE POLICY hub_contab_documenti_own ON public.hub_contab_documenti FOR SELECT TO authenticated
  USING (annullato = false AND (seller_company_id, lower(btrim(customer_code))) IN (SELECT * FROM public.my_contab_customer_codes()));
CREATE POLICY hub_contab_pagamenti_own ON public.hub_contab_pagamenti FOR SELECT TO authenticated
  USING ((seller_company_id, lower(btrim(customer_code))) IN (SELECT * FROM public.my_contab_customer_codes()));
CREATE POLICY hub_contab_saldi_own ON public.hub_contab_saldi FOR SELECT TO authenticated
  USING ((seller_company_id, lower(btrim(customer_code))) IN (SELECT * FROM public.my_contab_customer_codes()));

-- Applicazione atomica di un evento contabilita_cliente (solo service_role, dal ricevitore).
CREATE OR REPLACE FUNCTION public.hub_contab_apply(_seller uuid, _payload jsonb)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _code text := _payload->>'customer_code';
  _ver text := _payload->>'versione';
  _full boolean := (_payload->>'sostituzione')::boolean;
  e jsonb;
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
      updated_at = now()
    WHERE d.seller_company_id = _seller AND d.documento_id = e->>'documento_id';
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

  INSERT INTO public.hub_contab_versioni (seller_company_id, customer_code, versione, applied_at)
    VALUES (_seller, lower(btrim(_code)), _ver, now())
    ON CONFLICT (seller_company_id, customer_code) DO UPDATE SET versione = EXCLUDED.versione, applied_at = now();
  RETURN 'applicato';
END $$;
REVOKE ALL ON FUNCTION public.hub_contab_apply(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_contab_apply(uuid, jsonb) TO service_role;