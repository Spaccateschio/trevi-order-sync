-- Regola di Andrea (18/12): l'email titolare delle associazioni segue il cambio dell'email di accesso.
-- Solo customer_link_groups e customer_link_requests; mai collaborator_invitations / company_invitations.

CREATE OR REPLACE FUNCTION public._account_email_change_follow_links(_req public.account_email_change_requests)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE
  c uuid; n_groups integer; n_requests integer;
  d jsonb := jsonb_build_object('request_id', _req.id,
    'old_email', public._account_email_mask(_req.old_email), 'new_email', public._account_email_mask(_req.new_email));
BEGIN
  FOR c IN
    SELECT seller_company_id FROM public.customer_link_groups WHERE lower(btrim(owner_email)) = _req.old_email
    UNION
    SELECT seller_company_id FROM public.customer_link_requests WHERE lower(btrim(owner_email)) = _req.old_email
  LOOP
    -- Un'azienda alla volta: se una non riesce le sue righe tornano com'erano e le altre proseguono.
    BEGIN
      UPDATE public.customer_link_groups SET owner_email = _req.new_email, updated_at = now()
       WHERE seller_company_id = c AND lower(btrim(owner_email)) = _req.old_email;
      GET DIAGNOSTICS n_groups = ROW_COUNT;
      UPDATE public.customer_link_requests SET owner_email = _req.new_email
       WHERE seller_company_id = c AND lower(btrim(owner_email)) = _req.old_email;
      GET DIAGNOSTICS n_requests = ROW_COUNT;
      INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
      VALUES (c, _req.user_id, 'customer_link.owner_email_updated', 'account', _req.user_id,
              d || jsonb_build_object('groups', n_groups, 'requests', n_requests));
    EXCEPTION WHEN OTHERS THEN
      INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
      VALUES (c, _req.user_id, 'customer_link.owner_email_update_failed', 'account', _req.user_id,
              d || jsonb_build_object('error_code', SQLSTATE));
    END;
  END LOOP;
END $function$;

REVOKE EXECUTE ON FUNCTION public._account_email_change_follow_links(public.account_email_change_requests) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._account_email_change_follow_links(public.account_email_change_requests) TO service_role;

-- Uguale alla 0197, più il passaggio finale: un errore lì non annulla mai il completamento.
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
  BEGIN
    PERFORM public._account_email_change_follow_links(req);
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
    VALUES (NULL, req.user_id, 'customer_link.owner_email_update_failed', 'account', req.user_id,
            jsonb_build_object('request_id', req.id, 'old_email', public._account_email_mask(req.old_email),
              'new_email', public._account_email_mask(req.new_email), 'error_code', SQLSTATE));
  END;
  RETURN 'completata';
END $function$;

REVOKE EXECUTE ON FUNCTION public.complete_account_email_change(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_account_email_change(uuid) TO service_role;