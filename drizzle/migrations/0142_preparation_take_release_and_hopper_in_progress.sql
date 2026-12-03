-- 1. Regola unica: le tramogge servono solo ordini «In lavorazione» non scaricati da Danea.
CREATE OR REPLACE FUNCTION public._order_preparation_stage(_company_id uuid, _order_ids uuid[])
 RETURNS TABLE(order_id uuid, stage text, taken_by_member_id uuid, has_ddt boolean, danea_exported boolean, hopper_eligible boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT x.id, x.stage, x.assigned_member_id, x.has_ddt, x.danea_exported,
         x.stage = 'in_lavorazione' AND NOT x.danea_exported
    FROM (
      SELECT o.id, op.assigned_member_id, d.has_ddt, o.danea_exported_at IS NOT NULL AS danea_exported,
             CASE WHEN op.ready_at IS NOT NULL OR d.has_ddt THEN 'pronto'
                  WHEN op.assigned_member_id IS NOT NULL
                    OR EXISTS (SELECT 1 FROM public.order_preparation_lines pl WHERE pl.order_id = o.id AND pl.state <> 'pending') THEN 'in_lavorazione'
                  ELSE 'da_preparare' END AS stage
        FROM public.purchase_orders o
        JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = _company_id
        LEFT JOIN public.order_preparations op ON op.order_id = o.id
        CROSS JOIN LATERAL (
          SELECT EXISTS (SELECT 1 FROM public.supplier_delivery_documents sd
                          WHERE sd.purchase_order_id = o.id AND sd.link_status = 'collegato' AND sd.seller_company_id = _company_id) AS has_ddt) d
       WHERE o.id = ANY (_order_ids)) x;
$function$;

-- 2. Lampadina: accesa (active) solo se l'ordine è servibile; spenta con codice scheda su «Da preparare»; nulla su «Pronti».
DROP FUNCTION public.order_item_hoppers(uuid[]);
CREATE FUNCTION public.order_item_hoppers(_order_ids uuid[])
 RETURNS TABLE(item_id uuid, board_code text, hopper_name text, manual_reason text, active boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT m.item_id, m.board_code, m.hopper_name, m.manual_reason, st.hopper_eligible
    FROM (SELECT DISTINCT r.seller_company_id AS c
            FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
           WHERE o.id = ANY (_order_ids) AND public.is_company_member(r.seller_company_id)) s
    CROSS JOIN LATERAL public._hopper_item_matches(s.c, _order_ids) m
    JOIN LATERAL public._order_preparation_stage(s.c, _order_ids) st ON st.order_id = m.order_id AND st.stage IN ('da_preparare', 'in_lavorazione')
   WHERE m.hopper_id IS NOT NULL;
$function$;
REVOKE ALL ON FUNCTION public.order_item_hoppers(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.order_item_hoppers(uuid[]) TO authenticated, service_role;

-- 3. Elenco Preparazione: aggiunge chi sta guardando (per «Preso da me» e per i comandi dell'amministratore).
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
 SELECT jsonb_build_object('companyId',c,'actorMemberId',_member_id,'actorIsAdmin',public.is_company_admin(c),'members', coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore')) ORDER BY m.id) FROM public.company_members m LEFT JOIN public.profiles p ON p.user_id=m.user_id WHERE m.company_id=c AND m.status='attivo' AND EXISTS (SELECT 1 FROM public.company_member_roles mr WHERE mr.member_id=m.id AND mr.company_id=c AND mr.role IN ('amministratore','operatore'))),'[]'::jsonb), 'orders',coalesce((
 SELECT jsonb_agg(jsonb_build_object('id',o.id,'number',o.number,'customer',coalesce(b.legal_name,'Cliente'),'deliveryDate',o.delivery_date,'timeFrom',o.delivery_time_from,'timeTo',o.delivery_time_to,'address',o.delivery_address_text,'notes',coalesce(o.supplier_notes,o.notes),'exportedAt',o.danea_exported_at,'status',o.status,'sourceSignature',public.preparation_order_signature(o.id),'version',coalesce(op.version,0),'assignedMemberId',op.assigned_member_id,'readyAt',op.ready_at,
 'lines',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.product_name,'code',i.product_code,'requested',i.purchase_quantity,'unitId',i.purchase_unit_id,'unit',i.purchase_unit_code,'notes',i.notes,'sellerProductId',l.b2b_item_id,'prepared',pl.prepared_quantity,'weight',pl.effective_weight_kg,'state',coalesce(pl.state,'pending'),'version',coalesce(pl.version,0),'confirmedBy',pl.confirmed_by,'confirmedAt',pl.confirmed_at,'sourceChanged',pl.item_id IS NOT NULL AND pl.source_signature <> md5(to_jsonb(i)::text)) ORDER BY i.created_at,i.id) FROM public.purchase_order_items i LEFT JOIN public.product_supplier_links l ON l.id=i.product_supplier_link_id LEFT JOIN public.order_preparation_lines pl ON pl.item_id=i.id WHERE i.order_id=o.id),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'itemId',e.item_id,'action',e.action,'actorUserId',e.actor_user_id,'actor',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore'),'assignedMemberId',e.assigned_member_id,'before',e.before_data,'after',e.after_data,'at',e.created_at) ORDER BY e.created_at DESC,e.id) FROM public.order_preparation_events e LEFT JOIN public.profiles p ON p.user_id=e.actor_user_id WHERE e.order_id=o.id),'[]'::jsonb))
   || jsonb_build_object('stage',st.stage,'hasDdt',st.has_ddt,'hopperEligible',st.hopper_eligible) ORDER BY o.delivery_date NULLS LAST,o.sent_at DESC)
 FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id=o.relation_id LEFT JOIN public.companies b ON b.id=o.company_id LEFT JOIN public.order_preparations op ON op.order_id=o.id
 LEFT JOIN LATERAL public._order_preparation_stage(c, ARRAY[o.id]) st ON true
 WHERE r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled AND o.sent_at IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')
 ),'[]'::jsonb)) INTO result;
 RETURN result;
END $function$;

-- 4. Presa atomica: chi entra in un ordine non preso lo prende. Ammessa anche sugli ordini scaricati da Danea.
CREATE OR REPLACE FUNCTION public.take_order_preparation(_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; me uuid; o public.purchase_orders; p public.order_preparations; old_data jsonb; new_data jsonb;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 SELECT m.id INTO me FROM public.company_members m WHERE m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo' ORDER BY m.created_at, m.id LIMIT 1;
 IF me IS NULL THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id;
 IF NOT EXISTS(SELECT 1 FROM public.supplier_customer_relations r WHERE r.id=o.relation_id AND r.seller_company_id=c AND r.status='attivo' AND r.seller_enabled AND r.buyer_enabled) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 IF o.sent_at IS NULL OR o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'PREP_LOCKED'; END IF;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 -- Uscite senza modifiche: tutte prima della prima scrittura.
 IF p.assigned_member_id = me THEN RETURN jsonb_build_object('result','already_mine','memberId',me); END IF;
 IF p.assigned_member_id IS NOT NULL THEN
  RETURN jsonb_build_object('result','taken_by_other','memberId',p.assigned_member_id,'name',
   (SELECT coalesce(nullif(trim(concat_ws(' ',pr.first_name,pr.last_name)),''),'Operatore') FROM public.company_members m LEFT JOIN public.profiles pr ON pr.user_id=m.user_id WHERE m.id=p.assigned_member_id));
 END IF;
 IF EXISTS (SELECT 1 FROM public._order_preparation_stage(c, ARRAY[o.id]) st WHERE st.stage='pronto') THEN RETURN jsonb_build_object('result','ready'); END IF;
 old_data := CASE WHEN p.order_id IS NULL THEN NULL ELSE to_jsonb(p) END;
 INSERT INTO public.order_preparations(order_id,company_id,assigned_member_id,version) VALUES(o.id,c,me,1)
 ON CONFLICT(order_id) DO UPDATE SET assigned_member_id=me,version=order_preparations.version+1,updated_at=now() WHERE order_preparations.assigned_member_id IS NULL
 RETURNING to_jsonb(order_preparations.*) INTO new_data;
 IF new_data IS NULL THEN RAISE EXCEPTION 'PREP_TAKEN'; END IF;
 INSERT INTO public.order_preparation_events(order_id,company_id,item_id,action,actor_user_id,assigned_member_id,before_data,after_data) VALUES(o.id,c,NULL,'take',auth.uid(),me,old_data,new_data);
 RETURN jsonb_build_object('result','taken','memberId',me);
END $function$;
REVOKE ALL ON FUNCTION public.take_order_preparation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.take_order_preparation(uuid) TO authenticated;

-- 5. Rilascio: solo chi ha preso l'ordine o un amministratore.
CREATE OR REPLACE FUNCTION public.release_order_preparation(_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; p public.order_preparations; old_data jsonb; new_data jsonb;
BEGIN
 c := public.order_supplier_company(_order_id);
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('danea_orders:'||c::text));
 SELECT * INTO p FROM public.order_preparations WHERE order_id=_order_id AND company_id=c FOR UPDATE;
 IF p.order_id IS NULL OR p.assigned_member_id IS NULL THEN RETURN jsonb_build_object('result','not_taken'); END IF;
 IF p.ready_at IS NOT NULL THEN RAISE EXCEPTION 'PREP_READY'; END IF;
 IF NOT (public.is_company_admin(c) OR EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.user_id=auth.uid() AND m.status='attivo')) THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 old_data := to_jsonb(p);
 UPDATE public.order_preparations SET assigned_member_id=NULL,version=version+1,updated_at=now() WHERE order_id=_order_id RETURNING to_jsonb(order_preparations.*) INTO new_data;
 INSERT INTO public.order_preparation_events(order_id,company_id,item_id,action,actor_user_id,assigned_member_id,before_data,after_data) VALUES(_order_id,c,NULL,'release',auth.uid(),p.assigned_member_id,old_data,new_data);
 RETURN jsonb_build_object('result','released');
END $function$;
REVOKE ALL ON FUNCTION public.release_order_preparation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_order_preparation(uuid) TO authenticated;

-- 6. Preparazione: stessa funzione di prima con due sole guardie in più (PREP_NOT_OWNER), prima della prima scrittura.
CREATE OR REPLACE FUNCTION public.manage_order_preparation(_order_id uuid, _action text, _source_signature text, _version integer, _item_id uuid DEFAULT NULL::uuid, _line_version integer DEFAULT NULL::integer, _assigned_member_id uuid DEFAULT NULL::uuid, _quantity numeric DEFAULT NULL::numeric, _weight_kg numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; o public.purchase_orders; p public.order_preparations; i public.purchase_order_items; ln public.order_preparation_lines; old_data jsonb; new_data jsonb; s text;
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
 IF _action NOT IN ('assign','confirm','missing','unlock','ready') THEN RAISE EXCEPTION 'PREP_INVALID_ACTION'; END IF;
 -- Guardie nuove: assegnare ad altri solo l'amministratore; righe e «Pronto» solo chi ha preso l'ordine.
 IF _action='assign' AND NOT public.is_company_admin(c) THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action IN ('confirm','missing','unlock','ready') AND NOT EXISTS (SELECT 1 FROM public.company_members m WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.user_id=auth.uid() AND m.status='attivo') THEN RAISE EXCEPTION 'PREP_NOT_OWNER'; END IF;
 IF _action IN ('assign','ready') AND coalesce(p.version,0) IS DISTINCT FROM _version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
 IF _action='assign' AND _assigned_member_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=_assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
 IF _action IN ('confirm','missing','unlock') THEN
  SELECT * INTO i FROM public.purchase_order_items WHERE id=_item_id AND order_id=o.id;
  IF i.id IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_LINE'; END IF;
  SELECT * INTO ln FROM public.order_preparation_lines WHERE item_id=i.id FOR UPDATE;
  IF coalesce(ln.version,0) IS DISTINCT FROM _line_version THEN RAISE EXCEPTION 'PREP_CONFLICT'; END IF;
  IF _action IN ('confirm','missing') AND ln.state IN ('confirmed','missing') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='unlock' AND (ln.item_id IS NULL OR ln.state='pending') THEN RAISE EXCEPTION 'PREP_LINE_LOCKED'; END IF;
  IF _action='confirm' AND (i.purchase_quantity IS NULL OR i.purchase_unit_code IS NULL OR i.purchase_unit_id IS NULL OR _quantity IS NULL OR _quantity <= 0 OR _quantity >= 'Infinity'::numeric OR (_weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric))) THEN RAISE EXCEPTION 'PREP_INVALID_QUANTITY'; END IF;
 END IF;
 IF _action='ready' THEN
  IF p.assigned_member_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.company_members m JOIN public.company_member_roles mr ON mr.member_id=m.id AND mr.company_id=m.company_id WHERE m.id=p.assigned_member_id AND m.company_id=c AND m.status='attivo' AND mr.role IN ('amministratore','operatore')) THEN RAISE EXCEPTION 'PREP_INVALID_MEMBER'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.purchase_order_items WHERE order_id=o.id) OR EXISTS(SELECT 1 FROM public.purchase_order_items x LEFT JOIN public.order_preparation_lines pl ON pl.item_id=x.id WHERE x.order_id=o.id AND (pl.item_id IS NULL OR pl.state='pending' OR pl.source_signature<>md5(to_jsonb(x)::text))) THEN RAISE EXCEPTION 'PREP_INCOMPLETE'; END IF;
 END IF;
 -- All rejections above precede the first write; failures below raise and roll back.
 INSERT INTO public.order_preparations(order_id,company_id) VALUES(o.id,c) ON CONFLICT(order_id) DO NOTHING;
 SELECT * INTO p FROM public.order_preparations WHERE order_id=o.id FOR UPDATE;
 old_data := to_jsonb(p);
 IF _action='assign' THEN
  UPDATE public.order_preparations SET assigned_member_id=_assigned_member_id,version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
 ELSIF _action='ready' THEN
  UPDATE public.order_preparations SET ready_at=now(),ready_by=auth.uid(),version=version+1,updated_at=now() WHERE order_id=o.id RETURNING to_jsonb(order_preparations.*) INTO new_data;
 ELSE
  old_data := CASE WHEN ln.item_id IS NULL THEN NULL ELSE to_jsonb(ln) END;
  INSERT INTO public.order_preparation_lines(item_id,order_id,company_id,requested_quantity,unit_id,unit_code,prepared_quantity,effective_weight_kg,state,source_signature,version,confirmed_by,confirmed_at)
  VALUES(i.id,o.id,c,i.purchase_quantity,i.purchase_unit_id,i.purchase_unit_code,CASE WHEN _action='confirm' THEN _quantity ELSE NULL END,CASE WHEN _action='confirm' THEN _weight_kg ELSE NULL END,CASE _action WHEN 'confirm' THEN 'confirmed' WHEN 'missing' THEN 'missing' ELSE 'pending' END,md5(to_jsonb(i)::text),coalesce(ln.version,0)+1,CASE WHEN _action<>'unlock' THEN auth.uid() END,CASE WHEN _action<>'unlock' THEN now() END)
  ON CONFLICT(item_id) DO UPDATE SET requested_quantity=EXCLUDED.requested_quantity,unit_id=EXCLUDED.unit_id,unit_code=EXCLUDED.unit_code,prepared_quantity=EXCLUDED.prepared_quantity,effective_weight_kg=EXCLUDED.effective_weight_kg,state=EXCLUDED.state,source_signature=EXCLUDED.source_signature,version=EXCLUDED.version,confirmed_by=EXCLUDED.confirmed_by,confirmed_at=EXCLUDED.confirmed_at,updated_at=now()
  RETURNING to_jsonb(order_preparation_lines.*) INTO new_data;
  UPDATE public.order_preparations SET version=version+1,updated_at=now() WHERE order_id=o.id;
 END IF;
 INSERT INTO public.order_preparation_events(order_id,company_id,item_id,action,actor_user_id,assigned_member_id,before_data,after_data) VALUES(o.id,c,CASE WHEN _action IN ('confirm','missing','unlock') THEN i.id END,_action,auth.uid(),CASE WHEN _action='assign' THEN _assigned_member_id ELSE p.assigned_member_id END,old_data,new_data);
 RETURN jsonb_build_object('ok',true);
END $function$;