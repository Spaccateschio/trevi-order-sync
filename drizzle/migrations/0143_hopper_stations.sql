-- 1. Postazioni: ogni scheda (Arduino) è una postazione dell'azienda.
CREATE TABLE public.hopper_stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX hopper_stations_company_name_idx ON public.hopper_stations (company_id, lower(btrim(name)));
GRANT SELECT ON public.hopper_stations TO authenticated;
GRANT ALL ON public.hopper_stations TO service_role;
ALTER TABLE public.hopper_stations ENABLE ROW LEVEL SECURITY;
CREATE POLICY hopper_stations_select_member ON public.hopper_stations FOR SELECT TO authenticated USING (public.is_company_member(company_id));

-- 2. Chi tiene la postazione: una persona per postazione, una postazione per persona. Mai leggibile o scrivibile dal browser.
CREATE TABLE public.hopper_station_sessions (
  station_id uuid PRIMARY KEY REFERENCES public.hopper_stations(id),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  member_id uuid NOT NULL REFERENCES public.company_members(id),
  order_id uuid,
  assignment uuid,
  opened_at timestamptz,
  chosen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX hopper_station_sessions_member_idx ON public.hopper_station_sessions (member_id);
CREATE INDEX hopper_station_sessions_company_idx ON public.hopper_station_sessions (company_id);
GRANT ALL ON public.hopper_station_sessions TO service_role;
ALTER TABLE public.hopper_station_sessions ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.hopper_station_sessions IS 'Presenza temporanea del preparatore su una postazione: nessuna policy, si legge e si scrive solo con le funzioni hopper_station_*.';

-- 3. Tramogge e chiavi appartengono a una postazione; quelle esistenti vanno su «Postazione 1».
ALTER TABLE public.hoppers ADD COLUMN station_id uuid REFERENCES public.hopper_stations(id);
ALTER TABLE public.hopper_read_keys ADD COLUMN station_id uuid REFERENCES public.hopper_stations(id);
INSERT INTO public.hopper_stations (company_id, name)
SELECT DISTINCT x.company_id, 'Postazione 1' FROM (SELECT company_id FROM public.hoppers UNION SELECT company_id FROM public.hopper_read_keys) x;
UPDATE public.hoppers h SET station_id = s.id FROM public.hopper_stations s WHERE s.company_id = h.company_id AND h.station_id IS NULL;
UPDATE public.hopper_read_keys k SET station_id = s.id FROM public.hopper_stations s WHERE s.company_id = k.company_id AND k.station_id IS NULL;
CREATE INDEX hoppers_station_idx ON public.hoppers (station_id);
CREATE INDEX hopper_read_keys_station_idx ON public.hopper_read_keys (station_id);
DROP INDEX public.hopper_read_keys_one_active;
CREATE UNIQUE INDEX hopper_read_keys_one_active_station ON public.hopper_read_keys (station_id) WHERE status = 'attivo';

-- Prima postazione dell'azienda (creata se manca): usata quando chi chiama non indica la postazione.
CREATE FUNCTION public._hopper_default_station(_company_id uuid, _actor uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v uuid;
BEGIN
  SELECT id INTO v FROM public.hopper_stations WHERE company_id = _company_id ORDER BY created_at, id LIMIT 1;
  IF v IS NULL THEN
    INSERT INTO public.hopper_stations (company_id, name, created_by) VALUES (_company_id, 'Postazione 1', _actor) RETURNING id INTO v;
  END IF;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public._hopper_default_station(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public._hopper_member_name(_member_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''), 'Operatore')
    FROM public.company_members m LEFT JOIN public.profiles p ON p.user_id = m.user_id WHERE m.id = _member_id;
$$;
REVOKE ALL ON FUNCTION public._hopper_member_name(uuid) FROM PUBLIC, anon, authenticated;

-- 4. Regola unica riga → tramoggia, ora anche per una sola postazione (NULL = tutta l'azienda, identico a prima).
CREATE FUNCTION public._hopper_item_matches_for(_company_id uuid, _order_ids uuid[], _station_id uuid)
RETURNS TABLE (item_id uuid, order_id uuid, hopper_id uuid, board_code text, hopper_name text, manual_reason text, seller_code text, seller_description text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.order_id, h.id, h.board_code, h.name,
         CASE WHEN h.id IS NULL THEN 'nessuna_tramoggia'
              WHEN lower(btrim(coalesce(i.purchase_unit_code, ''))) IS DISTINCT FROM lower(btrim(coalesce(p.danea_um, ''))) THEN 'unita_diversa'
         END,
         coalesce(p.code, i.supplier_product_code), coalesce(p.description, i.product_name)
    FROM public.purchase_order_items i
    JOIN public.purchase_orders o ON o.id = i.order_id
    JOIN public.supplier_customer_relations r ON r.id = o.relation_id AND r.seller_company_id = _company_id
    LEFT JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
    LEFT JOIN public.products p ON p.id = l.b2b_item_id AND p.company_id = _company_id
    LEFT JOIN LATERAL (
      SELECT x.id, x.board_code, x.name FROM public.hoppers x
       WHERE x.company_id = _company_id AND x.is_active AND x.product_id = p.id
         AND (_station_id IS NULL OR x.station_id = _station_id)
       ORDER BY x.board_code, x.created_at, x.id LIMIT 1) h ON true
   WHERE i.order_id = ANY (_order_ids);
$$;
REVOKE ALL ON FUNCTION public._hopper_item_matches_for(uuid, uuid[], uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._hopper_item_matches(_company_id uuid, _order_ids uuid[])
RETURNS TABLE (item_id uuid, order_id uuid, hopper_id uuid, board_code text, hopper_name text, manual_reason text, seller_code text, seller_description text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public._hopper_item_matches_for(_company_id, _order_ids, NULL);
$$;
REVOKE ALL ON FUNCTION public._hopper_item_matches(uuid, uuid[]) FROM PUBLIC, anon, authenticated;

-- 5. Tramogge: stessa funzione di prima con la postazione (facoltativa: senza, vale la prima dell'azienda).
DROP FUNCTION public.manage_hopper(uuid, text, uuid, text, uuid, text, boolean);
CREATE FUNCTION public.manage_hopper(_company_id uuid, _action text, _hopper_id uuid DEFAULT NULL, _name text DEFAULT NULL, _product_id uuid DEFAULT NULL, _board_code text DEFAULT NULL, _is_active boolean DEFAULT NULL, _station_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_name text := NULLIF(btrim(coalesce(_name, '')), ''); v_board text := NULLIF(btrim(coalesce(_board_code, '')), ''); v_station uuid; cur public.hoppers;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT public.company_sells(_company_id) THEN RAISE EXCEPTION 'Le tramogge sono disponibili solo con il profilo «Vendo» attivo'; END IF;
  IF _action NOT IN ('create', 'update', 'set_active') THEN RAISE EXCEPTION 'Azione non valida'; END IF;
  IF _action <> 'create' THEN
    SELECT * INTO cur FROM public.hoppers WHERE id = _hopper_id AND company_id = _company_id;
    IF cur.id IS NULL THEN RAISE EXCEPTION 'Tramoggia non trovata'; END IF;
  END IF;
  IF _station_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.hopper_stations s WHERE s.id = _station_id AND s.company_id = _company_id) THEN RAISE EXCEPTION 'Postazione non trovata'; END IF;
  IF _action IN ('create', 'update') THEN
    IF v_name IS NULL OR char_length(v_name) > 60 THEN RAISE EXCEPTION 'Il nome è obbligatorio (massimo 60 caratteri)'; END IF;
    IF v_board IS NULL OR char_length(v_board) > 20 THEN RAISE EXCEPTION 'Il codice scheda è obbligatorio (massimo 20 caratteri)'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = _product_id AND p.company_id = _company_id) THEN RAISE EXCEPTION 'Articolo non trovato nel catalogo dell''azienda'; END IF;
  END IF;
  IF _action = 'set_active' AND _is_active IS NULL THEN RAISE EXCEPTION 'Stato mancante'; END IF;
  v_station := coalesce(_station_id, cur.station_id, public._hopper_default_station(_company_id, auth.uid()));
  IF (_action IN ('create', 'update') OR _is_active) AND EXISTS (
       SELECT 1 FROM public.hoppers x WHERE x.station_id = v_station AND x.is_active AND x.id IS DISTINCT FROM cur.id
          AND lower(btrim(x.board_code)) = lower(coalesce(v_board, btrim(cur.board_code)))) THEN
    RAISE EXCEPTION 'Codice scheda già usato da un''altra tramoggia attiva di questa postazione';
  END IF;
  IF _action = 'create' THEN
    INSERT INTO public.hoppers (company_id, name, product_id, board_code, created_by, station_id)
    VALUES (_company_id, v_name, _product_id, v_board, auth.uid(), v_station) RETURNING id INTO v_id;
  ELSIF _action = 'update' THEN
    UPDATE public.hoppers SET name = v_name, product_id = _product_id, board_code = v_board, station_id = v_station, updated_at = now()
     WHERE id = _hopper_id AND company_id = _company_id RETURNING id INTO v_id;
  ELSE
    UPDATE public.hoppers SET is_active = _is_active, updated_at = now()
     WHERE id = _hopper_id AND company_id = _company_id RETURNING id INTO v_id;
  END IF;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Tramoggia non trovata'; END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, auth.uid(), 'hopper.' || _action, 'hopper', v_id,
          (SELECT jsonb_build_object('name', h.name, 'product_id', h.product_id, 'board_code', h.board_code, 'is_active', h.is_active, 'station_id', h.station_id) FROM public.hoppers h WHERE h.id = v_id));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.manage_hopper(uuid, text, uuid, text, uuid, text, boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_hopper(uuid, text, uuid, text, uuid, text, boolean, uuid) TO authenticated, service_role;

-- 6. Chiavi: una attiva per postazione.
DROP FUNCTION public.hopper_key_rotate(uuid, uuid, text, text, text);
CREATE FUNCTION public.hopper_key_rotate(_company_id uuid, _actor uuid, _prefix text, _hash text, _salt text, _station_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_old integer; v_station uuid;
BEGIN
  IF _actor IS NULL OR NOT public._hopper_actor_is_admin(_company_id, _actor) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT public.company_sells(_company_id) THEN RAISE EXCEPTION 'Le tramogge sono disponibili solo con il profilo «Vendo» attivo'; END IF;
  IF coalesce(char_length(_prefix), 0) < 8 OR coalesce(char_length(_hash), 0) < 32 OR coalesce(char_length(_salt), 0) < 16 THEN RAISE EXCEPTION 'Chiave non valida'; END IF;
  IF _station_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.hopper_stations s WHERE s.id = _station_id AND s.company_id = _company_id) THEN RAISE EXCEPTION 'Postazione non trovata'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_read_key:' || _company_id::text));
  v_station := coalesce(_station_id, public._hopper_default_station(_company_id, _actor));
  UPDATE public.hopper_read_keys SET status = 'revocato', revoked_at = now(), revoked_by = _actor
   WHERE company_id = _company_id AND station_id = v_station AND scope = 'lettura' AND status = 'attivo';
  GET DIAGNOSTICS v_old = ROW_COUNT;
  INSERT INTO public.hopper_read_keys (company_id, key_prefix, key_hash, key_salt, created_by, station_id)
  VALUES (_company_id, _prefix, _hash, _salt, _actor, v_station) RETURNING id INTO v_id;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, _actor, CASE WHEN v_old > 0 THEN 'hopper_key.regenerated' ELSE 'hopper_key.created' END, 'hopper_read_key', v_id, jsonb_build_object('key_prefix', _prefix, 'station_id', v_station));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.hopper_key_rotate(uuid, uuid, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_key_rotate(uuid, uuid, text, text, text, uuid) TO service_role;

DROP FUNCTION public.hopper_key_revoke(uuid, uuid);
CREATE FUNCTION public.hopper_key_revoke(_company_id uuid, _actor uuid, _station_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_station uuid;
BEGIN
  IF _actor IS NULL OR NOT public._hopper_actor_is_admin(_company_id, _actor) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_read_key:' || _company_id::text));
  v_station := coalesce(_station_id, (SELECT id FROM public.hopper_stations WHERE company_id = _company_id ORDER BY created_at, id LIMIT 1));
  UPDATE public.hopper_read_keys SET status = 'revocato', revoked_at = now(), revoked_by = _actor
   WHERE company_id = _company_id AND station_id = v_station AND scope = 'lettura' AND status = 'attivo' RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Nessuna chiave attiva da revocare'; END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, _actor, 'hopper_key.revoked', 'hopper_read_key', v_id, jsonb_build_object('station_id', v_station));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.hopper_key_revoke(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_key_revoke(uuid, uuid, uuid) TO service_role;

-- Ultimo uso della chiave aggiornato ogni 15 secondi: serve a dire se la scheda è collegata.
CREATE OR REPLACE FUNCTION public.hopper_key_touch(_key_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  v_total := public.hopper_rate_hit('key:' || _key_id::text, 1, true);
  UPDATE public.hopper_read_keys SET last_used_at = now() WHERE id = _key_id AND (last_used_at IS NULL OR last_used_at < now() - interval '15 seconds');
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.hopper_key_touch(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_key_touch(uuid) TO service_role;

-- 7. Postazioni: creare, rinominare, attivare/disattivare. Solo amministratore di un'azienda che vende.
CREATE FUNCTION public.manage_hopper_station(_company_id uuid, _action text, _station_id uuid DEFAULT NULL, _name text DEFAULT NULL, _is_active boolean DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_name text := NULLIF(btrim(coalesce(_name, '')), ''); v_holder uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT public.company_sells(_company_id) THEN RAISE EXCEPTION 'Le tramogge sono disponibili solo con il profilo «Vendo» attivo'; END IF;
  IF _action NOT IN ('create', 'rename', 'set_active') THEN RAISE EXCEPTION 'Azione non valida'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_station:' || _company_id::text));
  IF _action <> 'create' AND NOT EXISTS (SELECT 1 FROM public.hopper_stations s WHERE s.id = _station_id AND s.company_id = _company_id) THEN RAISE EXCEPTION 'Postazione non trovata'; END IF;
  IF _action IN ('create', 'rename') THEN
    IF v_name IS NULL OR char_length(v_name) > 40 THEN RAISE EXCEPTION 'Il nome della postazione è obbligatorio (massimo 40 caratteri)'; END IF;
    IF EXISTS (SELECT 1 FROM public.hopper_stations s WHERE s.company_id = _company_id AND lower(btrim(s.name)) = lower(v_name) AND s.id IS DISTINCT FROM _station_id) THEN RAISE EXCEPTION 'Esiste già una postazione con questo nome'; END IF;
  END IF;
  IF _action = 'set_active' THEN
    IF _is_active IS NULL THEN RAISE EXCEPTION 'Stato mancante'; END IF;
    IF NOT _is_active THEN
      SELECT member_id INTO v_holder FROM public.hopper_station_sessions WHERE station_id = _station_id AND last_seen_at > now() - interval '2 minutes';
      IF v_holder IS NOT NULL THEN RAISE EXCEPTION 'Postazione in uso da %: prima va liberata', public._hopper_member_name(v_holder); END IF;
    END IF;
  END IF;
  IF _action = 'create' THEN
    INSERT INTO public.hopper_stations (company_id, name, created_by) VALUES (_company_id, v_name, auth.uid()) RETURNING id INTO v_id;
  ELSIF _action = 'rename' THEN
    UPDATE public.hopper_stations SET name = v_name, updated_at = now() WHERE id = _station_id RETURNING id INTO v_id;
  ELSE
    UPDATE public.hopper_stations SET is_active = _is_active, updated_at = now() WHERE id = _station_id RETURNING id INTO v_id;
    IF NOT _is_active THEN DELETE FROM public.hopper_station_sessions WHERE station_id = _station_id; END IF;
  END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, auth.uid(), 'hopper_station.' || _action, 'hopper_station', v_id,
          (SELECT jsonb_build_object('name', s.name, 'is_active', s.is_active) FROM public.hopper_stations s WHERE s.id = v_id));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.manage_hopper_station(uuid, text, uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_hopper_station(uuid, text, uuid, text, boolean) TO authenticated, service_role;

-- 8. Scelta della postazione dal dispositivo: una persona alla volta; chi la tiene non viene mai sovrascritto.
CREATE FUNCTION public.choose_hopper_station(_station_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE st public.hopper_stations; s public.hopper_station_sessions; me uuid;
BEGIN
  SELECT * INTO st FROM public.hopper_stations WHERE id = _station_id;
  IF st.id IS NULL OR NOT public.preparation_actor_allowed(st.company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT st.is_active THEN RAISE EXCEPTION 'Postazione disattivata'; END IF;
  SELECT m.id INTO me FROM public.company_members m WHERE m.company_id = st.company_id AND m.user_id = auth.uid() AND m.status = 'attivo' ORDER BY m.created_at, m.id LIMIT 1;
  IF me IS NULL THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_station:' || st.company_id::text));
  SELECT * INTO s FROM public.hopper_station_sessions WHERE station_id = _station_id FOR UPDATE;
  -- Uscita senza modifiche, prima della prima scrittura: postazione tenuta da un altro con segnale recente.
  IF s.station_id IS NOT NULL AND s.member_id <> me AND s.last_seen_at > now() - interval '2 minutes' THEN
    RETURN jsonb_build_object('result', 'busy', 'name', public._hopper_member_name(s.member_id));
  END IF;
  IF s.member_id = me THEN
    UPDATE public.hopper_station_sessions SET last_seen_at = now() WHERE station_id = _station_id;
  ELSE
    DELETE FROM public.hopper_station_sessions WHERE station_id = _station_id OR member_id = me;
    INSERT INTO public.hopper_station_sessions (station_id, company_id, member_id) VALUES (_station_id, st.company_id, me);
  END IF;
  RETURN jsonb_build_object('result', 'chosen');
END $$;
REVOKE ALL ON FUNCTION public.choose_hopper_station(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.choose_hopper_station(uuid) TO authenticated;

-- «Lascia postazione»: solo la propria.
CREATE FUNCTION public.leave_hopper_station(_station_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  DELETE FROM public.hopper_station_sessions s USING public.company_members m
   WHERE s.station_id = _station_id AND m.id = s.member_id AND m.user_id = auth.uid();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;
REVOKE ALL ON FUNCTION public.leave_hopper_station(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_hopper_station(uuid) TO authenticated;

-- «Libera postazione»: solo amministratore. Chi la teneva deve sceglierla di nuovo.
CREATE FUNCTION public.free_hopper_station(_station_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE st public.hopper_stations; v_member uuid;
BEGIN
  SELECT * INTO st FROM public.hopper_stations WHERE id = _station_id;
  IF st.id IS NULL OR auth.uid() IS NULL OR NOT public.is_company_admin(st.company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('hopper_station:' || st.company_id::text));
  DELETE FROM public.hopper_station_sessions WHERE station_id = _station_id RETURNING member_id INTO v_member;
  IF v_member IS NULL THEN RAISE EXCEPTION 'Postazione già libera'; END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (st.company_id, auth.uid(), 'hopper_station.freed', 'hopper_station', st.id, jsonb_build_object('member_id', v_member));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.free_hopper_station(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.free_hopper_station(uuid) TO authenticated;

-- Segnale di presenza (ogni 15 s) con l'ordine aperto sullo schermo. Non ricrea mai una postazione persa.
-- «assignment» cambia a ogni nuovo ingresso in un ordine (anche lo stesso) e dopo un silenzio oltre 2 minuti.
CREATE FUNCTION public.hopper_station_signal(_station_id uuid, _order_id uuid DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  UPDATE public.hopper_station_sessions s
     SET assignment = CASE WHEN _order_id IS NULL THEN NULL
                           WHEN s.order_id IS DISTINCT FROM _order_id OR s.assignment IS NULL OR s.last_seen_at <= now() - interval '2 minutes' THEN gen_random_uuid()
                           ELSE s.assignment END,
         opened_at = CASE WHEN _order_id IS NULL THEN NULL
                          WHEN s.order_id IS DISTINCT FROM _order_id OR s.opened_at IS NULL OR s.last_seen_at <= now() - interval '2 minutes' THEN now()
                          ELSE s.opened_at END,
         order_id = _order_id,
         last_seen_at = now()
    FROM public.company_members m
   WHERE s.station_id = _station_id AND m.id = s.member_id AND m.user_id = auth.uid() AND m.status = 'attivo';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN CASE WHEN n > 0 THEN 'ok' ELSE 'lost' END;
END $$;
REVOKE ALL ON FUNCTION public.hopper_station_signal(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hopper_station_signal(uuid, uuid) TO authenticated;

-- Elenco postazioni per Preparazione e pagina Tramogge. La chiave (solo prefisso) è visibile al solo amministratore.
CREATE FUNCTION public.hopper_stations_overview(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin boolean := public.is_company_admin(_company_id); me uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT (v_admin OR public.preparation_actor_allowed(_company_id)) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  SELECT m.id INTO me FROM public.company_members m WHERE m.company_id = _company_id AND m.user_id = auth.uid() AND m.status = 'attivo' ORDER BY m.created_at, m.id LIMIT 1;
  RETURN jsonb_build_object('isAdmin', v_admin, 'stations', coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id, 'name', s.name, 'isActive', s.is_active,
      'mine', ss.member_id IS NOT NULL AND ss.member_id = me,
      'holderName', CASE WHEN ss.last_seen_at > now() - interval '2 minutes' THEN public._hopper_member_name(ss.member_id) END,
      'lastReadAt', k.last_used_at,
      'keyStatus', k.status,
      'keyPrefix', CASE WHEN v_admin THEN k.key_prefix END,
      'keyCreatedAt', CASE WHEN v_admin THEN k.created_at END) ORDER BY s.created_at, s.id)
      FROM public.hopper_stations s
      LEFT JOIN public.hopper_station_sessions ss ON ss.station_id = s.id
      LEFT JOIN LATERAL (SELECT x.* FROM public.hopper_read_keys x WHERE x.station_id = s.id
                          ORDER BY (x.status = 'attivo') DESC, x.created_at DESC LIMIT 1) k ON true
     WHERE s.company_id = _company_id), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.hopper_stations_overview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hopper_stations_overview(uuid) TO authenticated;

-- 9. Porta di lettura per postazione: l'ordine aperto sullo schermo di chi tiene la postazione, se è suo,
--    «In lavorazione», non scaricato da Danea e con almeno una riga su tramoggia ancora da preparare. Sola lettura.
CREATE FUNCTION public.hopper_station_order(_key_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE k public.hopper_read_keys; st public.hopper_stations; s public.hopper_station_sessions; v_ok boolean := false; v_lines jsonb := '[]'::jsonb; v_order jsonb;
BEGIN
  SELECT * INTO k FROM public.hopper_read_keys WHERE id = _key_id AND status = 'attivo';
  IF k.id IS NULL OR k.station_id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO st FROM public.hopper_stations WHERE id = k.station_id;
  IF st.is_active THEN
    SELECT * INTO s FROM public.hopper_station_sessions WHERE station_id = st.id AND last_seen_at > now() - interval '2 minutes';
  END IF;
  IF s.order_id IS NOT NULL THEN
    v_ok := EXISTS (SELECT 1 FROM public._order_preparation_stage(st.company_id, ARRAY[s.order_id]) x WHERE x.hopper_eligible AND x.taken_by_member_id = s.member_id);
  END IF;
  IF v_ok THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
             'itemId', i.id, 'code', m.seller_code, 'description', m.seller_description,
             'quantity', i.purchase_quantity, 'unit', i.purchase_unit_code, 'note', i.notes,
             'boardCode', m.board_code, 'hopperName', m.hopper_name, 'manualReason', m.manual_reason,
             'pending', coalesce(pl.state, 'pending') = 'pending') ORDER BY i.created_at, i.id), '[]'::jsonb)
      INTO v_lines
      FROM public._hopper_item_matches_for(st.company_id, ARRAY[s.order_id], st.id) m
      JOIN public.purchase_order_items i ON i.id = m.item_id
      LEFT JOIN public.order_preparation_lines pl ON pl.item_id = i.id;
    v_ok := EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) l
                     WHERE l->>'boardCode' IS NOT NULL AND l->>'manualReason' IS NULL AND (l->>'pending')::boolean);
  END IF;
  IF v_ok THEN
    SELECT jsonb_build_object('id', o.id, 'number', o.number, 'deliveryDate', o.delivery_date,
             'legalName', coalesce(b.legal_name, 'Cliente'), 'displayName', cs.display_name,
             'assignment', s.assignment, 'openedAt', s.opened_at, 'lines', v_lines)
      INTO v_order
      FROM public.purchase_orders o
      LEFT JOIN public.companies b ON b.id = o.company_id
      LEFT JOIN public.company_settings cs ON cs.company_id = o.company_id
     WHERE o.id = s.order_id;
  END IF;
  RETURN jsonb_build_object(
    'station', jsonb_build_object('id', st.id, 'name', st.name, 'holder', CASE WHEN s.member_id IS NOT NULL THEN public._hopper_member_name(s.member_id) END),
    'order', v_order,
    'hoppers', coalesce((
      SELECT jsonb_agg(jsonb_build_object('boardCode', h.board_code, 'name', h.name,
               'lit', v_order IS NOT NULL AND EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) l
                         WHERE l->>'boardCode' = h.board_code AND l->>'manualReason' IS NULL AND (l->>'pending')::boolean))
               ORDER BY h.board_code, h.created_at, h.id)
        FROM public.hoppers h WHERE h.station_id = st.id AND h.is_active), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.hopper_station_order(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hopper_station_order(uuid) TO service_role;

COMMENT ON FUNCTION public.hopper_next_order(uuid, uuid) IS 'DEPRECATED: sostituita da hopper_station_order (ordine aperto sulla postazione). Resta per la versione pubblicata precedente.';