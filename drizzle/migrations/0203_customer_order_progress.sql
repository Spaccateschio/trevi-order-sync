CREATE FUNCTION public.customer_order_progress(_order_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'order_id', po.id,
    'ready_at', p.ready_at,
    'lines', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'item_id', l.item_id, 'requested_quantity', l.requested_quantity, 'prepared_quantity', l.prepared_quantity,
        'unit_code', l.unit_code, 'state', l.state))
      FROM public.order_preparation_lines l WHERE l.order_id = po.id), '[]'::jsonb),
    'prepared_at', d.prepared_at,
    'in_carico_at', d.in_carico_at,
    'consegna_stato', d.consegna_stato,
    'consegna_at', d.consegna_at,
    'delivered_lines', CASE WHEN d.consegna_stato = 'consegnato' AND jsonb_typeof(d.lines) = 'array' THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'code', x.line->>'code',
        'qty', CASE WHEN jsonb_typeof(x.line->'qty') = 'number' THEN x.line->'qty' ELSE 'null'::jsonb END,
        'um', x.line->>'um') ORDER BY x.pos)
      FROM jsonb_array_elements(d.lines) WITH ORDINALITY AS x(line, pos)), '[]'::jsonb) END
  )), '[]'::jsonb)
  FROM public.purchase_orders po
  LEFT JOIN public.order_preparations p ON p.order_id = po.id
  LEFT JOIN LATERAL (
    SELECT sd.prepared_at, sd.in_carico_at, sd.consegna_stato, sd.consegna_at, sd.lines
    FROM public.supplier_delivery_documents sd
    WHERE sd.purchase_order_id = po.id AND sd.buyer_company_id = po.company_id AND sd.link_status = 'collegato'
    ORDER BY sd.updated_at DESC, sd.id
    LIMIT 1
  ) d ON true
  WHERE po.id = ANY(_order_ids)
    AND auth.uid() IS NOT NULL
    AND public.is_company_member(po.company_id)
$$;

REVOKE ALL ON FUNCTION public.customer_order_progress(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.customer_order_progress(uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_order_progress(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.customer_order_progress(uuid[]) TO service_role;