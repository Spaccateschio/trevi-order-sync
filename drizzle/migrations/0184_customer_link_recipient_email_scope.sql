CREATE OR REPLACE FUNCTION public.customer_link_inbox(_seller_company_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE caller_email text; verified timestamptz; result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 SELECT lower(btrim(u.email)),u.email_confirmed_at INTO caller_email,verified FROM auth.users u WHERE u.id=auth.uid();
 IF verified IS NULL THEN RAISE EXCEPTION 'Verifica prima la tua email'; END IF;
 IF _seller_company_id IS NOT NULL AND NOT public.is_company_member(_seller_company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
 SELECT coalesce(jsonb_agg(row_data ORDER BY created_at DESC),'[]'::jsonb) INTO result FROM (
 SELECT r.created_at,jsonb_build_object('id',r.id,'supplierName',c.legal_name,'ownerEmail',r.owner_email,'expiresAt',r.expires_at,'emailState',r.email_state,
 'items',(SELECT jsonb_agg(jsonb_build_object('id',i.id,'recordId',i.customer_record_id,'name',i.legal_name,'vat',i.vat_number,'state',i.state,'reason',i.reason,
 'canApprove',coalesce(public.is_company_owner(i.buyer_company_id),false),'recipient',r.owner_email=caller_email) ORDER BY i.legal_name,i.id)
 FROM public.customer_link_request_items i WHERE i.request_id=r.id AND
 ((_seller_company_id IS NOT NULL AND r.seller_company_id=_seller_company_id) OR r.owner_email=caller_email OR public.is_company_admin(i.buyer_company_id)))) AS row_data
 FROM public.customer_link_requests r JOIN public.companies c ON c.id=r.seller_company_id
 WHERE (_seller_company_id IS NOT NULL AND r.seller_company_id=_seller_company_id) OR
 (_seller_company_id IS NULL AND r.expires_at>now() AND EXISTS(SELECT 1 FROM public.customer_link_request_items i WHERE i.request_id=r.id AND i.state IN ('in_attesa','in_attesa_amministratore','approvata') AND (r.owner_email=caller_email OR public.is_company_admin(i.buyer_company_id))))
 ORDER BY r.created_at DESC,r.id DESC LIMIT 100
 ) sub;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.decide_customer_link(_item_id uuid,_accept boolean,_reason text DEFAULT NULL,_as_admin boolean DEFAULT false) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE item public.customer_link_request_items; req public.customer_link_requests; caller_email text; verified timestamptz; target uuid; invitation jsonb; token text; member uuid; inv uuid; relation uuid; result text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 SELECT lower(btrim(u.email)),u.email_confirmed_at INTO caller_email,verified FROM auth.users u WHERE u.id=auth.uid();
 IF verified IS NULL THEN RAISE EXCEPTION 'Verifica prima la tua email'; END IF;
 SELECT r.* INTO req FROM public.customer_link_requests r JOIN public.customer_link_request_items i ON i.request_id=r.id WHERE i.id=_item_id;
 IF req.id IS NULL THEN RAISE EXCEPTION 'Richiesta non trovata'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('customer_link_groups:'||req.seller_company_id::text));
 SELECT * INTO item FROM public.customer_link_request_items WHERE id=_item_id FOR UPDATE;
 IF req.expires_at<=now() THEN RAISE EXCEPTION 'Richiesta scaduta: chiedi al fornitore di reinviarla'; END IF;
 IF item.state NOT IN ('in_attesa','in_attesa_amministratore','approvata') THEN RAISE EXCEPTION 'Richiesta già conclusa'; END IF;
 IF _as_admin THEN
  IF item.state<>'in_attesa_amministratore' OR item.buyer_company_id IS NULL OR NOT public.is_company_owner(item.buyer_company_id) THEN RAISE EXCEPTION 'Solo il titolare attuale può approvare un nuovo amministratore'; END IF;
 ELSE
  IF caller_email IS DISTINCT FROM req.owner_email THEN RAISE EXCEPTION 'Accedi con l''email destinataria della richiesta'; END IF;
 END IF;
 IF _accept IS NULL THEN RAISE EXCEPTION 'Scegli conferma oppure rifiuta'; END IF;
 IF NOT _accept AND length(btrim(coalesce(_reason,''))) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Scrivi il motivo del rifiuto (massimo 500 caratteri)'; END IF;
 target:=public._customer_link_target(item.customer_record_id);
 IF item.buyer_company_id IS NOT NULL AND target IS DISTINCT FROM item.buyer_company_id THEN RAISE EXCEPTION 'L''abbinamento è cambiato: chiedi una nuova richiesta'; END IF;
 IF target IS NOT NULL THEN PERFORM public._collaboration_lock(target); END IF;
 IF NOT _accept THEN result:='rifiutata';
 ELSIF _as_admin THEN
  SELECT m.id INTO member FROM public.company_members m JOIN auth.users u ON u.id=m.user_id WHERE m.company_id=target AND lower(btrim(u.email))=req.owner_email;
  IF member IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM public.company_members WHERE id=member AND status='attivo') THEN RAISE EXCEPTION 'Accesso disattivato: riattivalo dalla gestione collaboratori prima di approvare'; END IF;
   PERFORM public.manage_company_collaborator(member,'set_roles',ARRAY(SELECT DISTINCT role FROM (SELECT role FROM public.company_member_roles WHERE member_id=member UNION SELECT 'amministratore'::public.app_role) roles));
  ELSE
   SELECT owner_member_id INTO member FROM public.company_ownerships WHERE company_id=target;
   invitation:=public.create_collaborator_invitation(member,'Titolare','Aziende',req.owner_email,ARRAY['amministratore']::public.app_role[]);
   INSERT INTO public.customer_link_access_secrets(item_id,invitation_token) VALUES(item.id,invitation->>'token') ON CONFLICT(item_id) DO UPDATE SET invitation_token=excluded.invitation_token;
  END IF;
  result:='approvata';
 ELSE
  IF target IS NULL THEN target:=public._customer_link_new_company(item.id); END IF;
  IF NOT public.is_company_admin(target) THEN
   IF item.state='approvata' THEN
    SELECT invitation_token INTO token FROM public.customer_link_access_secrets WHERE item_id=item.id;
    IF token IS NULL THEN RAISE EXCEPTION 'Serve una nuova approvazione del titolare'; END IF;
    PERFORM public.accept_collaborator_invitation(token);
    DELETE FROM public.customer_link_access_secrets WHERE item_id=item.id;
   ELSE result:='in_attesa_amministratore'; END IF;
  END IF;
  IF public.is_company_admin(target) THEN
   -- Preserve existing operational relations and their price lists, documents and history.
   SELECT id INTO relation FROM public.supplier_customer_relations WHERE seller_company_id=req.seller_company_id AND buyer_company_id=target AND status='attivo' AND seller_enabled AND buyer_enabled;
   IF relation IS NULL THEN
    IF NOT public.company_sells(req.seller_company_id) THEN RAISE EXCEPTION 'Il fornitore non ha il profilo Vendo attivo'; END IF;
    SELECT id INTO inv FROM public.company_invitations WHERE seller_company_id=req.seller_company_id AND customer_record_id=item.customer_record_id AND email_normalized=req.owner_email AND status='in_attesa' AND expires_at>now() FOR UPDATE;
    IF inv IS NULL THEN
    INSERT INTO public.company_invitations(seller_company_id,customer_record_id,email,email_normalized,token_hash,expires_at,invited_by,price_list_number)
    SELECT req.seller_company_id,item.customer_record_id,req.owner_email,req.owner_email,encode(sha256(gen_random_uuid()::text::bytea),'hex'),req.expires_at,req.created_by,cr.assigned_price_list_number
    FROM public.customer_records cr WHERE cr.id=item.customer_record_id RETURNING id INTO inv;
    END IF;
    PERFORM public.accept_invitation_row(inv,target);
   END IF;
   result:='confermata';
  END IF;
 END IF;
 UPDATE public.customer_link_request_items SET state=result,reason=CASE WHEN result='rifiutata' THEN btrim(_reason) ELSE NULL END,buyer_company_id=target,decided_by=auth.uid(),updated_at=now() WHERE id=item.id;
 INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(req.seller_company_id,'associazione_aziende','Risposta all''associazione aziende',item.legal_name||': '||result||CASE WHEN result='rifiutata' THEN ' — '||btrim(_reason) ELSE '' END,'/vendite/clienti',req.id);
 IF result IN ('in_attesa_amministratore','approvata') THEN
  INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(target,'associazione_aziende','Associazione aziende da completare','Apri la Dashboard per controllare la richiesta di associazione.','/dashboard',req.id);
 END IF;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail) VALUES(req.seller_company_id,auth.uid(),'customer_link.'||result,'customer_link_item',item.id,jsonb_build_object('buyer_company_id',target));
 RETURN result;
END $$;