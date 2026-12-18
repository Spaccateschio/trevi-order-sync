-- Regola di Andrea (18/12): l'email di accesso cambia solo dopo «Sono io» dalla vecchia email
-- e la conferma dalla nuova, in qualsiasi ordine. «Non sono io» annulla la richiesta senza
-- toccare password o dispositivi. Link validi 14 giorni. Solo aggiunte.

CREATE TABLE public.account_email_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  old_email text NOT NULL,
  new_email text NOT NULL,
  status text NOT NULL DEFAULT 'in_attesa'
    CHECK (status IN ('in_attesa','confermata_vecchia','confermata_nuova','completata','rifiutata','annullata','scaduta')),
  deliverable boolean NOT NULL DEFAULT true,
  old_yes_hash text NOT NULL,
  old_no_hash text NOT NULL,
  new_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  old_confirmed_at timestamptz,
  new_confirmed_at timestamptz,
  applying_at timestamptz,
  completed_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz
);
CREATE UNIQUE INDEX account_email_change_one_open_per_user
  ON public.account_email_change_requests (user_id)
  WHERE status IN ('in_attesa','confermata_vecchia','confermata_nuova');
CREATE INDEX account_email_change_user_idx ON public.account_email_change_requests (user_id, created_at DESC);
CREATE INDEX account_email_change_new_email_idx ON public.account_email_change_requests (new_email)
  WHERE status IN ('in_attesa','confermata_vecchia','confermata_nuova');
GRANT ALL ON public.account_email_change_requests TO service_role;
REVOKE ALL ON public.account_email_change_requests FROM anon, authenticated;
ALTER TABLE public.account_email_change_requests ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.account_email_change_requests IS 'Richieste di cambio dell''email di accesso. Appartengono alla persona, non a un''azienda: nessun client le legge o scrive, solo le funzioni *_account_email_change chiamate dal server. I token sono conservati solo come hash.';
COMMENT ON COLUMN public.account_email_change_requests.deliverable IS 'false quando la nuova email era già di un altro accesso o in un''altra richiesta aperta: alla nuova email non parte nulla e la richiesta non può completarsi, ma all''esterno appare identica.';
COMMENT ON COLUMN public.account_email_change_requests.applying_at IS 'Impostato quando ci sono entrambe le conferme e il server sta sostituendo l''indirizzo: per due minuti rifiuto e annullamento attendono.';

CREATE OR REPLACE FUNCTION public._account_email_mask(_email text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $function$
  SELECT CASE WHEN position('@' in coalesce(_email,'')) > 1
    THEN left(_email, 1) || '•••' || substr(_email, position('@' in _email))
    ELSE '•••' END
$function$;

CREATE OR REPLACE FUNCTION public._account_email_token()
RETURNS text LANGUAGE sql VOLATILE SET search_path = public AS $function$
  SELECT encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex')
$function$;

CREATE OR REPLACE FUNCTION public._account_email_hash(_token text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $function$
  SELECT encode(sha256(convert_to(coalesce(_token,''), 'UTF8')), 'hex')
$function$;

-- Una riga di registro per ogni azienda attiva della persona (una senza azienda se non ne ha):
-- solo email mascherate, mai password né link.
CREATE OR REPLACE FUNCTION public._account_email_change_log(_req public.account_email_change_requests, _action text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE d jsonb := jsonb_build_object('request_id', _req.id, 'old_email', public._account_email_mask(_req.old_email), 'new_email', public._account_email_mask(_req.new_email));
BEGIN
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  SELECT m.company_id, _req.user_id, _action, 'account', _req.user_id, d
    FROM public.company_members m WHERE m.user_id = _req.user_id AND m.status = 'attivo';
  IF NOT FOUND THEN
    INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
    VALUES (NULL, _req.user_id, _action, 'account', _req.user_id, d);
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.request_account_email_change(_user_id uuid, _new_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE
  v_old text; v_new text := lower(btrim(coalesce(_new_email,'')));
  v_ok boolean; t_yes text; t_no text; t_new text;
  req public.account_email_change_requests;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Persona non valida'; END IF;
  SELECT lower(btrim(u.email)) INTO v_old FROM auth.users u WHERE u.id = _user_id;
  IF v_old IS NULL OR v_old = '' THEN RAISE EXCEPTION 'Accesso non trovato'; END IF;
  IF v_new !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_new) > 254 THEN RAISE EXCEPTION 'Email non valida'; END IF;
  IF v_new = v_old THEN RAISE EXCEPTION 'È già la tua email di accesso'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('account_email_change:' || _user_id::text, 0));
  UPDATE public.account_email_change_requests SET status = 'scaduta'
   WHERE status IN ('in_attesa','confermata_vecchia','confermata_nuova') AND expires_at <= now()
     AND (user_id = _user_id OR new_email = v_new);
  IF EXISTS (SELECT 1 FROM public.account_email_change_requests
              WHERE user_id = _user_id AND status IN ('in_attesa','confermata_vecchia','confermata_nuova')
                AND applying_at > now() - interval '2 minutes') THEN
    RAISE EXCEPTION 'Un cambio email si sta completando: riprova fra un minuto';
  END IF;
  UPDATE public.account_email_change_requests SET status = 'annullata', cancelled_at = now()
   WHERE user_id = _user_id AND status IN ('in_attesa','confermata_vecchia','confermata_nuova');
  v_ok := NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(btrim(u.email)) = v_new)
      AND NOT EXISTS (SELECT 1 FROM public.account_email_change_requests r
                       WHERE r.new_email = v_new AND r.deliverable
                         AND r.status IN ('in_attesa','confermata_vecchia','confermata_nuova'));
  t_yes := public._account_email_token(); t_no := public._account_email_token(); t_new := public._account_email_token();
  INSERT INTO public.account_email_change_requests (user_id, old_email, new_email, deliverable, old_yes_hash, old_no_hash, new_hash)
  VALUES (_user_id, v_old, v_new, v_ok, public._account_email_hash(t_yes), public._account_email_hash(t_no), public._account_email_hash(t_new))
  RETURNING * INTO req;
  PERFORM public._account_email_change_log(req, 'account.email_change_requested');
  RETURN jsonb_build_object('requestId', req.id, 'oldEmail', v_old, 'newEmail', v_new, 'deliverable', v_ok,
    'oldYesToken', t_yes, 'oldNoToken', t_no, 'newToken', t_new, 'expiresAt', req.expires_at);
END $function$;

-- Lettura dal link: decide il token. Non rivela nulla senza un token valido.
CREATE OR REPLACE FUNCTION public.account_email_change_preview(_request_id uuid, _token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.account_email_change_requests; h text; v_side text; v_status text;
BEGIN
  IF _request_id IS NULL OR _token IS NULL OR length(_token) NOT BETWEEN 32 AND 200 THEN
    RETURN jsonb_build_object('status','non_valido');
  END IF;
  SELECT * INTO req FROM public.account_email_change_requests WHERE id = _request_id;
  h := public._account_email_hash(_token);
  v_side := CASE WHEN req.id IS NULL THEN NULL WHEN h = req.old_yes_hash THEN 'vecchia_si'
                 WHEN h = req.old_no_hash THEN 'vecchia_no' WHEN h = req.new_hash THEN 'nuova' END;
  IF v_side IS NULL THEN RETURN jsonb_build_object('status','non_valido'); END IF;
  v_status := CASE WHEN req.status IN ('in_attesa','confermata_vecchia','confermata_nuova')
                   THEN CASE WHEN req.expires_at <= now() THEN 'scaduta' ELSE 'aperta' END
                   ELSE req.status END;
  RETURN jsonb_build_object('status', v_status, 'side', v_side,
    'oldEmail', public._account_email_mask(req.old_email), 'newEmail', public._account_email_mask(req.new_email),
    'oldConfirmed', req.old_confirmed_at IS NOT NULL, 'newConfirmed', req.new_confirmed_at IS NOT NULL);
END $function$;

-- «Sono io» dalla vecchia oppure conferma dalla nuova. Con entrambe restituisce ready=true
-- e i dati che servono al server per sostituire l'indirizzo.
CREATE OR REPLACE FUNCTION public.confirm_account_email_change(_request_id uuid, _token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.account_email_change_requests; h text; v_side text; v_ready boolean;
BEGIN
  IF _request_id IS NULL OR _token IS NULL OR length(_token) NOT BETWEEN 32 AND 200 THEN
    RETURN jsonb_build_object('status','non_valido');
  END IF;
  SELECT * INTO req FROM public.account_email_change_requests WHERE id = _request_id FOR UPDATE;
  h := public._account_email_hash(_token);
  v_side := CASE WHEN req.id IS NULL THEN NULL WHEN h = req.old_yes_hash THEN 'vecchia_si' WHEN h = req.new_hash THEN 'nuova' END;
  IF v_side IS NULL THEN RETURN jsonb_build_object('status','non_valido'); END IF;
  IF req.status NOT IN ('in_attesa','confermata_vecchia','confermata_nuova') THEN
    RETURN jsonb_build_object('status', req.status, 'side', v_side);
  END IF;
  IF req.expires_at <= now() THEN
    UPDATE public.account_email_change_requests SET status = 'scaduta' WHERE id = req.id;
    RETURN jsonb_build_object('status','scaduta','side',v_side);
  END IF;
  IF v_side = 'vecchia_si' AND req.old_confirmed_at IS NULL THEN
    UPDATE public.account_email_change_requests SET old_confirmed_at = now(),
      status = CASE WHEN status = 'in_attesa' THEN 'confermata_vecchia' ELSE status END
     WHERE id = req.id RETURNING * INTO req;
    PERFORM public._account_email_change_log(req, 'account.email_change_old_confirmed');
  ELSIF v_side = 'nuova' AND req.new_confirmed_at IS NULL THEN
    UPDATE public.account_email_change_requests SET new_confirmed_at = now(),
      status = CASE WHEN status = 'in_attesa' THEN 'confermata_nuova' ELSE status END
     WHERE id = req.id RETURNING * INTO req;
    PERFORM public._account_email_change_log(req, 'account.email_change_new_confirmed');
  END IF;
  v_ready := req.old_confirmed_at IS NOT NULL AND req.new_confirmed_at IS NOT NULL AND req.deliverable;
  IF v_ready THEN
    UPDATE public.account_email_change_requests SET applying_at = now() WHERE id = req.id;
    RETURN jsonb_build_object('status','aperta','side',v_side,'ready',true,'userId',req.user_id,'newEmail',req.new_email,
      'oldConfirmed',true,'newConfirmed',true);
  END IF;
  RETURN jsonb_build_object('status','aperta','side',v_side,'ready',false,
    'oldConfirmed', req.old_confirmed_at IS NOT NULL, 'newConfirmed', req.new_confirmed_at IS NOT NULL);
END $function$;

-- Dopo la sostituzione riuscita: completata solo se l'accesso ha davvero la nuova email.
CREATE OR REPLACE FUNCTION public.complete_account_email_change(_request_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.account_email_change_requests;
BEGIN
  SELECT * INTO req FROM public.account_email_change_requests WHERE id = _request_id FOR UPDATE;
  IF req.id IS NULL THEN RAISE EXCEPTION 'Richiesta non trovata'; END IF;
  IF req.status = 'completata' THEN RETURN 'completata'; END IF;
  IF req.status NOT IN ('in_attesa','confermata_vecchia','confermata_nuova')
     OR req.old_confirmed_at IS NULL OR req.new_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Mancano le conferme per completare il cambio';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = req.user_id AND lower(btrim(u.email)) = req.new_email) THEN
    RAISE EXCEPTION 'L''email di accesso non è ancora stata sostituita';
  END IF;
  UPDATE public.account_email_change_requests SET status = 'completata', completed_at = now(), applying_at = NULL
   WHERE id = req.id RETURNING * INTO req;
  PERFORM public._account_email_change_log(req, 'account.email_change_completed');
  RETURN 'completata';
END $function$;

-- Sostituzione non riuscita: le conferme restano, il pulsante può riprovare.
CREATE OR REPLACE FUNCTION public.release_account_email_change(_request_id uuid, _undeliverable boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
BEGIN
  UPDATE public.account_email_change_requests
     SET applying_at = NULL, deliverable = CASE WHEN _undeliverable THEN false ELSE deliverable END
   WHERE id = _request_id AND status IN ('in_attesa','confermata_vecchia','confermata_nuova');
END $function$;

-- «Non sono io»: annulla la richiesta. Non tocca password né dispositivi.
CREATE OR REPLACE FUNCTION public.reject_account_email_change(_request_id uuid, _token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.account_email_change_requests;
BEGIN
  IF _request_id IS NULL OR _token IS NULL OR length(_token) NOT BETWEEN 32 AND 200 THEN
    RETURN jsonb_build_object('status','non_valido');
  END IF;
  SELECT * INTO req FROM public.account_email_change_requests WHERE id = _request_id FOR UPDATE;
  IF req.id IS NULL OR public._account_email_hash(_token) <> req.old_no_hash THEN
    RETURN jsonb_build_object('status','non_valido');
  END IF;
  IF req.status NOT IN ('in_attesa','confermata_vecchia','confermata_nuova') THEN
    RETURN jsonb_build_object('status', req.status, 'oldEmail', public._account_email_mask(req.old_email));
  END IF;
  IF req.applying_at > now() - interval '2 minutes' THEN
    RETURN jsonb_build_object('status','in_corso');
  END IF;
  UPDATE public.account_email_change_requests SET status = 'rifiutata', rejected_at = now(), applying_at = NULL
   WHERE id = req.id RETURNING * INTO req;
  PERFORM public._account_email_change_log(req, 'account.email_change_rejected');
  RETURN jsonb_build_object('status','rifiutata','oldEmail', public._account_email_mask(req.old_email));
END $function$;

CREATE OR REPLACE FUNCTION public.cancel_account_email_change(_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.account_email_change_requests;
BEGIN
  SELECT * INTO req FROM public.account_email_change_requests
   WHERE user_id = _user_id AND status IN ('in_attesa','confermata_vecchia','confermata_nuova') FOR UPDATE;
  IF req.id IS NULL THEN RETURN false; END IF;
  IF req.applying_at > now() - interval '2 minutes' THEN
    RAISE EXCEPTION 'Il cambio email si sta completando: riprova fra un minuto';
  END IF;
  UPDATE public.account_email_change_requests SET status = 'annullata', cancelled_at = now(), applying_at = NULL WHERE id = req.id;
  RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.my_account_email_change(_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $function$
  SELECT jsonb_build_object('newEmail', r.new_email, 'oldConfirmed', r.old_confirmed_at IS NOT NULL,
           'newConfirmed', r.new_confirmed_at IS NOT NULL, 'expiresAt', r.expires_at)
    FROM public.account_email_change_requests r
   WHERE r.user_id = _user_id AND r.status IN ('in_attesa','confermata_vecchia','confermata_nuova') AND r.expires_at > now()
$function$;

REVOKE EXECUTE ON FUNCTION public._account_email_mask(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._account_email_token() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._account_email_hash(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._account_email_change_log(public.account_email_change_requests, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.request_account_email_change(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.account_email_change_preview(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.confirm_account_email_change(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.complete_account_email_change(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_account_email_change(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reject_account_email_change(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_account_email_change(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.my_account_email_change(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._account_email_mask(text), public._account_email_token(), public._account_email_hash(text),
  public._account_email_change_log(public.account_email_change_requests, text),
  public.request_account_email_change(uuid, text), public.account_email_change_preview(uuid, text),
  public.confirm_account_email_change(uuid, text), public.complete_account_email_change(uuid),
  public.release_account_email_change(uuid, boolean), public.reject_account_email_change(uuid, text),
  public.cancel_account_email_change(uuid), public.my_account_email_change(uuid) TO service_role;