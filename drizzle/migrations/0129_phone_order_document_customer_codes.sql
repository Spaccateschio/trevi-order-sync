CREATE OR REPLACE FUNCTION public.phone_order_document(_order_ids uuid[])
RETURNS TABLE(order_id uuid, doc_number text, doc_date date, prepared_at timestamptz, confirmed_at timestamptz, lines jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT po.id, d.doc_number, d.doc_date, d.prepared_at, po.created_at,
    coalesce((SELECT jsonb_agg(jsonb_build_object(
      'description', x->>'description',
      'qty', x->'qty',
      'um', coalesce(nullif(btrim(x->>'um'),''), x->>'um_normalized'),
      'price', x->'price',
      'total', x->'total',
      'customer_product_code', (
        SELECT CASE WHEN count(*) = 1 THEN min(poi.product_code) END
        FROM public.purchase_order_items poi
        WHERE poi.order_id = po.id AND poi.supplier_product_code = x->>'code'
      )
    ) ORDER BY ord)
      FROM jsonb_array_elements(d.lines) WITH ORDINALITY t(x, ord)), '[]'::jsonb)
  FROM public.purchase_orders po
  JOIN public.supplier_delivery_documents d ON d.id = po.source_document_id
  WHERE po.id = ANY(_order_ids) AND po.origin = 'telefonico_ddt'
    AND (public.is_company_member(po.company_id) OR public.is_company_member(d.seller_company_id))
$$;
REVOKE ALL ON FUNCTION public.phone_order_document(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.phone_order_document(uuid[]) TO authenticated;