CREATE TABLE public.customer_link_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 seller_company_id uuid NOT NULL REFERENCES public.companies(id),
 owner_email text NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
 email_state text NOT NULL DEFAULT 'non_inviata' CHECK (email_state IN ('non_inviata','prenotata','inviata','fallita','sconosciuta'))
);
CREATE TABLE public.customer_link_request_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.customer_link_requests(id),
 seller_company_id uuid NOT NULL REFERENCES public.companies(id),
 customer_record_id uuid NOT NULL REFERENCES public.customer_records(id),
 buyer_company_id uuid REFERENCES public.companies(id),
 legal_name text NOT NULL,
 vat_number text,
 state text NOT NULL DEFAULT 'in_attesa' CHECK (state IN ('in_attesa','in_attesa_amministratore','approvata','confermata','rifiutata','annullata')),
 reason text,
 decided_by uuid,
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(request_id,customer_record_id)
);
CREATE UNIQUE INDEX customer_link_item_pending ON public.customer_link_request_items(customer_record_id) WHERE state IN ('in_attesa','in_attesa_amministratore','approvata');
CREATE INDEX customer_link_requests_seller ON public.customer_link_requests(seller_company_id,created_at,id);
CREATE INDEX customer_link_requests_recipient ON public.customer_link_requests(owner_email,expires_at);
CREATE INDEX customer_link_items_request ON public.customer_link_request_items(request_id);
CREATE INDEX customer_link_items_seller ON public.customer_link_request_items(seller_company_id);
CREATE INDEX customer_link_items_buyer ON public.customer_link_request_items(buyer_company_id);
CREATE INDEX customer_link_items_record ON public.customer_link_request_items(customer_record_id);
CREATE TABLE public.customer_link_access_secrets (
 item_id uuid PRIMARY KEY REFERENCES public.customer_link_request_items(id),
 invitation_token text NOT NULL
);
GRANT ALL ON public.customer_link_requests,public.customer_link_request_items,public.customer_link_access_secrets TO service_role;
REVOKE ALL ON public.customer_link_requests,public.customer_link_request_items,public.customer_link_access_secrets FROM anon,authenticated;
ALTER TABLE public.customer_link_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_link_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_link_access_secrets ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.customer_link_access_secrets IS 'Private invitation tokens: no client reads; consumed only inside authenticated decision RPC.';

CREATE FUNCTION public._customer_link_target(_record_id uuid) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result uuid; matches integer; rec public.customer_records;
BEGIN
 SELECT * INTO rec FROM public.customer_records WHERE id=_record_id;
 SELECT buyer_company_id INTO result FROM public.supplier_customer_relations WHERE customer_record_id=rec.id AND seller_company_id=rec.seller_company_id;
 IF result IS NOT NULL THEN RETURN result; END IF;
 IF rec.vat_normalized IS NULL THEN RETURN NULL; END IF;
 SELECT count(*),min(id::text)::uuid INTO matches,result FROM public.companies WHERE vat_normalized=rec.vat_normalized AND id<>rec.seller_company_id;
 IF matches>1 THEN RAISE EXCEPTION 'Più aziende hanno questa partita IVA: prima correggi l''abbinamento'; END IF;
 RETURN result;
END $$;

CREATE FUNCTION public.request_customer_link(_record_ids uuid[],_owner_email text,_color text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE batch uuid; company uuid; record_id uuid; target uuid; rec public.customer_records; group_id uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 -- Existing RPC validates every selected record, the seller administrator and the group colour.
 group_id:=public.associate_customer_records(_record_ids,_owner_email,_color);
 SELECT seller_company_id INTO company FROM public.customer_link_groups WHERE id=group_id;
 IF NOT public.company_sells(company) THEN RAISE EXCEPTION 'Il fornitore non ha il profilo Vendo attivo'; END IF;
 IF EXISTS(SELECT 1 FROM public.customer_link_requests WHERE seller_company_id=company AND owner_email=lower(btrim(_owner_email)) AND created_at>now()-interval '1 minute') THEN RAISE EXCEPTION 'Attendi un minuto prima di reinviare'; END IF;
 IF (SELECT count(*) FROM public.customer_link_requests WHERE seller_company_id=company AND owner_email=lower(btrim(_owner_email)) AND created_at>now()-interval '24 hours')>=5 THEN RAISE EXCEPTION 'Massimo 5 richieste al giorno per destinatario'; END IF;
 UPDATE public.customer_link_request_items SET state='annullata',updated_at=now()
 WHERE customer_record_id=ANY(_record_ids) AND state IN ('in_attesa','in_attesa_amministratore','approvata');
 INSERT INTO public.customer_link_requests(seller_company_id,owner_email,created_by) VALUES(company,lower(btrim(_owner_email)),auth.uid()) RETURNING id INTO batch;
 FOR record_id IN SELECT DISTINCT unnest(_record_ids) LOOP
  SELECT * INTO rec FROM public.customer_records WHERE id=record_id;
  target:=public._customer_link_target(record_id);
  INSERT INTO public.customer_link_request_items(request_id,seller_company_id,customer_record_id,buyer_company_id,legal_name,vat_number)
  VALUES(batch,company,record_id,target,rec.legal_name,rec.vat_number);
 END LOOP;
 INSERT INTO public.notifications(company_id,type,title,body,link,entity_id)
 SELECT DISTINCT buyer_company_id,'associazione_aziende','Richiesta di associazione aziende','Il tuo fornitore ha proposto un gruppo di aziende. Apri la Dashboard per rispondere.','/dashboard',batch
 FROM public.customer_link_request_items WHERE request_id=batch AND buyer_company_id IS NOT NULL;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
 VALUES(company,auth.uid(),'customer_link.requested','customer_link_request',batch,jsonb_build_object('records',_record_ids));
 RETURN batch;
END $$;

CREATE FUNCTION public.customer_link_inbox(_seller_company_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE email text; verified timestamptz; result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 SELECT lower(btrim(u.email)),u.email_confirmed_at INTO email,verified FROM auth.users u WHERE u.id=auth.uid();
 IF verified IS NULL THEN RAISE EXCEPTION 'Verifica prima la tua email'; END IF;
 IF _seller_company_id IS NOT NULL AND NOT public.is_company_member(_seller_company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
 SELECT coalesce(jsonb_agg(row_data ORDER BY created_at DESC),'[]'::jsonb) INTO result FROM (
 SELECT r.created_at,jsonb_build_object('id',r.id,'supplierName',c.legal_name,'ownerEmail',r.owner_email,'expiresAt',r.expires_at,'emailState',r.email_state,
 'items',(SELECT jsonb_agg(jsonb_build_object('id',i.id,'recordId',i.customer_record_id,'name',i.legal_name,'vat',i.vat_number,'state',i.state,'reason',i.reason,
 'canApprove',coalesce(public.is_company_owner(i.buyer_company_id),false),'recipient',r.owner_email=email) ORDER BY i.legal_name,i.id)
 FROM public.customer_link_request_items i WHERE i.request_id=r.id AND
 ((_seller_company_id IS NOT NULL AND r.seller_company_id=_seller_company_id) OR r.owner_email=email OR public.is_company_admin(i.buyer_company_id)))) AS row_data
 FROM public.customer_link_requests r JOIN public.companies c ON c.id=r.seller_company_id
 WHERE (_seller_company_id IS NOT NULL AND r.seller_company_id=_seller_company_id) OR
 (_seller_company_id IS NULL AND r.expires_at>now() AND EXISTS(SELECT 1 FROM public.customer_link_request_items i WHERE i.request_id=r.id AND i.state IN ('in_attesa','in_attesa_amministratore','approvata') AND (r.owner_email=email OR public.is_company_admin(i.buyer_company_id))))
 ORDER BY r.created_at DESC,r.id DESC LIMIT 100
 ) sub;
 RETURN result;
END $$;

-- Only explicit acceptance of a supplier invitation can create a missing company.
-- Existing companies are never claimed from their email or VAT alone.
CREATE FUNCTION public._customer_link_new_company(_item_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rec public.customer_records; company uuid; member uuid; prev_mode text; prev_company text;
BEGIN
 SELECT cr.* INTO rec FROM public.customer_records cr JOIN public.customer_link_request_items i ON i.customer_record_id=cr.id WHERE i.id=_item_id;
 IF rec.vat_normalized IS NULL THEN RAISE EXCEPTION 'Manca la partita IVA: chiedi al fornitore di completare la scheda'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('customer_link_vat:'||rec.vat_normalized,0));
 IF public.company_exists_for_vat(rec.vat_number) THEN RAISE EXCEPTION 'L''azienda è già registrata: aggiorna e chiedi l''approvazione al titolare'; END IF;
 INSERT INTO public.companies(legal_name,vat_number,tax_code,email,phone,address_line,postal_code,city,province,can_buy,can_sell,created_by)
 VALUES(rec.legal_name,rec.vat_number,rec.tax_code,rec.email,rec.phone,rec.address_line,rec.postal_code,rec.city,rec.province,true,false,auth.uid()) RETURNING id INTO company;
 PERFORM public._collaboration_lock(company);
 prev_mode:=coalesce(current_setting('app.collaboration_mode',true),''); prev_company:=coalesce(current_setting('app.collaboration_company',true),'');
 PERFORM set_config('app.collaboration_company',company::text,true); PERFORM set_config('app.collaboration_mode','bootstrap',true);
 INSERT INTO public.company_members(company_id,user_id,status) VALUES(company,auth.uid(),'attivo') RETURNING id INTO member;
 INSERT INTO public.company_member_roles(member_id,company_id,role) VALUES(member,company,'amministratore');
 PERFORM set_config('app.collaboration_mode',prev_mode,true); PERFORM set_config('app.collaboration_company',prev_company,true);
 INSERT INTO public.company_settings(company_id,display_name) VALUES(company,rec.legal_name);
 RETURN company;
END $$;

CREATE FUNCTION public.decide_customer_link(_item_id uuid,_accept boolean,_reason text DEFAULT NULL,_as_admin boolean DEFAULT false) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE item public.customer_link_request_items; req public.customer_link_requests; email text; verified timestamptz; target uuid; invitation jsonb; token text; member uuid; inv uuid; relation uuid; result text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 SELECT lower(btrim(u.email)),u.email_confirmed_at INTO email,verified FROM auth.users u WHERE u.id=auth.uid();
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
  IF email IS DISTINCT FROM req.owner_email THEN RAISE EXCEPTION 'Accedi con l''email destinataria della richiesta'; END IF;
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

CREATE FUNCTION public.reserve_customer_link_email(_request_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE req public.customer_link_requests;
BEGIN
 SELECT * INTO req FROM public.customer_link_requests WHERE id=_request_id FOR UPDATE;
 IF auth.uid() IS NULL OR req.id IS NULL OR NOT public.is_company_admin(req.seller_company_id) THEN RAISE EXCEPTION 'Invio non consentito'; END IF;
 IF req.expires_at<=now() OR req.email_state<>'non_inviata' THEN RAISE EXCEPTION 'Invio già prenotato o richiesta scaduta'; END IF;
 UPDATE public.customer_link_requests SET email_state='prenotata' WHERE id=req.id;
 RETURN jsonb_build_object('recipient',req.owner_email,'sellerName',(SELECT legal_name FROM public.companies WHERE id=req.seller_company_id),'companies',(SELECT jsonb_agg(legal_name ORDER BY legal_name) FROM public.customer_link_request_items WHERE request_id=req.id));
END $$;
CREATE FUNCTION public.finish_customer_link_email(_request_id uuid,_state text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _state NOT IN ('inviata','fallita','sconosciuta') THEN RAISE EXCEPTION 'Esito non valido'; END IF;
 UPDATE public.customer_link_requests SET email_state=_state WHERE id=_request_id AND email_state='prenotata';
END $$;
REVOKE ALL ON FUNCTION public._customer_link_target(uuid),public._customer_link_new_company(uuid),public.finish_customer_link_email(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_customer_link_email(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.request_customer_link(uuid[],text,text),public.customer_link_inbox(uuid),public.decide_customer_link(uuid,boolean,text,boolean),public.reserve_customer_link_email(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_customer_link(uuid[],text,text),public.customer_link_inbox(uuid),public.decide_customer_link(uuid,boolean,text,boolean),public.reserve_customer_link_email(uuid) TO authenticated;

CREATE FUNCTION public.unlink_customer_link(_record_ids uuid[]) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE removed integer;
BEGIN
 removed:=public.unlink_customer_records(_record_ids);
 UPDATE public.customer_link_request_items SET state='annullata',updated_at=now() WHERE customer_record_id=ANY(_record_ids) AND public.is_company_admin(seller_company_id) AND state IN ('in_attesa','in_attesa_amministratore','approvata');
 RETURN removed;
END $$;
REVOKE ALL ON FUNCTION public.unlink_customer_link(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unlink_customer_link(uuid[]) TO authenticated;
