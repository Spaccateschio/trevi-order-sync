CREATE TABLE public.push_dispatch_secrets (delivery_id uuid PRIMARY KEY REFERENCES public.push_deliveries(id), company_id uuid NOT NULL REFERENCES public.companies(id), token_hash text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX push_dispatch_secrets_company_idx ON public.push_dispatch_secrets(company_id);
GRANT ALL ON public.push_dispatch_secrets TO service_role;
REVOKE ALL ON public.push_dispatch_secrets FROM anon, authenticated;
ALTER TABLE public.push_dispatch_secrets ENABLE ROW LEVEL SECURITY;
CREATE POLICY push_dispatch_private ON public.push_dispatch_secrets FOR SELECT TO authenticated USING (false);
CREATE FUNCTION public.wake_push_delivery(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.push_deliveries; v_token text; v_from timestamptz;
BEGIN
 SELECT * INTO p FROM public.push_deliveries WHERE id = _id FOR UPDATE;
 SELECT sending_enabled_at INTO v_from FROM public.push_activation;
 IF v_from IS NULL OR p.id IS NULL OR p.status NOT IN ('in_coda','in_invio') THEN RETURN; END IF;
 IF p.created_at < v_from OR p.created_at < now()-interval '2 hours' OR p.attempts >= 5 THEN
  UPDATE public.push_deliveries SET status='scaduto', lease_until=NULL, updated_at=now() WHERE id=p.id;
 ELSIF NOT EXISTS (SELECT 1 FROM public.push_devices d WHERE d.id=p.device_id AND d.fcm_token IS NOT NULL AND d.enabled AND d.revoked_at IS NULL) THEN
  UPDATE public.push_deliveries SET status='annullato', lease_until=NULL, updated_at=now() WHERE id=p.id;
 ELSE
  v_token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
  INSERT INTO public.push_dispatch_secrets(delivery_id,company_id,token_hash) VALUES(p.id,p.company_id,encode(sha256(convert_to(v_token,'UTF8')),'hex')) ON CONFLICT(delivery_id) DO UPDATE SET token_hash=EXCLUDED.token_hash, updated_at=now();
  UPDATE public.push_deliveries SET next_attempt_at=now()+interval '2 minutes', updated_at=now() WHERE id=p.id;
  PERFORM net.http_post(url:='https://suitefficio.com/api/public/push/deliver', body:=jsonb_build_object('deliveryId',p.id,'token',v_token), headers:='{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds:=10000);
 END IF;
END $$;
CREATE FUNCTION public.push_delivery_wakeup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
 BEGIN
 IF NEW.status='in_coda' AND EXISTS(SELECT 1 FROM public.push_activation WHERE sending_enabled_at IS NOT NULL AND NEW.created_at>=sending_enabled_at) THEN
  PERFORM public.wake_push_delivery(NEW.id);
  FOR v_id IN SELECT id FROM public.push_deliveries WHERE id<>NEW.id AND ((status='in_coda' AND next_attempt_at<=now()) OR (status='in_invio' AND lease_until<now())) ORDER BY created_at,id LIMIT 10 LOOP
   PERFORM public.wake_push_delivery(v_id);
  END LOOP;
 END IF;
 EXCEPTION WHEN OTHERS THEN RAISE LOG 'push dispatch wake failed (%)',SQLSTATE;
 END;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_push_dispatch AFTER INSERT ON public.push_deliveries FOR EACH ROW EXECUTE FUNCTION public.push_delivery_wakeup();
CREATE FUNCTION public.push_activate_on_token() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.fcm_token IS NOT NULL AND NEW.enabled AND NEW.revoked_at IS NULL THEN
 UPDATE public.push_activation SET sending_enabled_at=now(),events_from=now(),updated_at=now() WHERE sending_enabled_at IS NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_push_activate_token AFTER INSERT OR UPDATE OF fcm_token ON public.push_devices FOR EACH ROW EXECUTE FUNCTION public.push_activate_on_token();
CREATE FUNCTION public.claim_push_dispatch(_id uuid,_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.push_deliveries; d public.push_devices; e public.push_order_events; v_from timestamptz; v_result jsonb := jsonb_build_object('status','ignored');
BEGIN
 IF _token IS NULL OR length(_token)<>64 OR NOT EXISTS(SELECT 1 FROM public.push_dispatch_secrets s WHERE s.delivery_id=_id AND s.token_hash=encode(sha256(convert_to(_token,'UTF8')),'hex')) THEN RETURN jsonb_build_object('status','unauthorized'); END IF;
 SELECT * INTO p FROM public.push_deliveries WHERE id=_id FOR UPDATE;
 SELECT sending_enabled_at INTO v_from FROM public.push_activation;
 IF p.id IS NULL OR v_from IS NULL OR p.status NOT IN ('in_coda','in_invio') OR (p.status='in_invio' AND p.lease_until>=now()) THEN RETURN v_result; END IF;
 SELECT * INTO d FROM public.push_devices WHERE id=p.device_id;
 SELECT * INTO e FROM public.push_order_events WHERE id=p.event_id;
 IF p.created_at<v_from OR p.created_at<now()-interval '2 hours' OR p.attempts>=5 THEN
  UPDATE public.push_deliveries SET status='scaduto',lease_until=NULL,updated_at=now() WHERE id=p.id;
 ELSIF d.id IS NULL OR d.company_id<>p.company_id OR d.user_id<>p.user_id OR NOT d.enabled OR d.revoked_at IS NOT NULL OR d.fcm_token IS NULL OR NOT EXISTS(
 SELECT 1 FROM public.company_members m JOIN public.push_user_preferences pref ON pref.company_id=m.company_id AND pref.user_id=m.user_id AND pref.enabled WHERE m.company_id=p.company_id AND m.user_id=p.user_id AND m.status='attivo' AND (p.kind='prova' OR (e.id IS NOT NULL AND (e.actor_user_id IS NULL OR e.actor_user_id<>p.user_id) AND NOT(e.event_type=ANY(pref.switched_off_types)) AND EXISTS(SELECT 1 FROM public.company_member_roles r WHERE r.member_id=m.id AND r.company_id=m.company_id AND r.role=ANY(public._push_roles_for_type(e.event_type)))))) THEN
  UPDATE public.push_deliveries SET status='annullato',lease_until=NULL,updated_at=now() WHERE id=p.id;
 ELSE
  UPDATE public.push_deliveries SET status='in_invio',attempts=attempts+1,lease_until=now()+interval '2 minutes',updated_at=now() WHERE id=p.id;
  v_result := jsonb_build_object('status','claimed','deliveryId',p.id,'token',d.fcm_token,'title',coalesce(e.title,'Suitefficio'),'body',coalesce(e.body,'Notifica di prova: le notifiche funzionano.'),'path','/dashboard');
 END IF;
 RETURN v_result;
END $$;
CREATE FUNCTION public.complete_push_dispatch(_id uuid,_ok boolean,_code text,_invalid boolean,_retry boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.finish_push_delivery(_id,_ok,_code,_invalid);
 IF NOT _ok AND NOT _retry THEN UPDATE public.push_deliveries SET status='errore',lease_until=NULL,updated_at=now() WHERE id=_id AND status='in_coda'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.wake_push_delivery(uuid), public.push_delivery_wakeup(), public.push_activate_on_token(), public.claim_push_dispatch(uuid,text), public.complete_push_dispatch(uuid,boolean,text,boolean,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_dispatch(uuid,text), public.complete_push_dispatch(uuid,boolean,text,boolean,boolean) TO service_role;