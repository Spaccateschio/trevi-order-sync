-- «DA COMPLETARE» segue lo stesso passaggio della Preparazione: ordine «In lavorazione».
CREATE OR REPLACE FUNCTION public._danea_order_incomplete(_order_id uuid, _seller uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT st.stage = 'in_lavorazione' FROM public._order_preparation_stage(_seller, ARRAY[_order_id]) st), false);
$$;