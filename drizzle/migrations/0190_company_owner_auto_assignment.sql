CREATE OR REPLACE FUNCTION public._assign_owner_if_sole_admin(_company_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _member uuid;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  PERFORM public._collaboration_lock(_company_id);
  IF EXISTS(SELECT 1 FROM public.company_ownerships WHERE company_id=_company_id) THEN RETURN false; END IF;
  SELECT m.id INTO _member FROM public.company_members m
   WHERE m.company_id=_company_id AND m.user_id=auth.uid() AND m.status='attivo'
     AND EXISTS(SELECT 1 FROM public.company_member_roles r WHERE r.member_id=m.id AND r.company_id=_company_id AND r.role='amministratore');
  IF _member IS NULL THEN RETURN false; END IF;
  -- Con altri amministratori attivi la scelta del titolare non è automatica.
  IF EXISTS(SELECT 1 FROM public.company_members m JOIN public.company_member_roles r ON r.member_id=m.id
     WHERE m.company_id=_company_id AND m.status='attivo' AND m.id<>_member
       AND r.company_id=_company_id AND r.role='amministratore') THEN RETURN false; END IF;
  PERFORM public.initialize_company_owner(_member, auth.uid());
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public._assign_owner_if_sole_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._assign_owner_if_sole_admin(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.register_company(_legal_name text, _can_buy boolean, _can_sell boolean, _vat_number text DEFAULT NULL::text, _tax_code text DEFAULT NULL::text, _email text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _address_line text DEFAULT NULL::text, _postal_code text DEFAULT NULL::text, _city text DEFAULT NULL::text, _province text DEFAULT NULL::text, _delivery_address_line text DEFAULT NULL::text, _delivery_postal_code text DEFAULT NULL::text, _delivery_city text DEFAULT NULL::text, _delivery_province text DEFAULT NULL::text, _delivery_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _company_id uuid;
  _member_id uuid;
  _address_id uuid;
  _previous_mode text;
  _previous_company text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Autenticazione richiesta'; END IF;
  IF NOT (_can_buy OR _can_sell) THEN RAISE EXCEPTION 'Indica come userai la piattaforma'; END IF;
  IF coalesce(btrim(_legal_name), '') = '' THEN RAISE EXCEPTION 'La ragione sociale è obbligatoria'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('company_registration:'||_uid::text,0));

  IF EXISTS (SELECT 1 FROM public.company_members m WHERE m.user_id = _uid AND m.status = 'attivo') THEN
    RAISE EXCEPTION 'Utente già collegato a un''azienda';
  END IF;

  IF public.normalize_vat(_vat_number) IS NOT NULL
     AND public.company_exists_for_vat(_vat_number) THEN
    RAISE EXCEPTION 'Esiste già un''azienda registrata con questa partita IVA: chiedi al suo amministratore di aggiungerti, oppure verifica il dato inserito';
  END IF;

  INSERT INTO public.companies (
    legal_name, vat_number, tax_code, email, phone,
    address_line, postal_code, city, province,
    delivery_address_line, delivery_postal_code, delivery_city, delivery_province, delivery_notes,
    can_buy, can_sell, created_by
  ) VALUES (
    btrim(_legal_name), NULLIF(_vat_number, ''), NULLIF(_tax_code, ''), NULLIF(_email, ''), NULLIF(_phone, ''),
    NULLIF(_address_line, ''), NULLIF(_postal_code, ''), NULLIF(_city, ''), NULLIF(_province, ''),
    NULLIF(_delivery_address_line, ''), NULLIF(_delivery_postal_code, ''), NULLIF(_delivery_city, ''),
    NULLIF(_delivery_province, ''), NULLIF(_delivery_notes, ''),
    true, false, _uid
  ) RETURNING id INTO _company_id;

  PERFORM public._collaboration_lock(_company_id);
  _previous_mode:=coalesce(current_setting('app.collaboration_mode',true),'');
  _previous_company:=coalesce(current_setting('app.collaboration_company',true),'');
  PERFORM set_config('app.collaboration_company',_company_id::text,true);
  PERFORM set_config('app.collaboration_mode','bootstrap',true);

  INSERT INTO public.company_members (company_id, user_id, status)
  VALUES (_company_id, _uid, 'attivo') RETURNING id INTO _member_id;

  INSERT INTO public.company_member_roles (member_id, company_id, role)
  VALUES (_member_id, _company_id, 'amministratore'::public.app_role);

  PERFORM set_config('app.collaboration_mode',_previous_mode,true);
  PERFORM set_config('app.collaboration_company',_previous_company,true);

  -- Chi crea l'azienda ne diventa titolare nello stesso passaggio.
  PERFORM public.initialize_company_owner(_member_id, _uid);

  INSERT INTO public.company_settings (company_id, display_name)
  VALUES (_company_id, btrim(_legal_name));

  IF coalesce(NULLIF(_address_line, ''), NULLIF(_city, '')) IS NOT NULL THEN
    INSERT INTO public.addresses (company_id, label, address_line, postal_code, city, province, phone, created_by)
    VALUES (_company_id, 'Sede legale', NULLIF(_address_line, ''), NULLIF(_postal_code, ''),
            NULLIF(_city, ''), NULLIF(_province, ''), NULLIF(_phone, ''), _uid)
    RETURNING id INTO _address_id;
    INSERT INTO public.address_functions (address_id, function, is_default)
    VALUES (_address_id, 'sede_legale', true);
  END IF;

  IF coalesce(NULLIF(_delivery_address_line, ''), NULLIF(_delivery_city, '')) IS NOT NULL THEN
    INSERT INTO public.addresses (company_id, label, address_line, postal_code, city, province, notes, created_by)
    VALUES (_company_id, 'Consegna', NULLIF(_delivery_address_line, ''), NULLIF(_delivery_postal_code, ''),
            NULLIF(_delivery_city, ''), NULLIF(_delivery_province, ''), NULLIF(_delivery_notes, ''), _uid)
    RETURNING id INTO _address_id;
    INSERT INTO public.address_functions (address_id, function, is_default)
    VALUES (_address_id, 'consegna', true);
  END IF;

  IF _can_sell THEN
    INSERT INTO public.company_sell_requests (company_id, requested_by, origin)
    VALUES (_company_id, _uid, 'registrazione');
  END IF;

  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, _uid, 'company.registered', 'company', _company_id,
          jsonb_build_object('can_buy', true, 'can_sell', false, 'sell_requested', _can_sell));

  RETURN _company_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public._customer_link_new_company(_item_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
 -- Chi fa nascere l'azienda confermando l'associazione ne diventa titolare.
 PERFORM public.initialize_company_owner(member,auth.uid());
 INSERT INTO public.company_settings(company_id,display_name) VALUES(company,rec.legal_name);
 RETURN company;
END $function$;

CREATE OR REPLACE FUNCTION public.decide_customer_link(_item_id uuid, _accept boolean, _reason text DEFAULT NULL::text, _as_admin boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE item public.customer_link_request_items; req public.customer_link_requests; caller_email text; verified timestamptz; target uuid; invitation jsonb; token text; member uuid; inv uuid; relation uuid; result text; owner_member uuid; owner_user uuid; collab_inv uuid; collab_roles public.app_role[]; prev_mode text; prev_company text; granted boolean:=false;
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
   ELSIF EXISTS(SELECT 1 FROM public.company_members WHERE company_id=target AND user_id=auth.uid()) THEN
    -- Già collaboratore senza ruolo amministratore: la promozione resta al titolare.
    result:='in_attesa_amministratore';
   ELSE
    -- Scelta di Andrea 17/12: l'email indicata dal fornitore diventa amministratore delle aziende associate con la sola conferma del destinatario verificato.
    SELECT o.owner_member_id,m.user_id INTO owner_member,owner_user FROM public.company_ownerships o JOIN public.company_members m ON m.id=o.owner_member_id AND m.company_id=o.company_id AND m.status='attivo' WHERE o.company_id=target;
    IF owner_member IS NULL THEN RAISE EXCEPTION 'Questa azienda non ha un titolare registrato: l''accesso non può essere aperto'; END IF;
    token:=encode(extensions.gen_random_bytes(32),'hex');
    prev_mode:=coalesce(current_setting('app.collaboration_mode',true),''); prev_company:=coalesce(current_setting('app.collaboration_company',true),'');
    PERFORM set_config('app.collaboration_company',target::text,true); PERFORM set_config('app.collaboration_mode','invite',true);
    SELECT id,roles INTO collab_inv,collab_roles FROM public.collaborator_invitations WHERE company_id=target AND email_normalized=req.owner_email AND status='in_attesa' FOR UPDATE;
    IF collab_inv IS NOT NULL THEN
     IF NOT ('amministratore'::public.app_role=ANY(collab_roles)) THEN RAISE EXCEPTION 'Esiste già un invito in attesa con un ruolo diverso: il titolare deve prima annullarlo'; END IF;
     UPDATE public.collaborator_invitations SET expires_at=greatest(expires_at,now()+interval '1 hour') WHERE id=collab_inv;
     DELETE FROM public.collaborator_invitation_secrets WHERE invitation_id=collab_inv;
    ELSE
     INSERT INTO public.collaborator_invitations(company_id,first_name,last_name,email,email_normalized,roles,expires_at,invited_by,invited_by_member_id)
     VALUES(target,'Titolare','Aziende',req.owner_email,req.owner_email,ARRAY['amministratore']::public.app_role[],now()+interval '1 hour',owner_user,owner_member) RETURNING id INTO collab_inv;
    END IF;
    INSERT INTO public.collaborator_invitation_secrets(invitation_id,token_hash) VALUES(collab_inv,encode(extensions.digest(token,'sha256'),'hex'));
    PERFORM set_config('app.collaboration_mode',prev_mode,true); PERFORM set_config('app.collaboration_company',prev_company,true);
    PERFORM public.accept_collaborator_invitation(token);
    DELETE FROM public.customer_link_access_secrets WHERE item_id=item.id;
    granted:=true;
   END IF;
  END IF;
  IF public.is_company_admin(target) THEN
   -- Azienda esistente senza titolare: lo diventa chi conferma solo se è l'unico amministratore attivo.
   PERFORM public._assign_owner_if_sole_admin(target);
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
 IF granted THEN
  INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(target,'associazione_aziende','Nuovo amministratore dall''associazione aziende',req.owner_email||' è ora amministratore di '||item.legal_name||' su richiesta del fornitore.','/dashboard',req.id);
 END IF;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail) VALUES(req.seller_company_id,auth.uid(),'customer_link.'||result,'customer_link_item',item.id,jsonb_build_object('buyer_company_id',target,'admin_granted_without_owner_approval',granted));
 RETURN result;
END $function$;
