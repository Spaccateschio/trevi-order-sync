-- Popup della Preparazione: una sola richiesta per l'ultima lettura di tutte le bilance vere attive con chiave. Sola lettura.
CREATE FUNCTION public.preparation_scale_readings(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  SELECT company_id INTO c FROM public.company_members WHERE id = _member_id AND user_id = auth.uid() AND status = 'attivo';
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  RETURN coalesce((
    SELECT jsonb_object_agg(s.id, public._scale_reading_json(s.id))
      FROM public.company_scales s
     WHERE s.company_id = c AND s.is_active AND NOT s.is_test
       AND EXISTS (SELECT 1 FROM public.company_scale_keys k WHERE k.scale_id = s.id AND k.status = 'attivo')
  ), '{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.preparation_scale_readings(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_scale_readings(uuid) TO authenticated, service_role;