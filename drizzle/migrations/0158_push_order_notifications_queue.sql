-- =====================================================================
-- Notifiche push degli ordini: tabelle, regole, coda e agganci aggiuntivi.
-- Nessuna tabella, funzione o trigger esistente viene modificato.
-- L'invio resta spento: push_activation.sending_enabled_at è NULL.
-- =====================================================================

-- 0. Punto di attivazione (riga unica): baseline degli eventi e interruttore dell'invio.
CREATE TABLE public.push_activation (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  events_from timestamptz NOT NULL DEFAULT now(),
  sending_enabled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.push_activation TO service_role;
ALTER TABLE public.push_activation ENABLE ROW LEVEL SECURITY;
CREATE POLICY push_activation_no_client_read ON public.push_activation FOR SELECT TO authenticated USING (false);
INSERT INTO public.push_activation DEFAULT VALUES;

-- 1. Preferenze per persona e azienda.
CREATE TABLE public.push_user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  user_id uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  switched_off_types text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, user_id)
);
CREATE INDEX push_user_preferences_user_idx ON public.push_user_preferences(user_id);
GRANT SELECT ON public.push_user_preferences TO authenticated;
GRANT ALL ON public.push_user_preferences TO service_role;
ALTER TABLE public.push_user_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY push_user_preferences_read_own ON public.push_user_preferences FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_company_member(company_id));

-- 2. Dispositivi: il token non è mai leggibile dal browser (grant per colonna).
CREATE TABLE public.push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  user_id uuid NOT NULL,
  device_id text NOT NULL CHECK (length(device_id) BETWEEN 8 AND 80),
  platform text NOT NULL CHECK (platform IN ('ios','android','desktop','altro')),
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
  fcm_token text,
  enabled boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, user_id, device_id)
);
CREATE INDEX push_devices_user_idx ON public.push_devices(user_id);
CREATE INDEX push_devices_token_idx ON public.push_devices(fcm_token) WHERE fcm_token IS NOT NULL;
GRANT SELECT (id, company_id, user_id, device_id, platform, label, enabled, last_seen_at, revoked_at, created_at, updated_at) ON public.push_devices TO authenticated;
GRANT ALL ON public.push_devices TO service_role;
ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY push_devices_read_own ON public.push_devices FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_company_member(company_id));

-- 3. Registro idempotente degli eventi d'ordine (mai importi, mai nota del cliente).
CREATE TABLE public.push_order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  order_id uuid NOT NULL REFERENCES public.purchase_orders(id),
  event_type text NOT NULL CHECK (event_type IN ('ordine_inserito','ordine_in_preparazione','ordine_preparato','ordine_in_consegna','ordine_consegnato','richiesta_modifica')),
  event_key text NOT NULL,
  source text NOT NULL,
  actor_user_id uuid,
  title text NOT NULL,
  body text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, order_id, event_key)
);
CREATE INDEX push_order_events_order_idx ON public.push_order_events(order_id);
GRANT ALL ON public.push_order_events TO service_role;
ALTER TABLE public.push_order_events ENABLE ROW LEVEL SECURITY;
-- Nessun grant ad authenticated: il registro non è raggiungibile dal browser; la policy resta legata all'azienda.
CREATE POLICY push_order_events_company_admin_read ON public.push_order_events FOR SELECT TO authenticated
  USING (public.is_company_admin(company_id));

-- 4. Coda di invio per persona e dispositivo.
CREATE TABLE public.push_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'evento' CHECK (kind IN ('evento','prova')),
  event_id uuid REFERENCES public.push_order_events(id),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  user_id uuid NOT NULL,
  device_id uuid NOT NULL REFERENCES public.push_devices(id),
  status text NOT NULL DEFAULT 'in_coda' CHECK (status IN ('in_coda','in_invio','inviato','errore','annullato','scaduto')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  sent_at timestamptz,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'evento') = (event_id IS NOT NULL)),
  UNIQUE (event_id, user_id, device_id)
);
CREATE INDEX push_deliveries_queue_idx ON public.push_deliveries(status, next_attempt_at);
CREATE INDEX push_deliveries_device_idx ON public.push_deliveries(device_id);
CREATE INDEX push_deliveries_user_idx ON public.push_deliveries(user_id);
CREATE INDEX push_deliveries_company_idx ON public.push_deliveries(company_id);
GRANT SELECT ON public.push_deliveries TO authenticated;
GRANT ALL ON public.push_deliveries TO service_role;
ALTER TABLE public.push_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY push_deliveries_read_own ON public.push_deliveries FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_company_member(company_id));

-- =====================================================================
-- Regole centralizzate (un solo punto per tipi, ruoli e testi).
-- =====================================================================
CREATE FUNCTION public._push_known_types() RETURNS text[]
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT ARRAY['ordine_inserito','ordine_in_preparazione','ordine_preparato','ordine_in_consegna','ordine_consegnato','richiesta_modifica'];
$$;

CREATE FUNCTION public._push_roles_for_type(_type text) RETURNS public.app_role[]
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _type
    WHEN 'ordine_inserito' THEN ARRAY['amministratore','operatore']
    WHEN 'ordine_in_preparazione' THEN ARRAY['amministratore','operatore']
    WHEN 'ordine_preparato' THEN ARRAY['amministratore','trasportatore']
    WHEN 'ordine_in_consegna' THEN ARRAY['amministratore']
    WHEN 'ordine_consegnato' THEN ARRAY['amministratore']
    WHEN 'richiesta_modifica' THEN ARRAY['amministratore']
    ELSE ARRAY[]::text[] END::public.app_role[];
$$;

CREATE FUNCTION public._push_event_text(_type text) RETURNS text
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _type
    WHEN 'ordine_inserito' THEN 'Ordine inserito'
    WHEN 'ordine_in_preparazione' THEN 'Ordine in preparazione'
    WHEN 'ordine_preparato' THEN 'Ordine preparato'
    WHEN 'ordine_in_consegna' THEN 'Ordine in consegna'
    WHEN 'ordine_consegnato' THEN 'Ordine consegnato'
    WHEN 'richiesta_modifica' THEN 'Richiesta di modifica' END;
$$;

-- Tipi previsti per un'appartenenza attiva: unione dei ruoli, nell'ordine dei tipi.
CREATE FUNCTION public._push_member_types(_member_id uuid) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(t.type ORDER BY t.ord), '{}')
    FROM unnest(public._push_known_types()) WITH ORDINALITY t(type, ord)
   WHERE EXISTS (SELECT 1 FROM public.company_members m
                   JOIN public.company_member_roles r ON r.member_id = m.id AND r.company_id = m.company_id
                  WHERE m.id = _member_id AND m.status = 'attivo'
                    AND r.role = ANY (public._push_roles_for_type(t.type)));
$$;

-- L'appartenenza deve essere della persona autenticata e attiva: l'azienda non arriva mai dal browser.
CREATE FUNCTION public._push_my_company(_member_id uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'PUSH_FORBIDDEN'; END IF;
  SELECT m.company_id INTO c FROM public.company_members m
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo';
  IF c IS NULL THEN RAISE EXCEPTION 'PUSH_FORBIDDEN'; END IF;
  RETURN c;
END $$;

CREATE FUNCTION public.push_allowed_types(_member_id uuid) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._push_my_company(_member_id);
  RETURN public._push_member_types(_member_id);
END $$;

CREATE FUNCTION public._push_settings_json(_member_id uuid, _company uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'enabled', coalesce((SELECT p.enabled FROM public.push_user_preferences p WHERE p.company_id = _company AND p.user_id = auth.uid()), false),
    'allowed_types', to_jsonb(public._push_member_types(_member_id)),
    'switched_off_types', coalesce((SELECT to_jsonb(p.switched_off_types) FROM public.push_user_preferences p WHERE p.company_id = _company AND p.user_id = auth.uid()), '[]'::jsonb),
    'devices', coalesce((SELECT jsonb_agg(jsonb_build_object('id', d.id, 'device_id', d.device_id, 'platform', d.platform, 'label', d.label, 'last_seen_at', d.last_seen_at)
                                          ORDER BY d.last_seen_at DESC, d.id)
                           FROM public.push_devices d
                          WHERE d.company_id = _company AND d.user_id = auth.uid() AND d.revoked_at IS NULL), '[]'::jsonb),
    'sending_active', coalesce((SELECT a.sending_enabled_at IS NOT NULL FROM public.push_activation a), false));
$$;

CREATE FUNCTION public.push_settings(_member_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  c := public._push_my_company(_member_id);
  RETURN public._push_settings_json(_member_id, c);
END $$;

CREATE FUNCTION public.manage_push_preferences(_member_id uuid, _enabled boolean, _switched_off_types text[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v_off text[];
BEGIN
  c := public._push_my_company(_member_id);
  IF _enabled IS NULL THEN RAISE EXCEPTION 'PUSH_INVALID'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(coalesce(_switched_off_types, '{}')) t WHERE t IS NULL OR NOT (t = ANY (public._push_known_types()))) THEN
    RAISE EXCEPTION 'PUSH_INVALID_TYPE';
  END IF;
  SELECT coalesce(array_agg(DISTINCT t ORDER BY t), '{}') INTO v_off FROM unnest(coalesce(_switched_off_types, '{}')) t;
  INSERT INTO public.push_user_preferences(company_id, user_id, enabled, switched_off_types)
  VALUES (c, auth.uid(), _enabled, v_off)
  ON CONFLICT (company_id, user_id) DO UPDATE SET enabled = EXCLUDED.enabled, switched_off_types = EXCLUDED.switched_off_types, updated_at = now();
  RETURN public._push_settings_json(_member_id, c);
END $$;

CREATE FUNCTION public.register_push_device(_member_id uuid, _device_id text, _platform text, _label text, _token text DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v_id uuid; v_token text := NULLIF(btrim(coalesce(_token, '')), '');
BEGIN
  c := public._push_my_company(_member_id);
  IF _device_id IS NULL OR length(_device_id) NOT BETWEEN 8 AND 80
     OR _platform IS NULL OR _platform NOT IN ('ios','android','desktop','altro')
     OR NULLIF(btrim(coalesce(_label, '')), '') IS NULL OR length(v_token) > 4096 THEN
    RAISE EXCEPTION 'PUSH_INVALID';
  END IF;
  IF (SELECT count(*) FROM public.push_devices d
       WHERE d.company_id = c AND d.user_id = auth.uid() AND d.revoked_at IS NULL AND d.device_id <> _device_id) >= 10 THEN
    RAISE EXCEPTION 'PUSH_TOO_MANY_DEVICES';
  END IF;
  INSERT INTO public.push_devices(company_id, user_id, device_id, platform, label, fcm_token)
  VALUES (c, auth.uid(), _device_id, _platform, left(btrim(_label), 80), v_token)
  ON CONFLICT (company_id, user_id, device_id) DO UPDATE
    SET platform = EXCLUDED.platform, label = EXCLUDED.label,
        fcm_token = coalesce(EXCLUDED.fcm_token, push_devices.fcm_token),
        enabled = true, revoked_at = NULL, last_seen_at = now(), updated_at = now()
  RETURNING id INTO v_id;
  -- Un token appartiene all'ultima persona che l'ha registrato: mai avvisi di un altro utente sullo stesso telefono.
  IF v_token IS NOT NULL THEN
    UPDATE public.push_devices SET fcm_token = NULL, updated_at = now()
     WHERE fcm_token = v_token AND user_id <> auth.uid();
  END IF;
  RETURN v_id;
END $$;

CREATE FUNCTION public.revoke_push_device(_member_id uuid, _device uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  c := public._push_my_company(_member_id);
  IF NOT EXISTS (SELECT 1 FROM public.push_devices d WHERE d.id = _device AND d.company_id = c AND d.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'PUSH_FORBIDDEN';
  END IF;
  UPDATE public.push_devices SET revoked_at = coalesce(revoked_at, now()), enabled = false, fcm_token = NULL, updated_at = now()
   WHERE id = _device AND company_id = c AND user_id = auth.uid();
  UPDATE public.push_deliveries SET status = 'annullato', updated_at = now()
   WHERE device_id = _device AND user_id = auth.uid() AND status IN ('in_coda','in_invio');
  RETURN true;
END $$;

-- Notifica di prova: entra solo in coda; finché l'invio è spento non parte nulla.
CREATE FUNCTION public.request_push_test(_member_id uuid, _device uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v_id uuid; v_active boolean;
BEGIN
  c := public._push_my_company(_member_id);
  IF NOT EXISTS (SELECT 1 FROM public.push_devices d WHERE d.id = _device AND d.company_id = c AND d.user_id = auth.uid() AND d.enabled AND d.revoked_at IS NULL) THEN
    RAISE EXCEPTION 'PUSH_FORBIDDEN';
  END IF;
  IF NOT coalesce((SELECT p.enabled FROM public.push_user_preferences p WHERE p.company_id = c AND p.user_id = auth.uid()), false) THEN
    RAISE EXCEPTION 'PUSH_DISABLED';
  END IF;
  SELECT a.sending_enabled_at IS NOT NULL INTO v_active FROM public.push_activation a;
  SELECT pd.id INTO v_id FROM public.push_deliveries pd
   WHERE pd.kind = 'prova' AND pd.device_id = _device AND pd.status = 'in_coda' AND pd.created_at > now() - interval '1 minute'
   ORDER BY pd.created_at DESC LIMIT 1;
  IF v_id IS NULL THEN
    INSERT INTO public.push_deliveries(kind, company_id, user_id, device_id) VALUES ('prova', c, auth.uid(), _device) RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('delivery_id', v_id, 'status', 'in_coda', 'sending_active', coalesce(v_active, false));
END $$;

-- Evento unico per ordine e tipo (per le richieste: per singola richiesta) + destinatari, nello stesso blocco.
CREATE FUNCTION public._enqueue_order_push(_order_id uuid, _type text, _source text, _actor uuid, _request_id uuid DEFAULT NULL, _occurred_at timestamptz DEFAULT now()) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.purchase_orders; v_seller uuid; v_customer text; v_event uuid; v_key text;
BEGIN
  -- Solo per le prove: errore forzato, assorbito dagli agganci.
  IF current_setting('app.push_force_error', true) = 'on' THEN RAISE EXCEPTION 'PUSH_FORCED_TEST_ERROR'; END IF;
  IF NOT (_type = ANY (public._push_known_types())) THEN RAISE EXCEPTION 'PUSH_INVALID_TYPE'; END IF;
  IF _type = 'richiesta_modifica' AND _request_id IS NULL THEN RAISE EXCEPTION 'PUSH_INVALID'; END IF;
  SELECT * INTO o FROM public.purchase_orders WHERE id = _order_id;
  IF o.id IS NULL OR o.relation_id IS NULL OR o.status IN ('bozza','annullato') THEN RETURN NULL; END IF;
  SELECT r.seller_company_id INTO v_seller FROM public.supplier_customer_relations r WHERE r.id = o.relation_id;
  IF v_seller IS NULL THEN RETURN NULL; END IF;
  SELECT c.legal_name INTO v_customer FROM public.companies c WHERE c.id = o.company_id;
  v_key := _type || CASE WHEN _type = 'richiesta_modifica' THEN ':' || _request_id::text ELSE '' END;

  INSERT INTO public.push_order_events(company_id, order_id, event_type, event_key, source, actor_user_id, title, body, occurred_at)
  VALUES (v_seller, o.id, _type, v_key, left(coalesce(_source, 'sconosciuta'), 40), _actor,
          coalesce(NULLIF(btrim(v_customer), ''), 'Cliente'),
          public._push_event_text(_type) || ' ' || coalesce(o.number, ''), coalesce(_occurred_at, now()))
  ON CONFLICT (company_id, order_id, event_key) DO NOTHING
  RETURNING id INTO v_event;
  IF v_event IS NULL THEN RETURN NULL; END IF;

  INSERT INTO public.push_deliveries(kind, event_id, company_id, user_id, device_id)
  SELECT 'evento', v_event, v_seller, m.user_id, d.id
    FROM public.company_members m
    JOIN public.push_user_preferences p ON p.company_id = m.company_id AND p.user_id = m.user_id
         AND p.enabled AND NOT (_type = ANY (p.switched_off_types))
    JOIN public.push_devices d ON d.company_id = m.company_id AND d.user_id = m.user_id AND d.enabled AND d.revoked_at IS NULL
   WHERE m.company_id = v_seller AND m.status = 'attivo'
     AND (_actor IS NULL OR m.user_id <> _actor)
     AND EXISTS (SELECT 1 FROM public.company_member_roles r
                  WHERE r.member_id = m.id AND r.company_id = m.company_id AND r.role = ANY (public._push_roles_for_type(_type)))
  ON CONFLICT (event_id, user_id, device_id) DO NOTHING;
  RETURN v_event;
END $$;

-- Servizio di invio: prende un lotto. Con l'invio spento non restituisce e non scrive nulla.
CREATE FUNCTION public.claim_push_deliveries(_limit integer DEFAULT 50, _lease_seconds integer DEFAULT 120)
RETURNS TABLE(delivery_id uuid, kind text, fcm_token text, title text, body text, event_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_from timestamptz;
BEGIN
  SELECT a.sending_enabled_at INTO v_from FROM public.push_activation a;
  IF v_from IS NULL THEN RETURN; END IF;

  -- Mai invii retroattivi: ciò che è nato prima dell'accensione o da oltre due ore scade.
  UPDATE public.push_deliveries pd SET status = 'scaduto', updated_at = now()
   WHERE pd.status = 'in_coda' AND (pd.created_at < v_from OR pd.created_at < now() - interval '2 hours');

  -- Ricontrollo al momento dell'invio: appartenenza, ruolo, preferenze e dispositivo.
  UPDATE public.push_deliveries pd SET status = 'annullato', updated_at = now()
   WHERE pd.status = 'in_coda'
     AND NOT EXISTS (
       SELECT 1 FROM public.push_devices d
         JOIN public.company_members m ON m.company_id = pd.company_id AND m.user_id = pd.user_id AND m.status = 'attivo'
         JOIN public.push_user_preferences p ON p.company_id = pd.company_id AND p.user_id = pd.user_id AND p.enabled
        WHERE d.id = pd.device_id AND d.enabled AND d.revoked_at IS NULL
          AND (pd.kind = 'prova' OR EXISTS (
                SELECT 1 FROM public.push_order_events e
                  JOIN public.company_member_roles r ON r.member_id = m.id AND r.company_id = m.company_id
                       AND r.role = ANY (public._push_roles_for_type(e.event_type))
                 WHERE e.id = pd.event_id AND NOT (e.event_type = ANY (p.switched_off_types)))));

  RETURN QUERY
  WITH picked AS (
    SELECT pd.id FROM public.push_deliveries pd
      JOIN public.push_devices d ON d.id = pd.device_id AND d.fcm_token IS NOT NULL
     WHERE ((pd.status = 'in_coda' AND pd.next_attempt_at <= now())
         OR (pd.status = 'in_invio' AND pd.lease_until < now()))
     ORDER BY pd.created_at
     LIMIT greatest(1, least(coalesce(_limit, 50), 200))
     FOR UPDATE OF pd SKIP LOCKED
  ), upd AS (
    UPDATE public.push_deliveries pd
       SET status = 'in_invio', attempts = pd.attempts + 1,
           lease_until = now() + make_interval(secs => greatest(30, least(coalesce(_lease_seconds, 120), 900))), updated_at = now()
      FROM picked WHERE pd.id = picked.id
    RETURNING pd.id, pd.kind, pd.device_id, pd.event_id
  )
  SELECT u.id, u.kind, d.fcm_token,
         coalesce(e.title, 'Suitefficio'), coalesce(e.body, 'Notifica di prova: le notifiche funzionano.'), u.event_id
    FROM upd u JOIN public.push_devices d ON d.id = u.device_id
    LEFT JOIN public.push_order_events e ON e.id = u.event_id;
END $$;

CREATE FUNCTION public.finish_push_delivery(_delivery_id uuid, _ok boolean, _error_code text DEFAULT NULL, _token_invalid boolean DEFAULT false) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pd public.push_deliveries; v_status text;
BEGIN
  SELECT * INTO pd FROM public.push_deliveries WHERE id = _delivery_id FOR UPDATE;
  IF pd.id IS NULL OR pd.status <> 'in_invio' THEN RETURN 'ignorato'; END IF;
  IF _ok THEN v_status := 'inviato';
  ELSIF coalesce(_token_invalid, false) OR pd.attempts >= 5 THEN v_status := 'errore';
  ELSE v_status := 'in_coda'; END IF;
  UPDATE public.push_deliveries
     SET status = v_status, lease_until = NULL, updated_at = now(),
         sent_at = CASE WHEN v_status = 'inviato' THEN now() ELSE sent_at END,
         error_code = CASE WHEN v_status = 'inviato' THEN NULL ELSE left(coalesce(_error_code, 'errore'), 60) END,
         next_attempt_at = CASE WHEN v_status = 'in_coda' THEN now() + make_interval(mins => (power(2, pd.attempts))::int) ELSE next_attempt_at END
   WHERE id = pd.id;
  IF coalesce(_token_invalid, false) THEN
    UPDATE public.push_devices SET fcm_token = NULL, updated_at = now() WHERE id = pd.device_id;
  END IF;
  RETURN v_status;
END $$;

-- =====================================================================
-- Agganci aggiuntivi: solo registrazione dell'evento, errori assorbiti, nessuna chiamata esterna.
-- =====================================================================
CREATE FUNCTION public._push_on_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    IF NEW.relation_id IS NOT NULL AND NEW.status = 'inviato' AND (TG_OP = 'INSERT' OR OLD.status = 'bozza') THEN
      IF NEW.origin = 'telefonico_ddt' THEN
        PERFORM public._enqueue_order_push(NEW.id, 'ordine_preparato', 'ordine_telefonico', NEW.created_by);
      ELSE
        PERFORM public._enqueue_order_push(NEW.id, 'ordine_inserito', 'ordine_inviato', auth.uid());
      END IF;
    END IF;
  EXCEPTION
    WHEN query_canceled OR assert_failure THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
    WHEN OTHERS THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
  END;
  RETURN NEW;
END $$;

CREATE FUNCTION public._push_on_preparation_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    IF NEW.action IN ('take','assign') AND NEW.assigned_member_id IS NOT NULL THEN
      PERFORM public._enqueue_order_push(NEW.order_id, 'ordine_in_preparazione', 'preparazione_' || NEW.action, NEW.actor_user_id);
    ELSIF NEW.action = 'ready' THEN
      PERFORM public._enqueue_order_push(NEW.order_id, 'ordine_preparato', 'conferma_pronto', NEW.actor_user_id);
    END IF;
  EXCEPTION
    WHEN query_canceled OR assert_failure THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
    WHEN OTHERS THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
  END;
  RETURN NEW;
END $$;

CREATE FUNCTION public._push_on_delivery_document() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_from timestamptz; v_linked_now boolean; v_carico_now boolean; v_delivered_now boolean;
BEGIN
  BEGIN
    -- Solo DDT (mai preventivi) realmente collegati a un ordine.
    IF NEW.doc_type = 'ddt' AND NEW.link_status = 'collegato' AND NEW.purchase_order_id IS NOT NULL THEN
      v_linked_now := TG_OP = 'INSERT' OR OLD.purchase_order_id IS DISTINCT FROM NEW.purchase_order_id
                      OR OLD.link_status IS DISTINCT FROM 'collegato' OR OLD.doc_type IS DISTINCT FROM 'ddt';
      v_carico_now := NEW.in_carico_at IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.in_carico_at IS NULL);
      v_delivered_now := NEW.consegna_stato = 'consegnato' AND (TG_OP = 'INSERT' OR OLD.consegna_stato IS DISTINCT FROM 'consegnato');
      IF v_linked_now OR v_carico_now OR v_delivered_now THEN
        SELECT a.events_from INTO v_from FROM public.push_activation a;
        IF v_linked_now AND EXISTS (SELECT 1 FROM public.purchase_orders po WHERE po.id = NEW.purchase_order_id AND po.status IN ('inviato','parzialmente_consegnato')) THEN
          PERFORM public._enqueue_order_push(NEW.purchase_order_id, 'ordine_preparato', 'ddt_collegato', NULL);
        END IF;
        -- Fatti di consegna: solo se avvenuti dopo il punto di attivazione (nessun avviso per lo storico ritrasmesso).
        IF v_carico_now AND v_from IS NOT NULL AND NEW.in_carico_at >= v_from THEN
          PERFORM public._enqueue_order_push(NEW.purchase_order_id, 'ordine_in_consegna', 'incassi_in_carico', NULL, NULL, NEW.in_carico_at);
        END IF;
        IF v_delivered_now AND v_from IS NOT NULL AND coalesce(NEW.consegna_at, now()) >= v_from THEN
          PERFORM public._enqueue_order_push(NEW.purchase_order_id, 'ordine_consegnato', 'incassi_consegnato', NULL, NULL, coalesce(NEW.consegna_at, now()));
        END IF;
      END IF;
    END IF;
  EXCEPTION
    WHEN query_canceled OR assert_failure THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
    WHEN OTHERS THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
  END;
  RETURN NEW;
END $$;

CREATE FUNCTION public._push_on_change_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    -- La nota del cliente (NEW.note) non viene mai letta.
    IF NEW.status = 'in_attesa' THEN
      PERFORM public._enqueue_order_push(NEW.order_id, 'richiesta_modifica', 'richiesta_cliente', NEW.requested_by, NEW.id);
    END IF;
  EXCEPTION
    WHEN query_canceled OR assert_failure THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
    WHEN OTHERS THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
  END;
  RETURN NEW;
END $$;

-- Permessi: nulla ad anon; interni non esposti; RPC personali ad authenticated; coda al solo servizio.
REVOKE ALL ON FUNCTION public._push_known_types() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_roles_for_type(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_event_text(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_member_types(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_my_company(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_settings_json(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._enqueue_order_push(uuid, text, text, uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_on_order() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_on_preparation_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_on_delivery_document() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._push_on_change_request() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_push_deliveries(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_push_delivery(uuid, boolean, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_deliveries(integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_push_delivery(uuid, boolean, text, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.push_allowed_types(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.push_settings(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.manage_push_preferences(uuid, boolean, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.register_push_device(uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_push_device(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.request_push_test(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.push_allowed_types(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.push_settings(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_push_preferences(uuid, boolean, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_push_device(uuid, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_push_device(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_push_test(uuid, uuid) TO authenticated;

CREATE TRIGGER trg_push_order AFTER INSERT OR UPDATE OF status ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public._push_on_order();
CREATE TRIGGER trg_push_preparation_event AFTER INSERT ON public.order_preparation_events
  FOR EACH ROW EXECUTE FUNCTION public._push_on_preparation_event();
CREATE TRIGGER trg_push_delivery_document AFTER INSERT OR UPDATE ON public.supplier_delivery_documents
  FOR EACH ROW EXECUTE FUNCTION public._push_on_delivery_document();
CREATE TRIGGER trg_push_change_request AFTER INSERT ON public.purchase_order_change_requests
  FOR EACH ROW EXECUTE FUNCTION public._push_on_change_request();