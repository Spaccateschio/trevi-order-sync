-- Banco di prova tramogge: comandi luce/suono indipendenti da ordini, postazioni scelte e Danea. Solo aggiunte.
CREATE TABLE public.hopper_test_commands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  hopper_id uuid NOT NULL REFERENCES public.hoppers(id),
  codice_scheda text NOT NULL,
  nome text NOT NULL,
  quantita numeric NOT NULL CHECK (quantita > 0 AND quantita <= 100000),
  unita text NOT NULL CHECK (char_length(btrim(unita)) BETWEEN 1 AND 20),
  durata_ms integer NOT NULL DEFAULT 5000 CHECK (durata_ms BETWEEN 100 AND 60000),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 seconds')
);
CREATE INDEX hopper_test_commands_hopper_idx ON public.hopper_test_commands (hopper_id, created_at DESC);
CREATE INDEX hopper_test_commands_company_idx ON public.hopper_test_commands (company_id, created_at DESC);
GRANT SELECT ON public.hopper_test_commands TO authenticated;
GRANT ALL ON public.hopper_test_commands TO service_role;
ALTER TABLE public.hopper_test_commands ENABLE ROW LEVEL SECURITY;
CREATE POLICY hopper_test_commands_select_admin ON public.hopper_test_commands FOR SELECT TO authenticated USING (public.is_company_admin(company_id));
COMMENT ON TABLE public.hopper_test_commands IS 'Comandi di prova luce/suono per le tramogge: scritti solo da send_hopper_test_command, letti dalla scheda con hopper_test_command_for_key. Nessun legame con ordini, Preparazione o Danea.';

-- Invio: l'azienda si ricava dalla tramoggia, l'amministratore da auth.uid(). Codice scheda, nome e unità sono fotografati.
CREATE FUNCTION public.send_hopper_test_command(_hopper_id uuid, _quantita numeric, _unita text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE h public.hoppers; v_unit text; c public.hopper_test_commands;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  SELECT * INTO h FROM public.hoppers WHERE id = _hopper_id;
  IF h.id IS NULL OR NOT public.is_company_admin(h.company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT h.is_active THEN RAISE EXCEPTION 'Tramoggia non attiva'; END IF;
  IF _quantita IS NULL OR _quantita <= 0 OR _quantita > 100000 THEN RAISE EXCEPTION 'Quantità non valida'; END IF;
  v_unit := coalesce(nullif(btrim(_unita), ''), (SELECT nullif(btrim(p.danea_um), '') FROM public.products p WHERE p.id = h.product_id), 'kg');
  IF char_length(v_unit) > 20 THEN RAISE EXCEPTION 'Unità troppo lunga'; END IF;
  INSERT INTO public.hopper_test_commands (company_id, hopper_id, codice_scheda, nome, quantita, unita, created_by)
  VALUES (h.company_id, h.id, h.board_code, h.name, _quantita, v_unit, auth.uid())
  RETURNING * INTO c;
  RETURN jsonb_build_object('id', c.id, 'createdAt', c.created_at, 'expiresAt', c.expires_at);
END $$;
REVOKE ALL ON FUNCTION public.send_hopper_test_command(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_hopper_test_command(uuid, numeric, text) TO authenticated;

-- Ultimo comando per tramoggia, con il nome di chi l'ha inviato: solo amministratori.
CREATE FUNCTION public.hopper_test_last_commands(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT DISTINCT ON (c.hopper_id) c.hopper_id AS "hopperId", c.quantita AS "quantity", c.unita AS "unit", c.created_at AS "createdAt", c.expires_at AS "expiresAt",
           coalesce(nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''), 'Amministratore') AS "senderName"
      FROM public.hopper_test_commands c LEFT JOIN public.profiles p ON p.user_id = c.created_by
     WHERE c.company_id = _company_id
     ORDER BY c.hopper_id, c.created_at DESC) x), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.hopper_test_last_commands(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hopper_test_last_commands(uuid) TO authenticated;

-- Lettura della scheda: ultimo comando non scaduto fra le tramogge attive della postazione della chiave. Sola lettura.
CREATE FUNCTION public.hopper_test_command_for_key(_key_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE k public.hopper_read_keys; v jsonb;
BEGIN
  SELECT * INTO k FROM public.hopper_read_keys WHERE id = _key_id AND status = 'attivo';
  IF k.id IS NULL OR k.station_id IS NULL THEN RETURN NULL; END IF;
  SELECT jsonb_build_object('id', c.id, 'boardCode', c.codice_scheda, 'name', c.nome, 'quantity', c.quantita, 'unit', c.unita, 'durationMs', c.durata_ms)
    INTO v
    FROM public.hopper_test_commands c
    JOIN public.hoppers h ON h.id = c.hopper_id AND h.is_active AND h.station_id = k.station_id AND h.company_id = k.company_id
   WHERE c.company_id = k.company_id AND c.expires_at > now()
   ORDER BY c.created_at DESC, c.id DESC LIMIT 1;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.hopper_test_command_for_key(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_test_command_for_key(uuid) TO service_role;

-- Contatore separato per la porta dei comandi: non toglie spazio alle letture dell'ordine.
CREATE FUNCTION public.hopper_command_touch(_key_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  v_total := public.hopper_rate_hit('cmd:' || _key_id::text, 1, true);
  UPDATE public.hopper_read_keys SET last_used_at = now() WHERE id = _key_id AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute');
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.hopper_command_touch(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_command_touch(uuid) TO service_role;