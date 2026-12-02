CREATE OR REPLACE FUNCTION public._company_profile_disable_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF ((OLD.can_buy AND NOT NEW.can_buy) OR (OLD.can_sell AND NOT NEW.can_sell))
     AND NOT (current_user = 'postgres'
              AND coalesce(current_setting('app.profile_disable', true), '') = 'confirmed') THEN
    RAISE EXCEPTION 'La disattivazione di un profilo richiede la password e la motivazione';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS companies_profile_disable_guard ON public.companies;
CREATE TRIGGER companies_profile_disable_guard
BEFORE UPDATE OF can_buy, can_sell ON public.companies
FOR EACH ROW EXECUTE FUNCTION public._company_profile_disable_guard();

CREATE OR REPLACE FUNCTION public.disable_company_profile(
  _company_id uuid,
  _actor_user_id uuid,
  _profile text,
  _reason_code text,
  _reason_text text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _buy boolean;
  _sell boolean;
  _text text := nullif(btrim(coalesce(_reason_text, '')), '');
  _has_owner boolean;
  _is_owner boolean;
  _is_admin boolean;
BEGIN
  IF _actor_user_id IS NULL OR _company_id IS NULL THEN
    RAISE EXCEPTION 'Richiesta non valida';
  END IF;
  IF _profile NOT IN ('compro', 'vendo') THEN
    RAISE EXCEPTION 'Profilo non valido';
  END IF;
  IF _reason_code NOT IN ('errore_attivazione', 'non_serve', 'sospensione_temporanea', 'altro_sistema', 'cessata_attivita', 'altro') THEN
    RAISE EXCEPTION 'Scegli una motivazione';
  END IF;
  IF _reason_code = 'altro' AND (_text IS NULL OR char_length(_text) < 5) THEN
    RAISE EXCEPTION 'Scrivi la motivazione (almeno 5 caratteri)';
  END IF;
  IF _text IS NOT NULL AND char_length(_text) > 300 THEN
    RAISE EXCEPTION 'La motivazione può avere al massimo 300 caratteri';
  END IF;

  SELECT can_buy, can_sell INTO _buy, _sell FROM public.companies WHERE id = _company_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Azienda non trovata';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.company_members m
    JOIN public.company_member_roles r ON r.member_id = m.id AND r.company_id = m.company_id
    WHERE m.company_id = _company_id AND m.user_id = _actor_user_id
      AND m.status = 'attivo' AND r.role = 'amministratore'::public.app_role
  ) INTO _is_admin;
  IF NOT _is_admin THEN
    RAISE EXCEPTION 'Operazione riservata agli amministratori dell''azienda';
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.company_ownerships o WHERE o.company_id = _company_id) INTO _has_owner;
  SELECT EXISTS (
    SELECT 1 FROM public.company_ownerships o
    JOIN public.company_members m ON m.id = o.owner_member_id AND m.company_id = o.company_id
    WHERE o.company_id = _company_id AND m.user_id = _actor_user_id AND m.status = 'attivo'
  ) INTO _is_owner;
  IF _has_owner AND NOT _is_owner THEN
    RAISE EXCEPTION 'Solo il titolare dell''azienda può disattivare un profilo';
  END IF;

  IF _profile = 'compro' THEN
    IF NOT _buy THEN RAISE EXCEPTION '«Compro» è già disattivato'; END IF;
    IF NOT _sell THEN RAISE EXCEPTION 'L''azienda deve mantenere almeno un profilo attivo'; END IF;
    _buy := false;
  ELSE
    IF NOT _sell THEN RAISE EXCEPTION '«Vendo» è già disattivato'; END IF;
    IF NOT _buy THEN RAISE EXCEPTION 'L''azienda deve mantenere almeno un profilo attivo'; END IF;
    _sell := false;
  END IF;

  PERFORM set_config('app.profile_disable', 'confirmed', true);
  UPDATE public.companies SET can_buy = _buy, can_sell = _sell WHERE id = _company_id;
  PERFORM set_config('app.profile_disable', '', true);

  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, _actor_user_id, 'company.profile_disabled', 'company', _company_id,
          jsonb_build_object('profile', _profile, 'reason_code', _reason_code, 'reason_text', _text,
                             'can_buy', _buy, 'can_sell', _sell, 'password_confirmed', true));
END;
$$;

REVOKE ALL ON FUNCTION public.disable_company_profile(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.disable_company_profile(uuid, uuid, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.set_company_capabilities(_company_id uuid, _can_buy boolean, _can_sell boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _current boolean;
  _current_buy boolean;
BEGIN
  IF _uid IS NULL OR NOT public.is_company_admin(_company_id) THEN
    RAISE EXCEPTION 'Operazione riservata agli amministratori dell''azienda';
  END IF;

  IF NOT (_can_buy OR _can_sell) THEN
    RAISE EXCEPTION 'L''azienda deve mantenere almeno un profilo attivo';
  END IF;

  SELECT can_sell, can_buy INTO _current, _current_buy FROM public.companies WHERE id = _company_id FOR UPDATE;
  IF _can_sell AND NOT coalesce(_current, false) THEN
    RAISE EXCEPTION 'L''attivazione di «Vendo» richiede l''approvazione della piattaforma';
  END IF;
  IF (coalesce(_current, false) AND NOT _can_sell) OR (coalesce(_current_buy, false) AND NOT _can_buy) THEN
    RAISE EXCEPTION 'La disattivazione di un profilo richiede la password e la motivazione';
  END IF;

  UPDATE public.companies
  SET can_buy = _can_buy, can_sell = _can_sell
  WHERE id = _company_id;

  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, _uid, 'company.capabilities_changed', 'company', _company_id,
          jsonb_build_object('can_buy', _can_buy, 'can_sell', _can_sell));
END;
$function$;