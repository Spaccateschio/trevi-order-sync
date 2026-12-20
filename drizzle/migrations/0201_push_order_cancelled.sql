ALTER TABLE public.push_order_events DROP CONSTRAINT push_order_events_event_type_check;
ALTER TABLE public.push_order_events ADD CONSTRAINT push_order_events_event_type_check
  CHECK (event_type IN ('ordine_inserito','ordine_in_preparazione','ordine_preparato','ordine_in_consegna','ordine_consegnato','richiesta_modifica','ordine_annullato'));

CREATE OR REPLACE FUNCTION public._push_known_types() RETURNS text[]
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT ARRAY['ordine_inserito','ordine_in_preparazione','ordine_preparato','ordine_in_consegna','ordine_consegnato','richiesta_modifica','ordine_annullato'];
$$;

CREATE OR REPLACE FUNCTION public._push_roles_for_type(_type text) RETURNS public.app_role[]
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _type
    WHEN 'ordine_inserito' THEN ARRAY['amministratore','operatore']
    WHEN 'ordine_in_preparazione' THEN ARRAY['amministratore','operatore']
    WHEN 'ordine_preparato' THEN ARRAY['amministratore','trasportatore']
    WHEN 'ordine_in_consegna' THEN ARRAY['amministratore']
    WHEN 'ordine_consegnato' THEN ARRAY['amministratore']
    WHEN 'richiesta_modifica' THEN ARRAY['amministratore']
    WHEN 'ordine_annullato' THEN ARRAY['amministratore','operatore']
    ELSE ARRAY[]::text[] END::public.app_role[];
$$;

CREATE OR REPLACE FUNCTION public._push_event_text(_type text) RETURNS text
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _type
    WHEN 'ordine_inserito' THEN 'Ordine inserito'
    WHEN 'ordine_in_preparazione' THEN 'Ordine in preparazione'
    WHEN 'ordine_preparato' THEN 'Ordine preparato'
    WHEN 'ordine_in_consegna' THEN 'Ordine in consegna'
    WHEN 'ordine_consegnato' THEN 'Ordine consegnato'
    WHEN 'richiesta_modifica' THEN 'Richiesta di modifica'
    WHEN 'ordine_annullato' THEN 'Ordine annullato' END;
$$;

CREATE OR REPLACE FUNCTION public._enqueue_order_push(_order_id uuid, _type text, _source text, _actor uuid, _request_id uuid DEFAULT NULL, _occurred_at timestamptz DEFAULT now()) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.purchase_orders; v_seller uuid; v_customer text; v_event uuid; v_key text;
BEGIN
  -- Solo per le prove: errore forzato, assorbito dagli agganci.
  IF current_setting('app.push_force_error', true) = 'on' THEN RAISE EXCEPTION 'PUSH_FORCED_TEST_ERROR'; END IF;
  IF NOT (_type = ANY (public._push_known_types())) THEN RAISE EXCEPTION 'PUSH_INVALID_TYPE'; END IF;
  IF _type = 'richiesta_modifica' AND _request_id IS NULL THEN RAISE EXCEPTION 'PUSH_INVALID'; END IF;
  SELECT * INTO o FROM public.purchase_orders WHERE id = _order_id;
  -- Un ordine annullato ammette soltanto l'avviso di annullamento, e viceversa.
  IF o.id IS NULL OR o.relation_id IS NULL OR o.status = 'bozza'
     OR ((o.status = 'annullato') <> (_type = 'ordine_annullato')) THEN RETURN NULL; END IF;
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

CREATE OR REPLACE FUNCTION public._push_on_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_seller uuid;
BEGIN
  BEGIN
    IF NEW.relation_id IS NOT NULL AND NEW.status = 'inviato' AND (TG_OP = 'INSERT' OR OLD.status = 'bozza') THEN
      IF NEW.origin = 'telefonico_ddt' THEN
        PERFORM public._enqueue_order_push(NEW.id, 'ordine_preparato', 'ordine_telefonico', NEW.created_by);
      ELSE
        PERFORM public._enqueue_order_push(NEW.id, 'ordine_inserito', 'ordine_inviato', auth.uid());
      END IF;
    ELSIF TG_OP = 'UPDATE' AND NEW.relation_id IS NOT NULL AND NEW.status = 'annullato' AND OLD.status NOT IN ('bozza','annullato') THEN
      -- Solo annullamenti del cliente: se annulla una persona del fornitore (che non è anche del cliente) nessun avviso.
      SELECT r.seller_company_id INTO v_seller FROM public.supplier_customer_relations r WHERE r.id = NEW.relation_id;
      IF auth.uid() IS NULL
         OR NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.company_id = v_seller AND m.user_id = auth.uid() AND m.status = 'attivo')
         OR EXISTS (SELECT 1 FROM public.company_members m WHERE m.company_id = NEW.company_id AND m.user_id = auth.uid() AND m.status = 'attivo') THEN
        PERFORM public._enqueue_order_push(NEW.id, 'ordine_annullato', 'annullato_cliente', auth.uid());
      END IF;
    END IF;
  EXCEPTION
    WHEN query_canceled OR assert_failure THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
    WHEN OTHERS THEN RAISE LOG 'push: aggancio % ignorato (%)', TG_NAME, SQLSTATE;
  END;
  RETURN NEW;
END $$;