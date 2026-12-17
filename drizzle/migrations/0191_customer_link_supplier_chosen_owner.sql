-- Regola di Andrea (17/12): l'email indicata dal fornitore nell'associazione aziende,
-- dopo la propria conferma, è titolare di ogni azienda associata. Il titolare precedente
-- resta amministratore attivo: ogni azienda conserva la propria email di accesso.

-- 1) Protezioni: nuovo modo 'transfer', ammesso solo per cambiare il titolare.
--    Le definizioni vigenti vengono modificate in modo puntuale (ogni sostituzione è verificata).
DO $mig$
DECLARE
  def text;
  PROCEDURE_NOT_USED text;
BEGIN
  -- _collaboration_guard
  def := pg_get_functiondef('public._collaboration_guard()'::regprocedure);
  IF position($a$NOT IN ('manage','bootstrap','initialize','invite_accept')$a$ IN def)=0
     OR position($a$IF _mode<>'initialize' OR TG_OP<>'INSERT' THEN RAISE EXCEPTION 'COLLAB_OWNER_IMMUTABLE'; END IF;$a$ IN def)=0
     OR position($a$IF auth.uid() IS NULL THEN RAISE EXCEPTION 'COLLAB_AUTH_REQUIRED'; END IF;$a$ IN def)=0 THEN
    RAISE EXCEPTION 'MIGRATION_GUARD_PATTERN_NOT_FOUND';
  END IF;
  def := replace(def,
    $a$NOT IN ('manage','bootstrap','initialize','invite_accept')$a$,
    $a$NOT IN ('manage','bootstrap','initialize','invite_accept','transfer')$a$);
  def := replace(def,
    $a$IF _mode<>'initialize' OR TG_OP<>'INSERT' THEN RAISE EXCEPTION 'COLLAB_OWNER_IMMUTABLE'; END IF;$a$,
    $a$IF NOT ((_mode='initialize' AND TG_OP='INSERT')
        OR (_mode='transfer' AND TG_OP='UPDATE' AND NEW.company_id=OLD.company_id
            AND NEW.owner_member_id<>OLD.owner_member_id)) THEN
      RAISE EXCEPTION 'COLLAB_OWNER_IMMUTABLE';
    END IF;$a$);
  def := replace(def,
    $a$IF auth.uid() IS NULL THEN RAISE EXCEPTION 'COLLAB_AUTH_REQUIRED'; END IF;$a$,
    $a$-- 'transfer' vale solo per il titolare: mai per appartenenze o ruoli.
  IF _mode='transfer' THEN RAISE EXCEPTION 'COLLAB_RPC_REQUIRED'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'COLLAB_AUTH_REQUIRED'; END IF;$a$);
  EXECUTE def;

  -- _collaboration_history_guard
  def := pg_get_functiondef('public._collaboration_history_guard()'::regprocedure);
  IF position($a$('manage','bootstrap','initialize','invite','invite_accept')$a$ IN def)=0 THEN
    RAISE EXCEPTION 'MIGRATION_HISTORY_PATTERN_NOT_FOUND';
  END IF;
  def := replace(def,
    $a$('manage','bootstrap','initialize','invite','invite_accept')$a$,
    $a$('manage','bootstrap','initialize','invite','invite_accept','transfer')$a$);
  EXECUTE def;
END
$mig$;

-- 2) Assegnazione del titolare scelto dal fornitore (solo interna alla conferma).
CREATE OR REPLACE FUNCTION public._customer_link_set_owner(_company_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE _member uuid; _current uuid; _previous_mode text; _previous_company text;
BEGIN
  IF _company_id IS NULL OR _user_id IS NULL THEN RAISE EXCEPTION 'COLLAB_INVALID_OWNER'; END IF;
  PERFORM public._collaboration_lock(_company_id);
  SELECT m.id INTO _member FROM public.company_members m
   WHERE m.company_id=_company_id AND m.user_id=_user_id AND m.status='attivo'
     AND EXISTS(SELECT 1 FROM public.company_member_roles r
       WHERE r.member_id=m.id AND r.company_id=_company_id AND r.role='amministratore');
  IF _member IS NULL THEN RAISE EXCEPTION 'COLLAB_INVALID_OWNER'; END IF;
  SELECT o.owner_member_id INTO _current FROM public.company_ownerships o WHERE o.company_id=_company_id FOR UPDATE;
  IF _current IS NULL THEN
    PERFORM public.initialize_company_owner(_member, _user_id);
    RETURN true;
  END IF;
  IF _current=_member THEN RETURN false; END IF;
  -- Il titolare precedente non viene toccato: resta amministratore attivo.
  _previous_mode:=coalesce(current_setting('app.collaboration_mode',true),'');
  _previous_company:=coalesce(current_setting('app.collaboration_company',true),'');
  PERFORM set_config('app.collaboration_company',_company_id::text,true);
  PERFORM set_config('app.collaboration_mode','transfer',true);
  UPDATE public.company_ownerships
     SET owner_member_id=_member, assigned_by=auth.uid(), assigned_at=now()
   WHERE company_id=_company_id;
  PERFORM set_config('app.collaboration_mode',_previous_mode,true);
  PERFORM set_config('app.collaboration_company',_previous_company,true);
  RETURN true;
END;
$function$;
ALTER FUNCTION public._customer_link_set_owner(uuid,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public._customer_link_set_owner(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._customer_link_set_owner(uuid,uuid) TO service_role;

-- 3) Conferma dell'associazione: chi conferma con l'email scelta dal fornitore diventa titolare.
DO $mig$
DECLARE def text;
BEGIN
  def := pg_get_functiondef('public.decide_customer_link(uuid,boolean,text,boolean)'::regprocedure);
  IF position($a$PERFORM public._assign_owner_if_sole_admin(target);$a$ IN def)=0 THEN
    RAISE EXCEPTION 'MIGRATION_DECIDE_PATTERN_NOT_FOUND';
  END IF;
  def := replace(def,
    $a$PERFORM public._assign_owner_if_sole_admin(target);$a$,
    $a$-- Regola 17/12: l'email scelta dal fornitore è titolare delle aziende associate; il titolare precedente resta amministratore.
   IF public._customer_link_set_owner(target,auth.uid()) THEN
    INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(target,'associazione_aziende','Nuovo titolare dall''associazione aziende',req.owner_email||' è ora titolare di '||item.legal_name||' su richiesta del fornitore.','/dashboard',req.id);
   END IF;$a$);
  EXECUTE def;
END
$mig$;

COMMENT ON FUNCTION public._assign_owner_if_sole_admin(uuid) IS 'DEPRECATED: replaced by _customer_link_set_owner';

-- 4) Stessa regola per le associazioni già confermate.
DO $mig$
DECLARE rec record;
BEGIN
  FOR rec IN
    SELECT DISTINCT i.buyer_company_id AS company_id, u.id AS user_id
      FROM public.customer_link_request_items i
      JOIN public.customer_link_requests r ON r.id=i.request_id
      JOIN auth.users u ON lower(btrim(u.email))=r.owner_email
      JOIN public.company_members m ON m.company_id=i.buyer_company_id AND m.user_id=u.id AND m.status='attivo'
     WHERE i.state='confermata' AND i.buyer_company_id IS NOT NULL
       AND EXISTS(SELECT 1 FROM public.company_member_roles x
         WHERE x.member_id=m.id AND x.company_id=m.company_id AND x.role='amministratore')
  LOOP
    PERFORM public._customer_link_set_owner(rec.company_id, rec.user_id);
  END LOOP;
END
$mig$;