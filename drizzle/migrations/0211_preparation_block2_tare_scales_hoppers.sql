-- Blocco 2 Preparazione: tare, bilance, nome corto tramogge, pesata sulla riga. Solo aggiunte.
CREATE TABLE public.company_tares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 30),
  weight_kg numeric NOT NULL CHECK (weight_kg > 0 AND weight_kg < 1000),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX company_tares_company_name_idx ON public.company_tares (company_id, lower(btrim(name)));
GRANT SELECT ON public.company_tares TO authenticated;
GRANT ALL ON public.company_tares TO service_role;
ALTER TABLE public.company_tares ENABLE ROW LEVEL SECURITY;
CREATE POLICY company_tares_read ON public.company_tares FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));

CREATE TABLE public.company_scales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 12),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX company_scales_company_name_idx ON public.company_scales (company_id, lower(btrim(name)));
GRANT SELECT ON public.company_scales TO authenticated;
GRANT ALL ON public.company_scales TO service_role;
ALTER TABLE public.company_scales ENABLE ROW LEVEL SECURITY;
CREATE POLICY company_scales_read ON public.company_scales FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));

CREATE TABLE public.product_preparation_defaults (
  company_id uuid NOT NULL REFERENCES public.companies(id),
  product_id uuid NOT NULL REFERENCES public.products(id),
  tare_id uuid NOT NULL REFERENCES public.company_tares(id),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, product_id)
);
CREATE INDEX product_preparation_defaults_product_idx ON public.product_preparation_defaults (product_id);
CREATE INDEX product_preparation_defaults_tare_idx ON public.product_preparation_defaults (tare_id);
GRANT SELECT ON public.product_preparation_defaults TO authenticated;
GRANT ALL ON public.product_preparation_defaults TO service_role;
ALTER TABLE public.product_preparation_defaults ENABLE ROW LEVEL SECURITY;
CREATE POLICY product_preparation_defaults_read ON public.product_preparation_defaults FOR SELECT TO authenticated USING (public.preparation_actor_allowed(company_id));

ALTER TABLE public.hoppers
  ADD COLUMN short_name text CHECK (short_name IS NULL OR char_length(btrim(short_name)) BETWEEN 1 AND 12),
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0;

ALTER TABLE public.order_preparation_lines
  ADD COLUMN gross_weight_kg numeric CHECK (gross_weight_kg IS NULL OR gross_weight_kg > 0),
  ADD COLUMN tare_weight_kg numeric CHECK (tare_weight_kg IS NULL OR tare_weight_kg >= 0),
  ADD COLUMN tare_containers integer CHECK (tare_containers IS NULL OR tare_containers >= 1),
  ADD COLUMN tare_id uuid REFERENCES public.company_tares(id),
  ADD COLUMN weight_source_kind text CHECK (weight_source_kind IS NULL OR weight_source_kind IN ('scale','hopper')),
  ADD COLUMN weight_source_id uuid,
  ADD COLUMN weight_source_name text,
  ADD COLUMN weight_source_edited boolean;
ALTER TABLE public.order_preparation_added_lines
  ADD COLUMN gross_weight_kg numeric CHECK (gross_weight_kg IS NULL OR gross_weight_kg > 0),
  ADD COLUMN tare_weight_kg numeric CHECK (tare_weight_kg IS NULL OR tare_weight_kg >= 0),
  ADD COLUMN tare_containers integer CHECK (tare_containers IS NULL OR tare_containers >= 1),
  ADD COLUMN tare_id uuid REFERENCES public.company_tares(id),
  ADD COLUMN weight_source_kind text CHECK (weight_source_kind IS NULL OR weight_source_kind IN ('scale','hopper')),
  ADD COLUMN weight_source_id uuid,
  ADD COLUMN weight_source_name text,
  ADD COLUMN weight_source_edited boolean;
COMMENT ON COLUMN public.order_preparation_lines.tare_weight_kg IS 'Tara totale (tara × contenitori): netto = gross_weight_kg − tare_weight_kg = effective_weight_kg.';
COMMENT ON COLUMN public.order_preparation_added_lines.tare_weight_kg IS 'Tara totale (tara × contenitori): netto = gross_weight_kg − tare_weight_kg = effective_weight_kg.';
CREATE INDEX preparation_lines_tare_idx ON public.order_preparation_lines (tare_id) WHERE tare_id IS NOT NULL;
CREATE INDEX preparation_added_lines_tare_idx ON public.order_preparation_added_lines (tare_id) WHERE tare_id IS NOT NULL;

-- Tare: gestione dell'amministratore.
CREATE FUNCTION public.manage_company_tare(_company_id uuid, _action text, _tare_id uuid DEFAULT NULL, _name text DEFAULT NULL, _weight_kg numeric DEFAULT NULL, _sort_order integer DEFAULT NULL, _is_active boolean DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_name text := NULLIF(btrim(coalesce(_name,'')),''); cur public.company_tares;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF _action NOT IN ('create','update','set_active') THEN RAISE EXCEPTION 'Azione non valida'; END IF;
  IF _action <> 'create' THEN
    SELECT * INTO cur FROM public.company_tares WHERE id=_tare_id AND company_id=_company_id;
    IF cur.id IS NULL THEN RAISE EXCEPTION 'Tara non trovata'; END IF;
  END IF;
  IF _action IN ('create','update') THEN
    IF v_name IS NULL OR char_length(v_name) > 30 THEN RAISE EXCEPTION 'Il nome è obbligatorio (massimo 30 caratteri)'; END IF;
    IF _weight_kg IS NULL OR _weight_kg <= 0 OR _weight_kg >= 1000 THEN RAISE EXCEPTION 'Scrivi un peso maggiore di zero'; END IF;
    IF EXISTS (SELECT 1 FROM public.company_tares t WHERE t.company_id=_company_id AND lower(btrim(t.name))=lower(v_name) AND t.id IS DISTINCT FROM cur.id) THEN RAISE EXCEPTION 'Esiste già una tara con questo nome'; END IF;
  END IF;
  IF _action='set_active' AND _is_active IS NULL THEN RAISE EXCEPTION 'Stato mancante'; END IF;
  IF _action='create' THEN
    INSERT INTO public.company_tares(company_id,name,weight_kg,sort_order,created_by) VALUES(_company_id,v_name,_weight_kg,coalesce(_sort_order,0),auth.uid()) RETURNING id INTO v_id;
  ELSIF _action='update' THEN
    UPDATE public.company_tares SET name=v_name,weight_kg=_weight_kg,sort_order=coalesce(_sort_order,sort_order),updated_at=now() WHERE id=cur.id RETURNING id INTO v_id;
  ELSE
    UPDATE public.company_tares SET is_active=_is_active,updated_at=now() WHERE id=cur.id RETURNING id INTO v_id;
  END IF;
  INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
  VALUES(_company_id,auth.uid(),'tare.'||_action,'company_tare',v_id,(SELECT to_jsonb(t) FROM public.company_tares t WHERE t.id=v_id));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.manage_company_tare(uuid,text,uuid,text,numeric,integer,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_company_tare(uuid,text,uuid,text,numeric,integer,boolean) TO authenticated, service_role;

-- «Salva con un nome» dal popup: chi può preparare l'ordine; l'azienda la decide l'ordine.
CREATE FUNCTION public.save_preparation_tare(_order_id uuid, _name text, _weight_kg numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; v_id uuid; v_name text := NULLIF(btrim(coalesce(_name,'')),'');
BEGIN
  c := public.order_supplier_company(_order_id);
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  IF v_name IS NULL OR char_length(v_name) > 30 OR _weight_kg IS NULL OR _weight_kg <= 0 OR _weight_kg >= 1000 THEN RAISE EXCEPTION 'PREP_INVALID_TARE'; END IF;
  IF EXISTS (SELECT 1 FROM public.company_tares t WHERE t.company_id=c AND lower(btrim(t.name))=lower(v_name)) THEN RAISE EXCEPTION 'PREP_TARE_EXISTS'; END IF;
  INSERT INTO public.company_tares(company_id,name,weight_kg,sort_order,created_by)
  VALUES(c,v_name,_weight_kg,coalesce((SELECT max(sort_order)+1 FROM public.company_tares WHERE company_id=c),0),auth.uid()) RETURNING id INTO v_id;
  INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
  VALUES(c,auth.uid(),'tare.create_from_preparation','company_tare',v_id,jsonb_build_object('name',v_name,'weight_kg',_weight_kg));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.save_preparation_tare(uuid,text,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_preparation_tare(uuid,text,numeric) TO authenticated, service_role;

CREATE FUNCTION public.manage_company_scale(_company_id uuid, _action text, _scale_id uuid DEFAULT NULL, _name text DEFAULT NULL, _sort_order integer DEFAULT NULL, _is_active boolean DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_name text := NULLIF(btrim(coalesce(_name,'')),''); cur public.company_scales;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF _action NOT IN ('create','update','set_active') THEN RAISE EXCEPTION 'Azione non valida'; END IF;
  IF _action <> 'create' THEN
    SELECT * INTO cur FROM public.company_scales WHERE id=_scale_id AND company_id=_company_id;
    IF cur.id IS NULL THEN RAISE EXCEPTION 'Bilancia non trovata'; END IF;
  END IF;
  IF _action IN ('create','update') THEN
    IF v_name IS NULL OR char_length(v_name) > 12 THEN RAISE EXCEPTION 'Il nome è obbligatorio (massimo 12 caratteri)'; END IF;
    IF EXISTS (SELECT 1 FROM public.company_scales s WHERE s.company_id=_company_id AND lower(btrim(s.name))=lower(v_name) AND s.id IS DISTINCT FROM cur.id) THEN RAISE EXCEPTION 'Esiste già una bilancia con questo nome'; END IF;
  END IF;
  IF _action='set_active' AND _is_active IS NULL THEN RAISE EXCEPTION 'Stato mancante'; END IF;
  IF _action='create' THEN
    INSERT INTO public.company_scales(company_id,name,sort_order,created_by) VALUES(_company_id,v_name,coalesce(_sort_order,0),auth.uid()) RETURNING id INTO v_id;
  ELSIF _action='update' THEN
    UPDATE public.company_scales SET name=v_name,sort_order=coalesce(_sort_order,sort_order),updated_at=now() WHERE id=cur.id RETURNING id INTO v_id;
  ELSE
    UPDATE public.company_scales SET is_active=_is_active,updated_at=now() WHERE id=cur.id RETURNING id INTO v_id;
  END IF;
  INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
  VALUES(_company_id,auth.uid(),'scale.'||_action,'company_scale',v_id,(SELECT to_jsonb(s) FROM public.company_scales s WHERE s.id=v_id));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.manage_company_scale(uuid,text,uuid,text,integer,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_company_scale(uuid,text,uuid,text,integer,boolean) TO authenticated, service_role;

-- Tara abituale del prodotto: solo l'amministratore; _tare_id NULL la toglie.
CREATE FUNCTION public.set_product_preparation_tare(_company_id uuid, _product_id uuid, _tare_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id=_product_id AND p.company_id=_company_id) THEN RAISE EXCEPTION 'Prodotto non trovato'; END IF;
  IF _tare_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.company_tares t WHERE t.id=_tare_id AND t.company_id=_company_id) THEN RAISE EXCEPTION 'Tara non trovata'; END IF;
  IF _tare_id IS NULL THEN
    DELETE FROM public.product_preparation_defaults WHERE company_id=_company_id AND product_id=_product_id;
  ELSE
    INSERT INTO public.product_preparation_defaults(company_id,product_id,tare_id,updated_by) VALUES(_company_id,_product_id,_tare_id,auth.uid())
    ON CONFLICT (company_id,product_id) DO UPDATE SET tare_id=EXCLUDED.tare_id,updated_by=EXCLUDED.updated_by,updated_at=now();
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.set_product_preparation_tare(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_product_preparation_tare(uuid,uuid,uuid) TO authenticated, service_role;

-- Nome corto e ordine del pulsante della tramoggia: funzione separata, manage_hopper resta invariata.
CREATE FUNCTION public.set_hopper_button(_hopper_id uuid, _short_name text, _sort_order integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE h public.hoppers; v_name text := NULLIF(btrim(coalesce(_short_name,'')),'');
BEGIN
  SELECT * INTO h FROM public.hoppers WHERE id=_hopper_id;
  IF h.id IS NULL OR auth.uid() IS NULL OR NOT public.is_company_admin(h.company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF NOT public.company_sells(h.company_id) THEN RAISE EXCEPTION 'Le tramogge sono disponibili solo con il profilo «Vendo» attivo'; END IF;
  IF v_name IS NOT NULL AND char_length(v_name) > 12 THEN RAISE EXCEPTION 'Il nome corto può avere al massimo 12 caratteri'; END IF;
  UPDATE public.hoppers SET short_name=v_name,sort_order=coalesce(_sort_order,sort_order),updated_at=now() WHERE id=h.id;
  INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
  VALUES(h.company_id,auth.uid(),'hopper.set_button','hopper',h.id,jsonb_build_object('short_name',v_name,'sort_order',coalesce(_sort_order,h.sort_order)));
  RETURN h.id;
END $$;
REVOKE ALL ON FUNCTION public.set_hopper_button(uuid,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_hopper_button(uuid,text,integer) TO authenticated, service_role;

-- Salvataggio riga con pesata: avvolge le funzioni esistenti (invariate) e registra lordo/tara/provenienza nella stessa operazione.
CREATE FUNCTION public.save_preparation_line_weighed(_order_id uuid, _action text, _source_signature text, _version integer, _item_id uuid, _line_version integer, _added boolean, _quantity numeric, _weight_kg numeric, _unit_code text, _preparer_note text, _notify_customer boolean, _gross_kg numeric DEFAULT NULL, _tare_kg numeric DEFAULT NULL, _containers integer DEFAULT NULL, _tare_id uuid DEFAULT NULL, _source_kind text DEFAULT NULL, _source_id uuid DEFAULT NULL, _source_edited boolean DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid; src_name text; old_g numeric; old_t numeric; old_w numeric; g numeric; t numeric; w jsonb; ev uuid;
BEGIN
  c := public.order_supplier_company(_order_id);
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  IF _gross_kg IS NOT NULL THEN
    IF _weight_kg IS NULL OR _gross_kg <= 0 OR coalesce(_tare_kg,0) < 0 OR coalesce(_containers,1) < 1 OR _gross_kg - coalesce(_tare_kg,0) <= 0
       OR abs(_gross_kg - coalesce(_tare_kg,0) - _weight_kg) > 0.001 THEN RAISE EXCEPTION 'PREP_INVALID_NET'; END IF;
    IF _tare_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.company_tares x WHERE x.id=_tare_id AND x.company_id=c) THEN RAISE EXCEPTION 'PREP_INVALID_TARE'; END IF;
  END IF;
  IF _source_kind IS NOT NULL THEN
    IF _source_kind='scale' THEN SELECT s.name INTO src_name FROM public.company_scales s WHERE s.id=_source_id AND s.company_id=c;
    ELSIF _source_kind='hopper' THEN SELECT coalesce(nullif(btrim(h.short_name),''),h.board_code) INTO src_name FROM public.hoppers h WHERE h.id=_source_id AND h.company_id=c;
    END IF;
    IF src_name IS NULL THEN RAISE EXCEPTION 'PREP_INVALID_SOURCE'; END IF;
  END IF;
  IF coalesce(_added,false) THEN
    SELECT gross_weight_kg,tare_weight_kg,effective_weight_kg INTO old_g,old_t,old_w FROM public.order_preparation_added_lines WHERE id=_item_id AND order_id=_order_id;
    PERFORM public.manage_preparation_added_line(_order_id,_action,_source_signature,_item_id,_line_version,NULL::uuid,_quantity,_weight_kg,_unit_code,_preparer_note,coalesce(_notify_customer,false));
  ELSE
    SELECT gross_weight_kg,tare_weight_kg,effective_weight_kg INTO old_g,old_t,old_w FROM public.order_preparation_lines WHERE item_id=_item_id AND order_id=_order_id;
    PERFORM public.manage_order_preparation(_order_id,_action,_source_signature,_version,_item_id,_line_version,NULL::uuid,_quantity,_weight_kg,_unit_code,_preparer_note,coalesce(_notify_customer,false));
  END IF;
  IF _action IN ('missing','unlock') THEN
    w := jsonb_build_object('gross_weight_kg',NULL,'tare_weight_kg',NULL,'tare_containers',NULL,'tare_id',NULL,'weight_source_kind',NULL,'weight_source_id',NULL,'weight_source_name',NULL,'weight_source_edited',NULL);
  ELSIF _action IN ('confirm','correct','add','finish','resume','replace') AND _quantity IS NOT NULL THEN
    IF _action='add' AND (old_g IS NOT NULL OR _gross_kg IS NOT NULL) AND _weight_kg IS NOT NULL THEN
      g := coalesce(old_g,old_w,0) + coalesce(_gross_kg,_weight_kg); t := coalesce(old_t,0) + coalesce(_tare_kg,0);
    ELSIF _action='add' AND _gross_kg IS NULL THEN RETURN jsonb_build_object('ok',true);
    ELSE g := _gross_kg; t := CASE WHEN _gross_kg IS NULL THEN NULL ELSE coalesce(_tare_kg,0) END; END IF;
    w := jsonb_build_object('gross_weight_kg',g,'tare_weight_kg',t,'tare_containers',CASE WHEN g IS NULL THEN NULL ELSE coalesce(_containers,1) END,'tare_id',CASE WHEN g IS NULL THEN NULL ELSE _tare_id END,
         'weight_source_kind',_source_kind,'weight_source_id',CASE WHEN _source_kind IS NULL THEN NULL ELSE _source_id END,'weight_source_name',src_name,'weight_source_edited',CASE WHEN _source_kind IS NULL THEN NULL ELSE coalesce(_source_edited,false) END);
  ELSE RETURN jsonb_build_object('ok',true); END IF;
  IF coalesce(_added,false) THEN
    UPDATE public.order_preparation_added_lines SET gross_weight_kg=(w->>'gross_weight_kg')::numeric,tare_weight_kg=(w->>'tare_weight_kg')::numeric,tare_containers=(w->>'tare_containers')::integer,tare_id=(w->>'tare_id')::uuid,
      weight_source_kind=w->>'weight_source_kind',weight_source_id=(w->>'weight_source_id')::uuid,weight_source_name=w->>'weight_source_name',weight_source_edited=(w->>'weight_source_edited')::boolean WHERE id=_item_id;
    SELECT e.id INTO ev FROM public.order_preparation_events e WHERE e.order_id=_order_id AND e.added_line_id=_item_id ORDER BY e.created_at DESC,e.id DESC LIMIT 1;
  ELSE
    UPDATE public.order_preparation_lines SET gross_weight_kg=(w->>'gross_weight_kg')::numeric,tare_weight_kg=(w->>'tare_weight_kg')::numeric,tare_containers=(w->>'tare_containers')::integer,tare_id=(w->>'tare_id')::uuid,
      weight_source_kind=w->>'weight_source_kind',weight_source_id=(w->>'weight_source_id')::uuid,weight_source_name=w->>'weight_source_name',weight_source_edited=(w->>'weight_source_edited')::boolean WHERE item_id=_item_id;
    SELECT e.id INTO ev FROM public.order_preparation_events e WHERE e.order_id=_order_id AND e.item_id=_item_id ORDER BY e.created_at DESC,e.id DESC LIMIT 1;
  END IF;
  -- La pesata entra nel registro della stessa operazione appena scritta.
  UPDATE public.order_preparation_events SET after_data = after_data || w WHERE id=ev AND created_at=now();
  RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.save_preparation_line_weighed(uuid,text,text,integer,uuid,integer,boolean,numeric,numeric,text,text,boolean,numeric,numeric,integer,uuid,text,uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_preparation_line_weighed(uuid,text,text,integer,uuid,integer,boolean,numeric,numeric,text,text,boolean,numeric,numeric,integer,uuid,text,uuid,boolean) TO authenticated, service_role;

-- Lettura per il popup: tare, bilance, tramogge attive, tare abituali e pesate delle righe aperte.
CREATE FUNCTION public.preparation_weighing_bundle(_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
  SELECT company_id INTO c FROM public.company_members WHERE id=_member_id AND user_id=auth.uid() AND status='attivo';
  IF c IS NULL OR NOT public.preparation_actor_allowed(c) THEN RAISE EXCEPTION 'PREP_FORBIDDEN'; END IF;
  RETURN jsonb_build_object(
    'tares',coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'weightKg',t.weight_kg) ORDER BY t.sort_order,lower(t.name)) FROM public.company_tares t WHERE t.company_id=c AND t.is_active),'[]'::jsonb),
    'scales',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'isTest',s.is_test) ORDER BY s.sort_order,lower(s.name)) FROM public.company_scales s WHERE s.company_id=c AND s.is_active),'[]'::jsonb),
    'hoppers',coalesce((SELECT jsonb_agg(jsonb_build_object('id',h.id,'name',left(coalesce(nullif(btrim(h.short_name),''),h.board_code),12),'productId',h.product_id) ORDER BY h.sort_order,lower(h.board_code)) FROM public.hoppers h WHERE h.company_id=c AND h.is_active),'[]'::jsonb),
    'defaults',coalesce((SELECT jsonb_object_agg(d.product_id,d.tare_id) FROM public.product_preparation_defaults d JOIN public.company_tares t ON t.id=d.tare_id AND t.is_active WHERE d.company_id=c),'{}'::jsonb),
    'lines',coalesce((SELECT jsonb_object_agg(x.id,x.data) FROM (
       SELECT pl.item_id AS id, jsonb_build_object('grossKg',pl.gross_weight_kg,'tareKg',pl.tare_weight_kg,'containers',pl.tare_containers,'tareId',pl.tare_id,'sourceKind',pl.weight_source_kind,'sourceName',pl.weight_source_name,'sourceEdited',pl.weight_source_edited) AS data
         FROM public.order_preparation_lines pl JOIN public.purchase_orders o ON o.id=pl.order_id WHERE pl.company_id=c AND pl.gross_weight_kg IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')
       UNION ALL
       SELECT al.id, jsonb_build_object('grossKg',al.gross_weight_kg,'tareKg',al.tare_weight_kg,'containers',al.tare_containers,'tareId',al.tare_id,'sourceKind',al.weight_source_kind,'sourceName',al.weight_source_name,'sourceEdited',al.weight_source_edited)
         FROM public.order_preparation_added_lines al JOIN public.purchase_orders o ON o.id=al.order_id WHERE al.company_id=c AND al.removed_at IS NULL AND al.gross_weight_kg IS NOT NULL AND o.status IN ('inviato','parzialmente_consegnato')) x),'{}'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.preparation_weighing_bundle(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preparation_weighing_bundle(uuid) TO authenticated, service_role;