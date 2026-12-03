-- Passaggio di preparazione: una sola regola, sola lettura.
CREATE OR REPLACE FUNCTION public._order_preparation_stage(_company_id uuid, _order_ids uuid[])
 RETURNS TABLE(order_id uuid, stage text, taken_by_member_id uuid, has_ddt boolean, danea_exported boolean, hopper_eligible boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT x.id, x.stage, x.assigned_member_id, x.has_ddt, x.danea_exported,
         x.stage = 'da_preparare' AND NOT x.danea_exported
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
REVOKE ALL ON FUNCTION public._order_preparation_stage(uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._order_preparation_stage(uuid, uuid[]) TO service_role;

-- Lettura per «Ordini clienti»: solo membri dell'azienda venditrice.
CREATE OR REPLACE FUNCTION public.order_preparation_stage(_order_ids uuid[])
 RETURNS TABLE(order_id uuid, stage text, taken_by_member_id uuid, has_ddt boolean, danea_exported boolean, hopper_eligible boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT st.order_id, st.stage, st.taken_by_member_id, st.has_ddt, st.danea_exported, st.hopper_eligible
    FROM (SELECT DISTINCT r.seller_company_id AS c
            FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
           WHERE o.id = ANY (_order_ids) AND public.is_company_member(r.seller_company_id)) s
    CROSS JOIN LATERAL public._order_preparation_stage(s.c, _order_ids) st;
$function$;
REVOKE ALL ON FUNCTION public.order_preparation_stage(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.order_preparation_stage(uuid[]) TO authenticated, service_role;

-- Preparazione: stesso elenco di prima, con il passaggio calcolato dalla regola condivisa.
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
 SELECT jsonb_build_object('companyId',c,'members', coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),'Operatore')) ORDER BY m.id) FROM public.company_members m LEFT JOIN public.profiles p ON p.user_id=m.user_id WHERE m.company_id=c AND m.status='attivo' AND EXISTS (SELECT 1 FROM public.company_member_roles mr WHERE mr.member_id=m.id AND mr.company_id=c AND mr.role IN ('amministratore','operatore'))),'[]'::jsonb), 'orders',coalesce((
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

-- Lampadina: stesso abbinamento, solo ordini «Da preparare» non scaricati da Danea.
CREATE OR REPLACE FUNCTION public.order_item_hoppers(_order_ids uuid[])
 RETURNS TABLE(item_id uuid, board_code text, hopper_name text, manual_reason text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT m.item_id, m.board_code, m.hopper_name, m.manual_reason
    FROM (SELECT DISTINCT r.seller_company_id AS c
            FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
           WHERE o.id = ANY (_order_ids) AND public.is_company_member(r.seller_company_id)) s
    CROSS JOIN LATERAL public._hopper_item_matches(s.c, _order_ids) m
    JOIN LATERAL public._order_preparation_stage(s.c, _order_ids) st ON st.order_id = m.order_id AND st.hopper_eligible
   WHERE m.hopper_id IS NOT NULL;
$function$;

-- Porta delle tramogge: stessa coda, solo ordini «Da preparare» non scaricati da Danea.
CREATE OR REPLACE FUNCTION public.hopper_next_order(_company_id uuid, _after uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_after_sent timestamptz; v_after_id uuid; v_order uuid; result jsonb;
BEGIN
  IF _after IS NOT NULL THEN
    SELECT o.sent_at, o.id INTO v_after_sent, v_after_id
      FROM public.purchase_orders o JOIN public.supplier_customer_relations r ON r.id = o.relation_id
     WHERE o.id = _after AND r.seller_company_id = _company_id;
  END IF;
  SELECT o.id INTO v_order
    FROM public.purchase_orders o
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id
    LEFT JOIN public.order_preparations op ON op.order_id = o.id
   WHERE r.seller_company_id = _company_id AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled
     AND o.sent_at IS NOT NULL AND o.status = 'inviato' AND o.origin = 'cliente' AND op.ready_at IS NULL
     AND EXISTS (SELECT 1 FROM public._order_preparation_stage(_company_id, ARRAY[o.id]) st WHERE st.hopper_eligible)
     AND (v_after_id IS NULL OR (o.sent_at, o.id) > (v_after_sent, v_after_id))
     AND EXISTS (SELECT 1 FROM public._hopper_item_matches(_company_id, ARRAY[o.id]) m WHERE m.hopper_id IS NOT NULL AND m.manual_reason IS NULL)
   ORDER BY o.sent_at, o.id LIMIT 1;
  IF v_order IS NULL THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'id', o.id, 'number', o.number, 'deliveryDate', o.delivery_date,
    'legalName', coalesce(b.legal_name, 'Cliente'), 'displayName', cs.display_name,
    'lines', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'itemId', i.id, 'code', m.seller_code, 'description', m.seller_description,
        'quantity', i.purchase_quantity, 'unit', i.purchase_unit_code, 'note', i.notes,
        'boardCode', m.board_code, 'hopperName', m.hopper_name, 'manualReason', m.manual_reason) ORDER BY i.created_at, i.id)
        FROM public._hopper_item_matches(_company_id, ARRAY[o.id]) m JOIN public.purchase_order_items i ON i.id = m.item_id), '[]'::jsonb))
    INTO result
    FROM public.purchase_orders o
    LEFT JOIN public.companies b ON b.id = o.company_id
    LEFT JOIN public.company_settings cs ON cs.company_id = o.company_id
   WHERE o.id = v_order;
  RETURN result;
END $function$;