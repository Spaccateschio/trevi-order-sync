ALTER TABLE public.purchase_orders ADD COLUMN preparation_delivery_override jsonb;
COMMENT ON COLUMN public.purchase_orders.preparation_delivery_override IS 'Order-only supplier delivery snapshot, written exclusively via supplier_update_order_delivery';
CREATE OR REPLACE FUNCTION public._preparation_can_manage_delivery(_order_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id=o.relation_id WHERE o.id=_order_id AND o.status='inviato' AND public.preparation_actor_allowed(r.seller_company_id) AND NOT EXISTS(SELECT 1 FROM public.supplier_delivery_documents d WHERE d.purchase_order_id=o.id AND d.link_status='collegato' AND (d.in_carico_at IS NOT NULL OR d.consegna_stato='consegnato')));
$$;
REVOKE ALL ON FUNCTION public._preparation_can_manage_delivery(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public._preparation_can_manage_delivery(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public._preparation_delivery_text(_original text,_override jsonb) RETURNS text LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN _override IS NULL THEN _original ELSE nullif(concat_ws(', ',nullif(_override->>'name',''),nullif(_override->>'address',''),nullif(concat_ws(' ',nullif(_override->>'postcode',''),nullif(_override->>'city',''),nullif(_override->>'province','')),''),nullif(_override->>'note','')),'') END;
$$;
REVOKE ALL ON FUNCTION public._preparation_delivery_text(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._preparation_delivery_text(text,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public._guard_preparation_delivery_override() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.preparation_delivery_override IS DISTINCT FROM OLD.preparation_delivery_override AND coalesce(current_setting('app.supplier_delivery_edit',true),'') <> 'on' THEN RAISE EXCEPTION 'Indirizzo modificabile solo dalla Preparazione'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER guard_preparation_delivery_override BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public._guard_preparation_delivery_override();
CREATE OR REPLACE FUNCTION public.supplier_update_order_delivery(_order_id uuid,_date date,_time_from time,_time_to time,_address jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o record; r record; d record; a record; v jsonb; oldtext text; newtext text; k text; olds text; news text;
BEGIN
 SELECT * INTO o FROM public.purchase_orders WHERE id=_order_id FOR UPDATE;
 IF o.id IS NULL THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
 SELECT * INTO r FROM public.supplier_customer_relations WHERE id=o.relation_id;
 IF r.id IS NULL OR NOT public.preparation_actor_allowed(r.seller_company_id) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
 IF NOT public._preparation_can_manage_delivery(o.id) THEN RAISE EXCEPTION 'Ordine già in consegna o non modificabile'; END IF;
 IF _date IS NOT NULL AND _date < public.company_local_today(r.seller_company_id) THEN RAISE EXCEPTION 'La data di consegna non può essere passata'; END IF;
 IF _time_from IS NOT NULL AND _time_to IS NOT NULL AND _time_from>=_time_to THEN RAISE EXCEPTION 'L’orario dalle deve precedere alle'; END IF;
 v:=o.preparation_delivery_override;
 IF _address IS NOT NULL THEN
 IF _address->>'kind'='originale' THEN v:=NULL;
 ELSIF _address->>'kind'='destinazione' THEN
 SELECT * INTO d FROM public.customer_destinations WHERE id=(_address->>'destinationId')::uuid AND seller_company_id=r.seller_company_id AND customer_record_id=r.customer_record_id AND status='attivo' FOR SHARE;
 IF d.id IS NULL THEN RAISE EXCEPTION 'Destinazione non valida per questo cliente'; END IF;
 SELECT * INTO a FROM public.addresses WHERE id=d.address_id AND customer_record_id=r.customer_record_id FOR SHARE;
 IF a.id IS NULL AND NOT d.is_head_office THEN RAISE EXCEPTION 'La destinazione non ha un indirizzo'; END IF;
 v:=jsonb_build_object('kind','destinazione','destination_id',d.id,'status',CASE WHEN d.is_head_office THEN 'sede' ELSE 'destinazione' END,'name',coalesce(a.label,d.label),'address',nullif(concat_ws(' ',a.address_line,a.street_number),''),'postcode',a.postal_code,'city',a.city,'province',a.province,'note',d.notes);
 ELSIF _address->>'kind'='solo_ordine' THEN
 IF nullif(btrim(_address->>'address'),'') IS NULL OR nullif(btrim(_address->>'city'),'') IS NULL OR coalesce(_address->>'postcode','') !~ '^\d{5}$' OR coalesce(_address->>'province','') !~* '^[a-z]{2}$' OR length(coalesce(_address->>'address',''))>200 OR length(coalesce(_address->>'city',''))>100 OR length(coalesce(_address->>'note',''))>500 THEN RAISE EXCEPTION 'Completa via, CAP, città e provincia'; END IF;
 v:=jsonb_build_object('kind','solo_ordine','status','destinazione','name',coalesce((SELECT legal_name FROM public.companies WHERE id=o.company_id),'Cliente'),'address',btrim(_address->>'address'),'postcode',_address->>'postcode','city',btrim(_address->>'city'),'province',upper(_address->>'province'),'note',nullif(btrim(_address->>'note'),''));
 ELSE RAISE EXCEPTION 'Scelta indirizzo non valida'; END IF;
 END IF;
 oldtext:=public._preparation_delivery_text(o.delivery_address_text,o.preparation_delivery_override);
 newtext:=public._preparation_delivery_text(o.delivery_address_text,v);
 IF o.delivery_date IS NOT DISTINCT FROM _date AND o.delivery_time_from IS NOT DISTINCT FROM _time_from AND o.delivery_time_to IS NOT DISTINCT FROM _time_to AND o.preparation_delivery_override IS NOT DISTINCT FROM v THEN RETURN jsonb_build_object('changed',false); END IF;
 PERFORM set_config('app.supplier_delivery_edit','on',true);
 UPDATE public.purchase_orders SET delivery_date=_date,delivery_time_from=_time_from,delivery_time_to=_time_to,preparation_delivery_override=v WHERE id=o.id;
 FOR k,olds,news IN SELECT * FROM (VALUES ('delivery_date',o.delivery_date::text,_date::text),('delivery_time_from',o.delivery_time_from::text,_time_from::text),('delivery_time_to',o.delivery_time_to::text,_time_to::text),('delivery_address',oldtext,newtext)) x(k,olds,news) LOOP
 IF olds IS DISTINCT FROM news THEN
 INSERT INTO public.purchase_order_changes(order_id,buyer_company_id,seller_company_id,field,label,old_value,new_value,changed_by) VALUES(o.id,o.company_id,r.seller_company_id,k,CASE k WHEN 'delivery_date' THEN 'Giorno di consegna' WHEN 'delivery_time_from' THEN 'Orario dalle' WHEN 'delivery_time_to' THEN 'Orario alle' ELSE 'Indirizzo di consegna' END,olds,news,auth.uid());
 END IF;
 END LOOP;
 IF o.preparation_delivery_override IS DISTINCT FROM v AND oldtext IS NOT DISTINCT FROM newtext THEN
 INSERT INTO public.purchase_order_changes(order_id,buyer_company_id,seller_company_id,field,label,old_value,new_value,changed_by) VALUES(o.id,o.company_id,r.seller_company_id,'delivery_address_kind','Tipo indirizzo',coalesce(o.preparation_delivery_override->>'kind','originale'),coalesce(v->>'kind','originale'),auth.uid());
 END IF;
 INSERT INTO public.notifications(company_id,type,title,body,link,entity_id) VALUES(o.company_id,'ordine_consegna_modificata','Consegna ordine '||coalesce(o.number,'')||' modificata',concat_ws(' · ','Consegna: '||coalesce(_date::text,'non indicata'),coalesce(_time_from::text,'')||CASE WHEN _time_to IS NOT NULL THEN '–'||_time_to::text ELSE '' END,newtext),'/acquisti/ordini',o.id);
 PERFORM set_config('app.supplier_delivery_edit','off',true);
 RETURN jsonb_build_object('changed',true,'redownload',o.danea_exported_at IS NOT NULL);
END;
$$;
REVOKE ALL ON FUNCTION public.supplier_update_order_delivery(uuid,date,time,time,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.supplier_update_order_delivery(uuid,date,time,time,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.preparation_order_destinations(_order_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r record;
BEGIN
 SELECT rel.* INTO r FROM public.purchase_orders o JOIN public.supplier_customer_relations rel ON rel.id=o.relation_id WHERE o.id=_order_id;
 IF r.id IS NULL OR NOT public.preparation_actor_allowed(r.seller_company_id) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'label',d.label,'address',concat_ws(', ',concat_ws(' ',a.address_line,a.street_number),concat_ws(' ',a.postal_code,a.city,a.province)),'isHeadOffice',d.is_head_office) ORDER BY d.is_default DESC,d.label,d.id) FROM public.customer_destinations d LEFT JOIN public.addresses a ON a.id=d.address_id AND a.customer_record_id=r.customer_record_id WHERE d.seller_company_id=r.seller_company_id AND d.customer_record_id=r.customer_record_id AND d.status='attivo' AND (a.id IS NOT NULL OR d.is_head_office)), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.preparation_order_destinations(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.preparation_order_destinations(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.preparation_order_actions_bundle(_member_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid;
BEGIN
 SELECT company_id INTO c FROM public.company_members WHERE id=_member_id AND user_id=auth.uid() AND status='attivo';
 IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'Non autorizzato'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',o.id,'address',public._preparation_delivery_text(o.delivery_address_text,o.preparation_delivery_override),'addressKind',o.preparation_delivery_override->>'kind','deliveryOverride',o.preparation_delivery_override,'canManage',public._preparation_can_manage_delivery(o.id),'changes',coalesce((SELECT jsonb_agg(jsonb_build_object('id',ch.id,'order_id',ch.order_id,'company_id',ch.seller_company_id,'action','order_change','actor_user_id',ch.changed_by,'created_at',ch.changed_at,'before_data',jsonb_build_object('label',ch.label,'value',ch.old_value),'after_data',jsonb_build_object('label',ch.label,'value',ch.new_value)) ORDER BY ch.changed_at DESC,ch.id) FROM public.purchase_order_changes ch WHERE ch.order_id=o.id AND ch.seller_company_id=c AND (ch.field LIKE 'delivery_%' OR ch.field='cancelled_by_supplier')), '[]'::jsonb))) FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id=o.relation_id AND r.seller_company_id=c WHERE o.status IN ('inviato','parzialmente_consegnato','consegnato','chiuso')), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.preparation_order_actions_bundle(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.preparation_order_actions_bundle(uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public._danea_order_content_signature(_order_id uuid, _seller uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN po.preparation_delivery_override IS NULL THEN md5(jsonb_build_object(
    'date', po.delivery_date, 'from', po.delivery_time_from, 'to', po.delivery_time_to,
    'address', po.delivery_address_text, 'destination', po.destination_address_id, 'notes', po.notes,
    'lines', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('k', l.j->>'item_id', 'q', trim_scale((l.j->>'quantity')::numeric)::text,
               'u', lower(btrim(COALESCE(l.j->>'unit', ''))), 'c', l.j->>'seller_code', 'n', l.j->>'notes') ORDER BY l.j->>'item_id')
        FROM jsonb_array_elements(public._danea_order_lines(po.id, _seller, false)) l(j)), '[]'::jsonb))::text) ELSE md5(jsonb_build_object('date',po.delivery_date,'from',po.delivery_time_from,'to',po.delivery_time_to,'original_address',po.delivery_address_text,'original_destination',po.destination_address_id,'override',po.preparation_delivery_override,'notes',po.notes,'lines',public._danea_order_lines(po.id,_seller,false))::text) END
  FROM public.purchase_orders po WHERE po.id = _order_id;
$$;
CREATE OR REPLACE FUNCTION public._danea_order_candidate(_order_id uuid, _seller uuid, _station_id uuid, _archive_id uuid, _fresh boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'order_id', po.id,
    'number', po.number,
    'danea_number', CASE WHEN po.danea_number_seller_id = _seller THEN po.danea_number END,
    'already_exported', f.same,
    'legacy_format', f.legacy,
    'downloaded_at', po.danea_exported_at,
    'download_kind', st.kind,
    'needs_redownload', f.needs,
    'incomplete', public._danea_order_incomplete(po.id, _seller),
    'archive_id', cr.archive_id,
    'sent_at', po.sent_at,
    'order_date', (po.sent_at AT TIME ZONE 'Europe/Rome')::date,
    'delivery_date', po.delivery_date,
    'delivery_time_from', po.delivery_time_from,
    'delivery_time_to', po.delivery_time_to,
    'delivery_address_text', public._preparation_delivery_text(po.delivery_address_text,po.preparation_delivery_override),
    'delivery', CASE WHEN po.preparation_delivery_override IS NOT NULL THEN po.preparation_delivery_override WHEN f.same AND f.legacy THEN (
        SELECT e.deliveries -> po.id::text
          FROM public.danea_order_exports e
         WHERE e.station_id = _station_id AND e.company_id = _seller
           AND e.outcome = 'scaricato' AND po.id = ANY(e.order_ids)
         ORDER BY e.created_at DESC LIMIT 1)
      ELSE public._danea_order_delivery(_seller, cr.id, po.destination_address_id) END,
    'notes', po.notes,
    'buyer_name', bc.legal_name,
    'customer', CASE WHEN cr.id IS NULL THEN NULL ELSE jsonb_build_object(
      'code', NULLIF(trim(cr.internal_reference), ''),
      'name', cr.legal_name, 'address', cr.address_line, 'postcode', cr.postal_code,
      'city', cr.city, 'province', cr.province, 'country', cr.country,
      'fiscal_code', cr.tax_code, 'vat_code', cr.vat_number, 'email', cr.email,
      'phone', cr.phone, 'sdi_code', cr.sdi_code, 'pec', cr.pec,
      'archive_ok', _archive_id IS NULL OR cr.archive_id IS NOT DISTINCT FROM _archive_id) END,
    'lines', public._danea_order_lines(po.id, _seller, f.same AND f.legacy))
  FROM public.purchase_orders po
  JOIN public.supplier_customer_relations r ON r.id = po.relation_id AND r.seller_company_id = _seller
  LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id AND cr.seller_company_id = _seller
  LEFT JOIN public.companies bc ON bc.id = po.company_id
  LEFT JOIN public.danea_order_download_state st ON st.order_id = po.id
  CROSS JOIN LATERAL (SELECT public._danea_needs_redownload(po.id, _seller) AS needs) n
  CROSS JOIN LATERAL (
    SELECT n.needs,
           po.danea_exported_at IS NOT NULL AND NOT n.needs AND NOT COALESCE(_fresh, false) AS same,
           COALESCE(st.legacy, true) AS legacy) f
  WHERE po.id = _order_id;
$function$

