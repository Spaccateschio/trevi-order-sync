
-- Bilance vere: una chiave per bilancia (solo hash) e l'ultima lettura ricevuta. Nessuno storico, nessun legame con ordini, giacenze o Danea.
CREATE TABLE public.company_scale_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  scale_id uuid NOT NULL REFERENCES public.company_scales(id),
  key_prefix text NOT NULL UNIQUE,
  key_hash text NOT NULL,
  key_salt text NOT NULL,
  status text NOT NULL DEFAULT 'attivo' CHECK (status IN ('attivo','revocato')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid,
  last_used_at timestamptz
);
CREATE UNIQUE INDEX company_scale_keys_one_active ON public.company_scale_keys (scale_id) WHERE status = 'attivo';
CREATE INDEX company_scale_keys_company_idx ON public.company_scale_keys (company_id, created_at DESC);
GRANT ALL ON public.company_scale_keys TO service_role;
ALTER TABLE public.company_scale_keys ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.company_scale_keys IS 'Chiavi delle bilance: solo hash, nessuna policy (mai leggibile dal browser).';

CREATE TABLE public.company_scale_readings (
  scale_id uuid PRIMARY KEY REFERENCES public.company_scales(id),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  status text NOT NULL CHECK (status IN ('ok','sottocarico','sovraccarico','non_collegata')),
  weight_kg numeric(9,3) CHECK (weight_kg IS NULL OR (weight_kg >= 0 AND weight_kg <= 9999.999)),
  weight_kind text NOT NULL CHECK (weight_kind IN ('lordo','netto')),
  is_stable boolean NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX company_scale_readings_company_idx ON public.company_scale_readings (company_id);
GRANT SELECT ON public.company_scale_readings TO authenticated;
GRANT ALL ON public.company_scale_readings TO service_role;
ALTER TABLE public.company_scale_readings ENABLE ROW LEVEL SECURITY;
CREATE POLICY company_scale_readings_read ON public.company_scale_readings FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));
COMMENT ON TABLE public.company_scale_readings IS 'Ultima lettura di ogni bilancia (una riga per bilancia, sovrascritta): scritta solo dalla porta /api/public/bilance/peso.';

-- Chiave della bilancia: crea, rigenera, revoca. Solo amministratore dell'azienda della bilancia; riceve solo prefisso, impronta e sale.
CREATE FUNCTION public.manage_company_scale_key(_scale_id uuid, _action text, _prefix text DEFAULT NULL, _hash text DEFAULT NULL, _salt text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s record; v_id uuid; v_old integer;
BEGIN
  SELECT id, company_id, is_test INTO s FROM public.company_scales WHERE id = _scale_id;
  IF auth.uid() IS NULL OR s.id IS NULL OR NOT public.is_company_admin(s.company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF _action NOT IN ('rotate','revoke') THEN RAISE EXCEPTION 'Azione non valida'; END IF;
  IF s.is_test THEN RAISE EXCEPTION 'Le bilance di prova non hanno una chiave'; END IF;
  IF _action = 'rotate' AND (coalesce(char_length(_prefix),0) < 8 OR coalesce(char_length(_hash),0) < 32 OR coalesce(char_length(_salt),0) < 16) THEN RAISE EXCEPTION 'Chiave non valida'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('company_scale_key:' || _scale_id::text));
  IF _action = 'revoke' AND NOT EXISTS (SELECT 1 FROM public.company_scale_keys WHERE scale_id = _scale_id AND status = 'attivo') THEN RAISE EXCEPTION 'Nessuna chiave attiva da revocare'; END IF;
  UPDATE public.company_scale_keys SET status = 'revocato', revoked_at = now(), revoked_by = auth.uid()
   WHERE scale_id = _scale_id AND status = 'attivo' RETURNING id INTO v_id;
  GET DIAGNOSTICS v_old = ROW_COUNT;
  IF _action = 'rotate' THEN
    INSERT INTO public.company_scale_keys (company_id, scale_id, key_prefix, key_hash, key_salt, created_by)
    VALUES (s.company_id, _scale_id, _prefix, _hash, _salt, auth.uid()) RETURNING id INTO v_id;
  END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (s.company_id, auth.uid(), CASE WHEN _action = 'revoke' THEN 'scale_key.revoked' WHEN v_old > 0 THEN 'scale_key.regenerated' ELSE 'scale_key.created' END,
          'company_scale_key', v_id, jsonb_build_object('scale_id', _scale_id));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.manage_company_scale_key(uuid,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_company_scale_key(uuid,text,text,text,text) TO authenticated, service_role;

CREATE FUNCTION public._scale_reading_json(_scale_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('status', r.status, 'weightKg', r.weight_kg, 'kind', r.weight_kind, 'stable', r.is_stable,
                            'receivedAt', r.received_at, 'ageSeconds', floor(extract(epoch FROM (clock_timestamp() - r.received_at))))
    FROM public.company_scale_readings r WHERE r.scale_id = _scale_id;
$$;
REVOKE ALL ON FUNCTION public._scale_reading_json(uuid) FROM PUBLIC, anon, authenticated;

-- Impostazioni › Bilance: stato della chiave e ultima lettura, mai hash né sale. Solo amministratore.
CREATE FUNCTION public.company_scale_status(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  RETURN coalesce((SELECT jsonb_object_agg(s.id, jsonb_build_object(
      'hasKey', k.id IS NOT NULL, 'keyPrefix', k.key_prefix, 'keyCreatedAt', k.created_at,
      'reading', public._scale_reading_json(s.id)))
    FROM public.company_scales s LEFT JOIN public.company_scale_keys k ON k.scale_id = s.id AND k.status = 'attivo'
    WHERE s.company_id = _company_id), '{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.company_scale_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_scale_status(uuid) TO authenticated, service_role;

-- Popup della Preparazione: ultima lettura di una bilancia, con l'età calcolata dal server. Solo chi può preparare per quell'azienda.
CREATE FUNCTION public.preparation_scale_reading(_scale_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  SELECT company_id INTO c FROM public.company_scales WHERE id = _scale_id AND is_active;
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.company_scale_keys k WHERE k.scale_id = _scale_id AND k.status = 'attivo') THEN RETURN NULL; END IF;
  RETURN public._scale_reading_json(_scale_id);
END $$;
REVOKE ALL ON FUNCTION public.preparation_scale_reading(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_scale_reading(uuid) TO authenticated, service_role;

-- Porta: conta la richiesta nel minuto (limite applicato dal server) e aggiorna l'ultimo uso.
CREATE FUNCTION public.scale_key_touch(_key_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  v_total := public.hopper_rate_hit('scale:' || _key_id::text, 1, true);
  UPDATE public.company_scale_keys SET last_used_at = now() WHERE id = _key_id AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute');
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.scale_key_touch(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.scale_key_touch(uuid) TO service_role;

-- Porta: salva l'ultima lettura della bilancia della chiave. NULL se chiave non attiva o bilancia spenta. Unica scrittura della porta.
CREATE FUNCTION public.scale_reading_put(_key_id uuid, _status text, _weight_kg numeric, _kind text, _stable boolean)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s record; v_at timestamptz := clock_timestamp();
BEGIN
  SELECT sc.id, sc.company_id INTO s FROM public.company_scale_keys k JOIN public.company_scales sc ON sc.id = k.scale_id
   WHERE k.id = _key_id AND k.status = 'attivo' AND sc.is_active AND NOT sc.is_test;
  IF s.id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.company_scale_readings (scale_id, company_id, status, weight_kg, weight_kind, is_stable, received_at)
  VALUES (s.id, s.company_id, _status, CASE WHEN _status = 'ok' THEN round(_weight_kg, 3) END, _kind, coalesce(_stable, false), v_at)
  ON CONFLICT (scale_id) DO UPDATE SET status = EXCLUDED.status, weight_kg = EXCLUDED.weight_kg, weight_kind = EXCLUDED.weight_kind, is_stable = EXCLUDED.is_stable, received_at = EXCLUDED.received_at;
  RETURN v_at;
END $$;
REVOKE ALL ON FUNCTION public.scale_reading_put(uuid,text,numeric,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.scale_reading_put(uuid,text,numeric,text,boolean) TO service_role;

-- Lettura per il popup: ogni bilancia dice anche se ha una chiave valida (hasKey). Il resto è identico.
CREATE OR REPLACE FUNCTION public.preparation_weighing_bundle(_member_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid;
BEGIN
  SELECT company_id INTO c FROM public.company_members WHERE id=_member_id AND user_id=auth.uid() AND status='attivo';
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  RETURN jsonb_build_object(
    'tares',coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'weightKg',t.weight_kg) ORDER BY t.sort_order,lower(t.name)) FROM public.company_tares t WHERE t.company_id=c AND t.is_active),'[]'::jsonb),
    'scales',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'isTest',s.is_test,'hasKey',EXISTS (SELECT 1 FROM public.company_scale_keys k WHERE k.scale_id=s.id AND k.status='attivo')) ORDER BY s.sort_order,lower(s.name)) FROM public.company_scales s WHERE s.company_id=c AND s.is_active),'[]'::jsonb),
    'hoppers',coalesce((SELECT jsonb_agg(jsonb_build_object('id',h.id,'name',left(coalesce(nullif(btrim(h.short_name),''),h.board_code),12),'productId',h.product_id) ORDER BY h.sort_order,lower(h.board_code)) FROM public.hoppers h WHERE h.company_id=c AND h.is_active),'[]'::jsonb),
    'defaults',coalesce((SELECT jsonb_object_agg(d.product_id,d.tare_id) FROM public.product_preparation_defaults d JOIN public.company_tares t ON t.id=d.tare_id AND t.is_active WHERE d.company_id=c),'{}'::jsonb),
    'lines',coalesce((SELECT jsonb_object_agg(x.id,x.data) FROM (
       SELECT pl.item_id AS id, jsonb_build_object('grossKg',pl.gross_weight_kg,'tareKg',pl.tare_weight_kg,'containers',pl.tare_containers,'tareId',pl.tare_id,'sourceKind',pl.weight_source_kind,'sourceName',pl.weight_source_name,'sourceEdited',pl.weight_source_edited) AS data
         FROM public.order_preparation_lines pl JOIN public.purchase_orders o ON o.id=pl.order_id WHERE pl.company_id=c AND pl.gross_weight_kg IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')
       UNION ALL
       SELECT al.id, jsonb_build_object('grossKg',al.gross_weight_kg,'tareKg',al.tare_weight_kg,'containers',al.tare_containers,'tareId',al.tare_id,'sourceKind',al.weight_source_kind,'sourceName',al.weight_source_name,'sourceEdited',al.weight_source_edited)
         FROM public.order_preparation_added_lines al JOIN public.purchase_orders o ON o.id=al.order_id WHERE al.company_id=c AND al.removed_at IS NULL AND al.gross_weight_kg IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')) x),'{}'::jsonb));
END $function$;
