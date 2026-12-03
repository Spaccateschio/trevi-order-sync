REVOKE ALL ON public.hopper_read_keys FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.hopper_read_log FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.hoppers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.hoppers TO authenticated;

CREATE OR REPLACE FUNCTION public.hopper_read_key_status(_company_id uuid)
RETURNS TABLE (key_prefix text, status text, created_at timestamptz, revoked_at timestamptz, last_used_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  RETURN QUERY SELECT k.key_prefix, k.status, k.created_at, k.revoked_at, k.last_used_at
    FROM public.hopper_read_keys k WHERE k.company_id = _company_id
   ORDER BY (k.status = 'attivo') DESC, k.created_at DESC, k.revoked_at DESC NULLS FIRST LIMIT 1;
END $$;
REVOKE ALL ON FUNCTION public.hopper_read_key_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hopper_read_key_status(uuid) TO authenticated, service_role;