CREATE TABLE public.hopper_read_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  scope text NOT NULL DEFAULT 'lettura' CHECK (scope = 'lettura'),
  key_prefix text NOT NULL UNIQUE,
  key_hash text NOT NULL,
  key_salt text NOT NULL,
  status text NOT NULL DEFAULT 'attivo' CHECK (status IN ('attivo', 'revocato')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid,
  last_used_at timestamptz
);
CREATE UNIQUE INDEX hopper_read_keys_one_active ON public.hopper_read_keys (company_id, scope) WHERE status = 'attivo';
CREATE INDEX hopper_read_keys_company_idx ON public.hopper_read_keys (company_id, created_at DESC);
GRANT ALL ON public.hopper_read_keys TO service_role;
ALTER TABLE public.hopper_read_keys ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.hopper_read_keys IS 'Chiavi di sola lettura per le tramogge: solo hash, nessuna policy (mai leggibile dal browser).';

CREATE TABLE public.hoppers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  product_id uuid NOT NULL REFERENCES public.products(id),
  board_code text NOT NULL CHECK (char_length(btrim(board_code)) BETWEEN 1 AND 20),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hoppers_company_idx ON public.hoppers (company_id);
CREATE INDEX hoppers_product_idx ON public.hoppers (product_id) WHERE is_active;
GRANT SELECT ON public.hoppers TO authenticated;
GRANT ALL ON public.hoppers TO service_role;
ALTER TABLE public.hoppers ENABLE ROW LEVEL SECURITY;
CREATE POLICY hoppers_select_member ON public.hoppers FOR SELECT TO authenticated USING (public.is_company_member(company_id));

CREATE TABLE public.hopper_read_log (
  bucket text NOT NULL,
  minute timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, minute)
);
CREATE INDEX hopper_read_log_minute_idx ON public.hopper_read_log (minute);
GRANT ALL ON public.hopper_read_log TO service_role;
ALTER TABLE public.hopper_read_log ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.hopper_read_log IS 'Conteggi al minuto per i limiti della porta tramogge: solo server.';

-- Stato della chiave per l'amministratore: mai hash né sale.
CREATE OR REPLACE FUNCTION public.hopper_read_key_status(_company_id uuid)
RETURNS TABLE (key_prefix text, status text, created_at timestamptz, revoked_at timestamptz, last_used_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  RETURN QUERY SELECT k.key_prefix, k.status, k.created_at, k.revoked_at, k.last_used_at
    FROM public.hopper_read_keys k WHERE k.company_id = _company_id ORDER BY k.created_at DESC LIMIT 1;
END $$;
REVOKE ALL ON FUNCTION public.hopper_read_key_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hopper_read_key_status(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public._hopper_actor_is_admin(_company_id uuid, _actor uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members m JOIN public.company_member_roles r ON r.member_id = m.id AND r.company_id = m.company_id
    WHERE m.company_id = _company_id AND m.user_id = _actor AND m.status = 'attivo' AND r.role = 'amministratore');
$$;
REVOKE ALL ON FUNCTION public._hopper_actor_is_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Crea o rigenera la chiave: la precedente viene revocata nella stessa transazione. Solo server.
CREATE OR REPLACE FUNCTION public.hopper_key_rotate(_company_id uuid, _actor uuid, _prefix text, _hash text, _salt text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_old integer;
BEGIN
  IF _actor IS NULL OR NOT public._hopper_actor_is_admin(_company_id, _actor) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT public.company_sells(_company_id) THEN RAISE EXCEPTION 'Le tramogge sono disponibili solo con il profilo «Vendo» attivo'; END IF;
  IF coalesce(char_length(_prefix), 0) < 8 OR coalesce(char_length(_hash), 0) < 32 OR coalesce(char_length(_salt), 0) < 16 THEN RAISE EXCEPTION 'Chiave non valida'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_read_key:' || _company_id::text));
  UPDATE public.hopper_read_keys SET status = 'revocato', revoked_at = now(), revoked_by = _actor
   WHERE company_id = _company_id AND scope = 'lettura' AND status = 'attivo';
  GET DIAGNOSTICS v_old = ROW_COUNT;
  INSERT INTO public.hopper_read_keys (company_id, key_prefix, key_hash, key_salt, created_by)
  VALUES (_company_id, _prefix, _hash, _salt, _actor) RETURNING id INTO v_id;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, _actor, CASE WHEN v_old > 0 THEN 'hopper_key.regenerated' ELSE 'hopper_key.created' END, 'hopper_read_key', v_id, jsonb_build_object('key_prefix', _prefix));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.hopper_key_rotate(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_key_rotate(uuid, uuid, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.hopper_key_revoke(_company_id uuid, _actor uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF _actor IS NULL OR NOT public._hopper_actor_is_admin(_company_id, _actor) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_read_key:' || _company_id::text));
  UPDATE public.hopper_read_keys SET status = 'revocato', revoked_at = now(), revoked_by = _actor
   WHERE company_id = _company_id AND scope = 'lettura' AND status = 'attivo' RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Nessuna chiave attiva da revocare'; END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id)
  VALUES (_company_id, _actor, 'hopper_key.revoked', 'hopper_read_key', v_id);
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.hopper_key_revoke(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_key_revoke(uuid, uuid) TO service_role;

-- Tramogge: unica via di scrittura, amministratore di un'azienda che vende.
CREATE OR REPLACE FUNCTION public.manage_hopper(_company_id uuid, _action text, _hopper_id uuid DEFAULT NULL, _name text DEFAULT NULL, _product_id uuid DEFAULT NULL, _board_code text DEFAULT NULL, _is_active boolean DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_name text := NULLIF(btrim(coalesce(_name, '')), ''); v_board text := NULLIF(btrim(coalesce(_board_code, '')), '');
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT public.company_sells(_company_id) THEN RAISE EXCEPTION 'Le tramogge sono disponibili solo con il profilo «Vendo» attivo'; END IF;
  IF _action NOT IN ('create', 'update', 'set_active') THEN RAISE EXCEPTION 'Azione non valida'; END IF;
  IF _action IN ('create', 'update') THEN
    IF v_name IS NULL OR char_length(v_name) > 60 THEN RAISE EXCEPTION 'Il nome è obbligatorio (massimo 60 caratteri)'; END IF;
    IF v_board IS NULL OR char_length(v_board) > 20 THEN RAISE EXCEPTION 'Il codice scheda è obbligatorio (massimo 20 caratteri)'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = _product_id AND p.company_id = _company_id) THEN RAISE EXCEPTION 'Articolo non trovato nel catalogo dell''azienda'; END IF;
  END IF;
  IF _action = 'set_active' AND _is_active IS NULL THEN RAISE EXCEPTION 'Stato mancante'; END IF;
  IF _action = 'create' THEN
    INSERT INTO public.hoppers (company_id, name, product_id, board_code, created_by)
    VALUES (_company_id, v_name, _product_id, v_board, auth.uid()) RETURNING id INTO v_id;
  ELSIF _action = 'update' THEN
    UPDATE public.hoppers SET name = v_name, product_id = _product_id, board_code = v_board, updated_at = now()
     WHERE id = _hopper_id AND company_id = _company_id RETURNING id INTO v_id;
  ELSE
    UPDATE public.hoppers SET is_active = _is_active, updated_at = now()
     WHERE id = _hopper_id AND company_id = _company_id RETURNING id INTO v_id;
  END IF;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Tramoggia non trovata'; END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, auth.uid(), 'hopper.' || _action, 'hopper', v_id,
          (SELECT jsonb_build_object('name', h.name, 'product_id', h.product_id, 'board_code', h.board_code, 'is_active', h.is_active) FROM public.hoppers h WHERE h.id = v_id));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.manage_hopper(uuid, text, uuid, text, uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_hopper(uuid, text, uuid, text, uuid, text, boolean) TO authenticated, service_role;

-- Regola unica riga d'ordine → tramoggia (sola lettura). Usata da lampadina in Hub e porta di lettura.
CREATE OR REPLACE FUNCTION public._hopper_item_matches(_company_id uuid, _order_ids uuid[])
RETURNS TABLE (item_id uuid, order_id uuid, hopper_id uuid, board_code text, hopper_name text, manual_reason text, seller_code text, seller_description text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.order_id, h.id, h.board_code, h.name,
         CASE WHEN h.id IS NULL THEN 'nessuna_tramoggia'
              WHEN lower(btrim(coalesce(i.purchase_unit_code, ''))) IS DISTINCT FROM lower(btrim(coalesce(p.danea_um, ''))) THEN 'unita_diversa'
         END,
         coalesce(p.code, i.supplier_product_code), coalesce(p.description, i.product_name)
    FROM public.purchase_order_items i
    JOIN public.purchase_orders o ON o.id = i.order_id
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = _company_id
    LEFT JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
    LEFT JOIN public.products p ON p.id = l.b2b_item_id AND p.company_id = _company_id
    LEFT JOIN LATERAL (
      SELECT x.id, x.board_code, x.name FROM public.hoppers x
       WHERE x.company_id = _company_id AND x.is_active AND x.product_id = p.id
       ORDER BY x.board_code, x.created_at, x.id LIMIT 1) h ON true
   WHERE i.order_id = ANY (_order_ids);
$$;
REVOKE ALL ON FUNCTION public._hopper_item_matches(uuid, uuid[]) FROM PUBLIC, anon, authenticated;

-- Lampadina in Hub: solo righe con tramoggia attiva, solo ordini ricevuti da un'azienda di cui l'utente è membro.
CREATE OR REPLACE FUNCTION public.order_item_hoppers(_order_ids uuid[])
RETURNS TABLE (item_id uuid, board_code text, hopper_name text, manual_reason text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.item_id, m.board_code, m.hopper_name, m.manual_reason
    FROM (SELECT DISTINCT r.seller_company_id AS c
            FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
           WHERE o.id = ANY (_order_ids) AND public.is_company_member(r.seller_company_id)) s
    CROSS JOIN LATERAL public._hopper_item_matches(s.c, _order_ids) m
   WHERE m.hopper_id IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.order_item_hoppers(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.order_item_hoppers(uuid[]) TO authenticated, service_role;

-- Porta di lettura: l'ordine più vecchio «inviato» non ancora «Pronto» con almeno una riga da tramoggia. Solo server.
CREATE OR REPLACE FUNCTION public.hopper_next_order(_company_id uuid, _after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_after_sent timestamptz; v_after_id uuid; v_order uuid; result jsonb;
BEGIN
  IF _after IS NOT NULL THEN
    SELECT o.sent_at, o.id INTO v_after_sent, v_after_id
      FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
     WHERE o.id = _after AND r.seller_company_id = _company_id;
  END IF;
  SELECT o.id INTO v_order
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id
    LEFT JOIN public.order_preparations op ON op.order_id = o.id
   WHERE r.seller_company_id = _company_id AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled
     AND o.sent_at IS NOT NULL AND o.status = 'inviato' AND o.origin = 'cliente' AND op.ready_at IS NULL
     AND (v_after_id IS NULL OR (o.sent_at, o.id) > (v_after_sent, v_after_id))
     AND EXISTS (SELECT 1 FROM public._hopper_item_matches(_company_id, ARRAY[o.id]) m WHERE m.hopper_id IS NOT NULL AND m.manual_reason IS NULL)
   ORDER BY o.sent_at, o.id LIMIT 1;
  IF v_order IS NULL THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'id', o.id, 'number', o.number, 'deliveryDate', o.delivery_date,
    'legalName', coalesce(b.legal_name, 'Cliente'), 'displayName', cs.display_name,
    'lines', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'itemId', i.id, 'code', m.seller_code, 'description', m.seller_description,
        'quantity', i.purchase_quantity, 'unit', i.purchase_unit_code, 'note', i.notes,
        'boardCode', m.board_code, 'hopperName', m.hopper_name, 'manualReason', m.manual_reason) ORDER BY i.created_at, i.id)
        FROM public._hopper_item_matches(_company_id, ARRAY[o.id]) m JOIN public.purchase_order_items i ON i.id = m.item_id), '[]'::jsonb))
    INTO result
    FROM public.purchase_orders o
    LEFT JOIN public.companies b ON b.id = o.company_id
    LEFT JOIN public.company_settings cs ON cs.company_id = o.company_id
   WHERE o.id = v_order;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.hopper_next_order(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_next_order(uuid, uuid) TO service_role;

-- Limiti di richieste: conta (ed eventualmente incrementa) le richieste di un contatore nella finestra indicata. Solo server.
CREATE OR REPLACE FUNCTION public.hopper_rate_hit(_bucket text, _window_minutes integer, _increment boolean DEFAULT true)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_minute timestamptz := date_trunc('minute', now()); v_hits integer; v_total integer;
BEGIN
  IF _increment THEN
    INSERT INTO public.hopper_read_log (bucket, minute, hits) VALUES (_bucket, v_minute, 1)
    ON CONFLICT (bucket, minute) DO UPDATE SET hits = public.hopper_read_log.hits + 1
    RETURNING hits INTO v_hits;
    IF v_hits = 1 THEN DELETE FROM public.hopper_read_log WHERE minute < now() - interval '2 days'; END IF;
  END IF;
  SELECT coalesce(sum(hits), 0) INTO v_total FROM public.hopper_read_log
   WHERE bucket = _bucket AND minute > v_minute - make_interval(mins => greatest(_window_minutes, 1));
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.hopper_rate_hit(text, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_rate_hit(text, integer, boolean) TO service_role;

-- Uso della chiave: conta la richiesta nel minuto e aggiorna l'ultimo uso. Solo server.
CREATE OR REPLACE FUNCTION public.hopper_key_touch(_key_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  v_total := public.hopper_rate_hit('key:' || _key_id::text, 1, true);
  UPDATE public.hopper_read_keys SET last_used_at = now() WHERE id = _key_id AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute');
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.hopper_key_touch(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_key_touch(uuid) TO service_role;