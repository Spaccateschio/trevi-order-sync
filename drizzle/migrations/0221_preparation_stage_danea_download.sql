-- Andrea 30/12/2026: ordine scaricato da Danea = «In preparazione» (in_lavorazione), anche se non ancora preso.
-- hopper_eligible resta «iniziato davvero» (preso o con una riga lavorata, non pronto): tramogge e Danea invariati.
CREATE OR REPLACE FUNCTION public._order_preparation_stage(_company_id uuid, _order_ids uuid[])
 RETURNS TABLE(order_id uuid, stage text, taken_by_member_id uuid, has_ddt boolean, danea_exported boolean, hopper_eligible boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT x.id, x.stage, x.assigned_member_id, x.has_ddt, x.danea_exported,
         x.started AND x.stage = 'in_lavorazione'
    FROM (
      SELECT o.id, op.assigned_member_id, d.has_ddt, o.danea_exported_at IS NOT NULL AS danea_exported, w.started,
             CASE WHEN op.ready_at IS NOT NULL OR d.has_ddt THEN 'pronto'
                  WHEN w.started OR o.danea_exported_at IS NOT NULL THEN 'in_lavorazione'
                  ELSE 'da_preparare' END AS stage
        FROM public.purchase_orders o
        JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = _company_id
        LEFT JOIN public.order_preparations op ON op.order_id = o.id
        CROSS JOIN LATERAL (
          SELECT EXISTS (SELECT 1 FROM public.supplier_delivery_documents sd
                          WHERE sd.purchase_order_id = o.id AND sd.link_status = 'collegato' AND sd.seller_company_id = _company_id) AS has_ddt) d
        CROSS JOIN LATERAL (
          SELECT (op.assigned_member_id IS NOT NULL
                  OR EXISTS (SELECT 1 FROM public.order_preparation_lines pl WHERE pl.order_id = o.id AND pl.state <> 'pending')) AS started) w
       WHERE o.id = ANY (_order_ids)) x;
$function$;

-- «DA COMPLETARE» per Danea: stesso risultato di prima (ordine iniziato e non pronto), non il solo scarico.
CREATE OR REPLACE FUNCTION public._danea_order_incomplete(_order_id uuid, _seller uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE((SELECT st.hopper_eligible FROM public._order_preparation_stage(_seller, ARRAY[_order_id]) st), false);
$function$;