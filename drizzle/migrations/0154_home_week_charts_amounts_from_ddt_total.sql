-- Grafico «Importi venduti»: stessa fonte di Andamento economico (hub_contab_documenti.totale, tipo 'D', non annullati), sommata per giorno.
-- «Consegne fatte» invariato: DDT con consegna comunicata da Trevi Incassi. Solo lettura.
CREATE OR REPLACE FUNCTION public.home_week_charts(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; b text[]; v_day date := (now() AT TIME ZONE 'Europe/Rome')::date; v_sales boolean; v_del boolean; v_days jsonb;
BEGIN
  SELECT m.company_id INTO c FROM public.company_members m JOIN public.companies co ON co.id = m.company_id
   WHERE m.id = _member_id AND m.user_id = auth.uid() AND m.status = 'attivo' AND co.can_sell;
  IF c IS NULL THEN RETURN NULL; END IF;
  b := public.home_visible_blocks(c);
  v_sales := 'salesChart' = ANY(b);
  v_del := 'deliveriesChart' = ANY(b);
  IF NOT (v_sales OR v_del) THEN RETURN NULL; END IF;

  SELECT jsonb_agg(jsonb_build_object('day', g.d::date,
           'delivered', CASE WHEN v_del THEN coalesce(x.n, 0) END,
           'amount', CASE WHEN v_sales THEN coalesce(a.t, 0) END) ORDER BY g.d)
    INTO v_days
    FROM generate_series(v_day - 6, v_day, interval '1 day') g(d)
    LEFT JOIN (
      SELECT (sd.consegna_at AT TIME ZONE 'Europe/Rome')::date AS d, count(*) AS n
        FROM public.supplier_delivery_documents sd
       WHERE sd.seller_company_id = c AND sd.doc_type = 'ddt' AND sd.consegna_stato = 'consegnato'
         AND (sd.consegna_at AT TIME ZONE 'Europe/Rome')::date BETWEEN v_day - 6 AND v_day
       GROUP BY 1) x ON x.d = g.d::date
    LEFT JOIN (
      SELECT h.data AS d, sum(h.totale) AS t
        FROM public.hub_contab_documenti h
       WHERE v_sales AND h.seller_company_id = c AND h.tipo = 'D' AND NOT h.annullato AND h.data BETWEEN v_day - 6 AND v_day
       GROUP BY 1) a ON a.d = g.d::date;

  RETURN jsonb_build_object('sales', v_sales, 'deliveries', v_del, 'days', coalesce(v_days, '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.home_week_charts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_week_charts(uuid) TO authenticated, service_role;