CREATE FUNCTION public.log_platform_analysis_view(_section text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public._is_active_platform_super() THEN
    RAISE EXCEPTION 'Accesso riservato al super amministratore';
  END IF;
  IF _section IS NULL OR _section NOT IN ('pannello', 'ordini', 'aziende', 'articoli', 'prezzi', 'zone', 'fornitori', 'uso', 'ordini-nuovi') THEN
    RAISE EXCEPTION 'Sezione non valida';
  END IF;
  INSERT INTO public.platform_audit_log (actor_user_id, section, action, details)
  VALUES (auth.uid(), 'analisi', 'aperta', jsonb_build_object('sezione', _section));
END $$;
REVOKE ALL ON FUNCTION public.log_platform_analysis_view(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_platform_analysis_view(text) TO authenticated;