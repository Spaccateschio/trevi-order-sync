-- Preparazione: il dettaglio della card non blocca mai. Si salva anche senza l'id della U.M. (basta la sigla scritta nell'ordine);
-- se l'ordine non ha U.M. il preparatore ne sceglie una tra quelle dell'azienda e resta solo nella riga di preparazione;
-- se manca la quantità ordinata si prepara lo stesso. L'ordine del cliente non viene mai scritto; lo scarico Danea non è toccato.
DROP FUNCTION IF EXISTS public.manage_order_preparation(uuid, text, text, integer, uuid, integer, uuid, numeric, numeric);
CREATE OR REPLACE FUNCTION public.manage_order_preparation(_order_id uuid, _action text, _source_signature text, _version integer, _item_id uuid DEFAULT NULL::uuid, _line_version integer DEFAULT NULL::integer, _assigned_member_id uuid DEFAULT NULL::uuid, _quantity numeric DEFAULT NULL::numeric, _weight_kg numeric DEFAULT NULL::numeric, _unit_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u_id uuid; u_code text; q numeric; w numeric; st text; prev jsonb; c uuid; o public.purchase_orders; p public.order_preparations; i public.purchase_order_items; ln public.order_preparation_lines; old_data jsonb; new_data jsonb; s text;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.supplier_customer_relations r WHERE r.id=o.relation_id AND r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 IF o.danea_exported_at IS NOT NULL OR o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
 PERFORM 1 FROM public.purchase_order_items WHERE order_id=o.id ORDER BY id FOR UPDATE;
 s := public.preparation_order_signature(o.id);
 IF s IS DISTINCT FROM _source_signature THEN RAISE EXCEPTION 'PREP_SOURCE_CHANGED'; END IF;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 IF p.ready_at IS NOT NULL THEN RAISE EXCEPTION 'PREP_READY'; END IF;
 IF _action NOT IN ('assign','confirm','missing','unlock','ready','correct','add','restore','ready_incomplete') THEN RAISE EXCEPTION 'PREP_INVALID_ACTION'; END IF;
 -- Guardie nuove: assegnare ad altri solo l'amministratore; righe e «Pronto» solo chi ha preso l'ordine.
 IF _action='assign' AND NOT public.is_company_admin(c) THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action <> 'assign' AND NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo') THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action IN ('assign','ready','ready_incomplete') AND coalesce(p.version,0) IS DISTINCT FROM _version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
 IF _action='assign' AND _assigned_member_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=_assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
 IF _action IN ('confirm','missing','unlock','correct','add','restore') THEN
  SELECT * INTO i FROM public.purchase_order_items WHERE id=_item_id AND order_id=o.id;
  IF i.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  SELECT * INTO ln FROM public.order_preparation_lines WHERE item_id=i.id FOR UPDATE;
  IF coalesce(ln.version,0) IS DISTINCT FROM _line_version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
  IF _action='confirm' AND ln.state IN ('confirmed','missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  -- «Non disponibile» con un tocco anche su una riga già compilata: il dato resta nel registro (before_data).
  IF _action='missing' AND ln.state='missing' THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('correct','add') AND (ln.item_id IS NULL OR ln.state<>'confirmed') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='restore' AND (ln.item_id IS NULL OR ln.state<>'missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='unlock' AND (ln.item_id IS NULL OR ln.state='pending') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action IN ('confirm','correct','add') AND (_quantity IS NULL OR _quantity <= 0 OR _quantity >= 'Infinity'::numeric OR (_weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric))) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
  -- U.M. della riga: quella scritta nell'ordine (anche senza id); solo se l'ordine non la indica vale quella scelta dal preparatore
  -- tra le U.M. attive dell'azienda. Un'aggiunta resta sempre nella U.M. già registrata: mai somme tra unità diverse.
  IF nullif(btrim(i.purchase_unit_code),'') IS NOT NULL THEN u_code := i.purchase_unit_code; u_id := i.purchase_unit_id;
  ELSIF _action IN ('confirm','correct') AND nullif(btrim(_unit_code),'') IS NOT NULL THEN
   SELECT u.id,u.code INTO u_id,u_code FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo' AND lower(btrim(u.code))=lower(btrim(_unit_code));
  ELSE u_code := ln.unit_code; u_id := ln.unit_id; END IF;
  IF _action IN ('confirm','correct','add') AND u_code IS NULL THEN RAISE EXCEPTION 'PREP_UNIT_REQUIRED'; END IF;
 END IF;
 IF _action IN ('ready','ready_incomplete') THEN
  IF p.assigned_member_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.purchase_order_items WHERE order_id=o.id) OR (_action='ready' AND EXISTS(SELECT 1 FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id WHERE x.order_id=o.id AND (pl.item_id IS NULL OR pl.state='pending' OR pl.source_signature<>md5(to_jsonb(x)::text)))) THEN RAISE EXCEPTION 'PREP_INCOMPLETE'; END IF;
 END IF;
 -- All rejections above precede the first write; failures below raise and roll back.
 INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT(order_id) DO NOTHING;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 old_data := to_jsonb(p);
 IF _action='assign' THEN
  UPDATE public.order_preparations SET assigned_member_id=_assigned_member_id,version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
 ELSIF _action IN ('ready','ready_incomplete') THEN
  UPDATE public.order_preparations SET ready_at=now(),ready_by=auth.uid(),version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
  -- Chiusura con righe non completate: restano registrate come tali, mai portate a zero.
  IF _action='ready_incomplete' THEN
   new_data := new_data || jsonb_build_object('closed_incomplete', true, 'incomplete_lines', coalesce((
     SELECT jsonb_agg(jsonb_build_object('item_id',x.id,'name',x.product_name,'requested',x.purchase_quantity,'unit_code',x.purchase_unit_code,'prepared',pl.prepared_quantity,'state',coalesce(pl.state,'pending')) ORDER BY x.created_at,x.id)
       FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id
      WHERE x.order_id=o.id AND coalesce(pl.state,'pending')<>'missing' AND (pl.item_id IS NULL OR pl.state='pending' OR pl.prepared_quantity < x.purchase_quantity)),'[]'::jsonb));
  END IF;
 ELSE
  old_data := CASE WHEN ln.item_id IS NULL THEN NULL ELSE to_jsonb(ln) END;
  -- Mai una somma implicita: «add» somma solo su richiesta esplicita, «correct» sostituisce; il dato di prima resta in before_data.
  IF _action IN ('confirm','correct') THEN q := _quantity; w := _weight_kg; st := 'confirmed';
  ELSIF _action='add' THEN q := ln.prepared_quantity + _quantity; w := CASE WHEN _weight_kg IS NULL THEN ln.effective_weight_kg ELSE coalesce(ln.effective_weight_kg,0) + _weight_kg END; st := 'confirmed';
  ELSIF _action='missing' THEN q := NULL; w := NULL; st := 'missing';
  ELSIF _action='restore' THEN
   SELECT e.before_data INTO prev FROM public.order_preparation_events e WHERE e.item_id=i.id AND e.action='missing' ORDER BY e.created_at DESC, e.id DESC LIMIT 1;
   IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN q := (prev->>'prepared_quantity')::numeric; w := (prev->>'effective_weight_kg')::numeric; st := 'confirmed';
   ELSE q := NULL; w := NULL; st := 'pending'; END IF;
  ELSE q := NULL; w := NULL; st := 'pending'; END IF;
  INSERT INTO public.order_preparation_lines(item_id,order_id,company_id,requested_quantity,unit_id,unit_code,prepared_quantity,effective_weight_kg,state,source_signature,version,confirmed_by,confirmed_at)
  VALUES(i.id,o.id,c,i.purchase_quantity,u_id,u_code,q,w,st,md5(to_jsonb(i)::text),coalesce(ln.version,0)+1,CASE WHEN st<>'pending' THEN auth.uid() END,CASE WHEN st<>'pending' THEN now() END)
  ON CONFLICT(item_id) DO UPDATE SET requested_quantity=EXCLUDED.requested_quantity,unit_id=EXCLUDED.unit_id,unit_code=EXCLUDED.unit_code,prepared_quantity=EXCLUDED.prepared_quantity,effective_weight_kg=EXCLUDED.effective_weight_kg,state=EXCLUDED.state,source_signature=EXCLUDED.source_signature,version=EXCLUDED.version,confirmed_by=EXCLUDED.confirmed_by,confirmed_at=EXCLUDED.confirmed_at,updated_at=now()
  RETURNING to_jsonb(order_preparation_lines.*) INTO new_data;
  UPDATE public.order_preparations SET version=version+1,updated_at=now() WHERE order_id=o.id;
 END IF;
 INSERT INTO public.order_preparation_events(order_id,company_id,item_id,action,actor_user_id,assigned_member_id,before_data,after_data) VALUES(o.id,c,CASE WHEN _action IN ('confirm','missing','unlock','correct','add','restore') THEN i.id END,CASE WHEN _action='ready_incomplete' THEN 'ready' ELSE _action END,auth.uid(),CASE WHEN _action='assign' THEN _assigned_member_id ELSE p.assigned_member_id END,old_data,new_data);
 RETURN jsonb_build_object('ok',true);
END $function$;
REVOKE ALL ON FUNCTION public.manage_order_preparation(uuid, text, text, integer, uuid, integer, uuid, numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_order_preparation(uuid, text, text, integer, uuid, integer, uuid, numeric, numeric, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.preparation_bundle(_member_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; result jsonb;
BEGIN
 SELECT company_id INTO c FROM public.company_members WHERE id=_member_id AND user_id=auth.uid() AND status='attivo';
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 SELECT jsonb_build_object('companyId',c,'actorMemberId',_member_id,'actorIsAdmin',public.is_company_admin(c),'units',coalesce((SELECT jsonb_agg(u.code ORDER BY lower(u.code)) FROM public.units_of_measure u WHERE u.company_id=c AND u.status='attivo'),'[]'::jsonb),'members', coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore')) ORDER BY m.id) FROM public.company_members m LEFT JOIN public.profiles p ON p.user_id=m.user_id WHERE m.company_id=c AND m.status='attivo' AND EXISTS (SELECT 1 FROM public.company_member_roles mr WHERE mr.member_id=m.id AND mr.company_id=c AND mr.role IN ('amministratore','operatore'))),'[]'::jsonb), 'orders',coalesce((
 SELECT jsonb_agg(jsonb_build_object('id',o.id,'number',o.number,'customer',coalesce(b.legal_name,'Cliente'),'deliveryDate',o.delivery_date,'timeFrom',o.delivery_time_from,'timeTo',o.delivery_time_to,'address',o.delivery_address_text,'notes',coalesce(o.supplier_notes,o.notes),'exportedAt',o.danea_exported_at,'status',o.status,'sourceSignature',public.preparation_order_signature(o.id),'version',coalesce(op.version,0),'assignedMemberId',op.assigned_member_id,'readyAt',op.ready_at,
 'lines',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.product_name,'code',i.product_code,'requested',i.purchase_quantity,'unitId',coalesce(i.purchase_unit_id,pl.unit_id),'unit',coalesce(nullif(btrim(i.purchase_unit_code),''),pl.unit_code),'orderUnit',nullif(btrim(i.purchase_unit_code),''),'priceUnit',i.price_unit_code,'notes',i.notes,'sellerProductId',l.b2b_item_id,'prepared',pl.prepared_quantity,'weight',pl.effective_weight_kg,'state',coalesce(pl.state,'pending'),'version',coalesce(pl.version,0),'confirmedBy',pl.confirmed_by,'confirmedAt',pl.confirmed_at,'sourceChanged',pl.item_id IS NOT NULL AND pl.source_signature <> md5(to_jsonb(i)::text)) ORDER BY i.created_at,i.id) FROM public.purchase_order_items i LEFT JOIN public.product_supplier_links l ON l.id=i.product_supplier_link_id LEFT JOIN public.order_preparation_lines pl ON pl.item_id=i.id WHERE i.order_id=o.id),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'itemId',e.item_id,'action',e.action,'actorUserId',e.actor_user_id,'actor',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore'),'assignedMemberId',e.assigned_member_id,'before',e.before_data,'after',e.after_data,'at',e.created_at) ORDER BY e.created_at DESC,e.id) FROM public.order_preparation_events e LEFT JOIN public.profiles p ON p.user_id=e.actor_user_id WHERE e.order_id=o.id),'[]'::jsonb))
   || jsonb_build_object('stage',st.stage,'hasDdt',st.has_ddt,'hopperEligible',st.hopper_eligible) ORDER BY o.delivery_date NULLS LAST,o.sent_at DESC)
 FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id=o.relation_id LEFT JOIN public.companies b ON b.id=o.company_id LEFT JOIN public.order_preparations op ON op.order_id=o.id
 LEFT JOIN LATERAL public._order_preparation_stage(c, ARRAY[o.id]) st ON true
 WHERE r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled AND o.sent_at IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')
 ),'[]'::jsonb)) INTO result;
 RETURN result;
END $function$;
