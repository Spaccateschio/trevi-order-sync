CREATE TABLE public.platform_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  text_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL CHECK (source IN ('primo_accesso', 'registrazione')),
  UNIQUE (user_id, text_version)
);
GRANT SELECT ON public.platform_consents TO authenticated;
GRANT ALL ON public.platform_consents TO service_role;
ALTER TABLE public.platform_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own consents" ON public.platform_consents
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE FUNCTION public._platform_consent_version() RETURNS text
LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path = public AS $$ SELECT 'bozza 1 · 16/12/2026'::text $$;
REVOKE ALL ON FUNCTION public._platform_consent_version() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.accept_platform_consent(_text_version text, _source text) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Autenticazione richiesta'; END IF;
  IF _text_version IS DISTINCT FROM public._platform_consent_version() THEN
    RAISE EXCEPTION 'Versione del testo non valida';
  END IF;
  IF _source IS NULL OR _source NOT IN ('primo_accesso', 'registrazione') THEN
    RAISE EXCEPTION 'Origine non valida';
  END IF;
  INSERT INTO public.platform_consents (user_id, text_version, source)
  VALUES (auth.uid(), _text_version, _source)
  ON CONFLICT (user_id, text_version) DO NOTHING;
  SELECT accepted_at INTO _at FROM public.platform_consents WHERE user_id = auth.uid() AND text_version = _text_version;
  RETURN _at;
END $$;
REVOKE ALL ON FUNCTION public.accept_platform_consent(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_platform_consent(text, text) TO authenticated;