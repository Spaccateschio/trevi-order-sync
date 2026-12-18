-- 1) Colonne additive
ALTER TABLE public.customer_destinations
  ADD COLUMN buyer_address_id uuid REFERENCES public.addresses(id),
  ADD COLUMN is_head_office boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.customer_destinations.buyer_address_id IS
  'Indirizzo di consegna del CLIENTE (addresses.company_id = azienda cliente) abbinato a questa destinazione Danea. NULL = locale da abbinare.';
COMMENT ON COLUMN public.customer_destinations.is_head_office IS
  'Sede del cliente: nello scarico Danea il documento esce senza campi Delivery*.';

CREATE UNIQUE INDEX customer_destinations_buyer_address_active_idx
  ON public.customer_destinations (customer_record_id, buyer_address_id)
  WHERE buyer_address_id IS NOT NULL AND status = 'attivo';
CREATE INDEX customer_destinations_buyer_address_idx
  ON public.customer_destinations (buyer_address_id)
  WHERE buyer_address_id IS NOT NULL;

ALTER TABLE public.danea_order_exports
  ADD COLUMN deliveries jsonb NOT NULL DEFAULT '{}'::jsonb;
COMMENT ON COLUMN public.danea_order_exports.deliveries IS
  'Per ordine (chiave = id ordine): blocco di consegna scritto nell''XML al primo scarico. I riscarichi lo riusano senza ricalcolo.';

-- 2) Controllo dell'abbinamento (vale anche per le scritture dirette ammesse dalle policy)
CREATE OR REPLACE FUNCTION public.validate_customer_destination()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _owner uuid;
BEGIN
  IF NEW.customer_record_id IS NOT NULL THEN
    SELECT seller_company_id INTO _owner FROM public.customer_records WHERE id = NEW.customer_record_id;
    IF _owner IS NULL THEN RAISE EXCEPTION 'Cliente inesistente'; END IF;
    NEW.seller_company_id := _owner;
    NEW.buyer_company_id := NULL;
    IF NEW.address_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.addresses a
      WHERE a.id = NEW.address_id AND a.customer_record_id = NEW.customer_record_id
    ) THEN
      RAISE EXCEPTION 'L''indirizzo non appartiene a questo cliente';
    END IF;
    IF NEW.buyer_address_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.buyer_address_id IS DISTINCT FROM OLD.buyer_address_id)
       AND NOT EXISTS (
         SELECT 1
         FROM public.addresses a
         JOIN public.supplier_customer_relations r ON r.buyer_company_id = a.company_id
         WHERE a.id = NEW.buyer_address_id
           AND r.customer_record_id = NEW.customer_record_id
           AND r.seller_company_id = _owner
           AND r.status = 'attivo'
       ) THEN
      RAISE EXCEPTION 'Il locale scelto non appartiene all''azienda cliente collegata a questa scheda';
    END IF;
  ELSIF NEW.supplier_record_id IS NOT NULL THEN
    SELECT buyer_company_id INTO _owner FROM public.supplier_records WHERE id = NEW.supplier_record_id;
    IF _owner IS NULL THEN RAISE EXCEPTION 'Fornitore inesistente'; END IF;
    NEW.buyer_company_id := _owner;
    NEW.seller_company_id := NULL;
    NEW.buyer_address_id := NULL;
    NEW.is_head_office := false;
    IF NEW.address_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.addresses a
      WHERE a.id = NEW.address_id AND a.supplier_record_id = NEW.supplier_record_id
    ) THEN
      RAISE EXCEPTION 'L''indirizzo non appartiene a questo fornitore';
    END IF;
  ELSE
    RAISE EXCEPTION 'Indica il cliente o il fornitore del punto operativo';
  END IF;

  IF NEW.label IS NULL OR btrim(NEW.label) = '' THEN
    RAISE EXCEPTION 'Il nome del punto operativo è obbligatorio';
  END IF;
  NEW.label := btrim(NEW.label);
  RETURN NEW;
END;
$function$;

-- 3) manage_customer_destination: stessa funzione, tre parametri facoltativi in più.
--    Senza _set_delivery_match l'abbinamento salvato non viene toccato (chiamate di prima invariate).
DROP FUNCTION public.manage_customer_destination(uuid, text, uuid, text, uuid, text, text, text, text, text, boolean, boolean);

CREATE FUNCTION public.manage_customer_destination(
  _customer_record_id uuid, _action text, _destination_id uuid DEFAULT NULL::uuid, _label text DEFAULT NULL::text,
  _address_id uuid DEFAULT NULL::uuid, _internal_code text DEFAULT NULL::text, _danea_reference text DEFAULT NULL::text,
  _contact_name text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _notes text DEFAULT NULL::text,
  _separate_documents boolean DEFAULT NULL::boolean, _is_default boolean DEFAULT NULL::boolean,
  _set_delivery_match boolean DEFAULT false, _buyer_address_id uuid DEFAULT NULL::uuid, _is_head_office boolean DEFAULT NULL::boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _seller uuid;
  _id uuid;
  _match boolean := coalesce(_set_delivery_match, false);
  _taken text;
BEGIN
  SELECT seller_company_id INTO _seller
  FROM public.customer_records WHERE id = _customer_record_id;
  IF _seller IS NULL THEN
    RAISE EXCEPTION 'Cliente inesistente';
  END IF;
  IF NOT public.is_company_admin(_seller) THEN
    RAISE EXCEPTION 'Solo un amministratore può gestire le destinazioni';
  END IF;

  -- Un locale del cliente può stare su una sola destinazione attiva.
  IF _action IN ('create', 'update') AND _match AND _buyer_address_id IS NOT NULL THEN
    SELECT d.label INTO _taken FROM public.customer_destinations d
     WHERE d.customer_record_id = _customer_record_id AND d.buyer_address_id = _buyer_address_id
       AND d.status = 'attivo' AND d.id IS DISTINCT FROM _destination_id
     LIMIT 1;
    IF _taken IS NOT NULL THEN
      RAISE EXCEPTION 'Questo locale del cliente è già abbinato alla destinazione «%»', _taken;
    END IF;
  ELSIF _action = 'activate' THEN
    SELECT d.label INTO _taken FROM public.customer_destinations d
      JOIN public.customer_destinations me ON me.id = _destination_id
     WHERE d.customer_record_id = _customer_record_id AND me.customer_record_id = _customer_record_id
       AND me.buyer_address_id IS NOT NULL AND d.buyer_address_id = me.buyer_address_id
       AND d.status = 'attivo' AND d.id <> me.id
     LIMIT 1;
    IF _taken IS NOT NULL THEN
      RAISE EXCEPTION 'Il locale del cliente di questa destinazione è già abbinato a «%»', _taken;
    END IF;
  END IF;

  IF _action = 'create' THEN
    INSERT INTO public.customer_destinations (
      seller_company_id, customer_record_id, address_id, label, internal_code,
      danea_reference, contact_name, phone, notes, separate_documents, created_by,
      buyer_address_id, is_head_office
    ) VALUES (
      _seller, _customer_record_id, _address_id, _label, nullif(btrim(coalesce(_internal_code,'')),''),
      nullif(btrim(coalesce(_danea_reference,'')),''), nullif(btrim(coalesce(_contact_name,'')),''),
      nullif(btrim(coalesce(_phone,'')),''), nullif(btrim(coalesce(_notes,'')),''),
      coalesce(_separate_documents, false), auth.uid(),
      CASE WHEN _match THEN _buyer_address_id END,
      CASE WHEN _match THEN coalesce(_is_head_office, false) ELSE false END
    ) RETURNING id INTO _id;

    IF coalesce(_is_default, false) OR NOT EXISTS (
      SELECT 1 FROM public.customer_destinations
      WHERE customer_record_id = _customer_record_id AND is_default AND id <> _id
    ) THEN
      UPDATE public.customer_destinations SET is_default = false
      WHERE customer_record_id = _customer_record_id AND id <> _id AND is_default;
      UPDATE public.customer_destinations SET is_default = true WHERE id = _id;
    END IF;

  ELSIF _action = 'update' THEN
    UPDATE public.customer_destinations SET
      label = coalesce(_label, label),
      address_id = _address_id,
      internal_code = nullif(btrim(coalesce(_internal_code,'')),''),
      danea_reference = nullif(btrim(coalesce(_danea_reference,'')),''),
      contact_name = nullif(btrim(coalesce(_contact_name,'')),''),
      phone = nullif(btrim(coalesce(_phone,'')),''),
      notes = nullif(btrim(coalesce(_notes,'')),''),
      separate_documents = coalesce(_separate_documents, separate_documents),
      buyer_address_id = CASE WHEN _match THEN _buyer_address_id ELSE buyer_address_id END,
      is_head_office = CASE WHEN _match THEN coalesce(_is_head_office, false) ELSE is_head_office END
    WHERE id = _destination_id AND customer_record_id = _customer_record_id
    RETURNING id INTO _id;
    IF _id IS NULL THEN
      RAISE EXCEPTION 'Destinazione inesistente';
    END IF;

  ELSIF _action IN ('activate', 'deactivate') THEN
    UPDATE public.customer_destinations
    SET status = CASE WHEN _action = 'activate' THEN 'attivo'::entity_status ELSE 'disattivato'::entity_status END,
        is_default = CASE WHEN _action = 'deactivate' THEN false ELSE is_default END
    WHERE id = _destination_id AND customer_record_id = _customer_record_id
    RETURNING id INTO _id;
    IF _id IS NULL THEN
      RAISE EXCEPTION 'Destinazione inesistente';
    END IF;

  ELSIF _action = 'set_default' THEN
    UPDATE public.customer_destinations SET is_default = false
    WHERE customer_record_id = _customer_record_id AND is_default;
    UPDATE public.customer_destinations SET is_default = true, status = 'attivo'
    WHERE id = _destination_id AND customer_record_id = _customer_record_id
    RETURNING id INTO _id;
    IF _id IS NULL THEN
      RAISE EXCEPTION 'Destinazione inesistente';
    END IF;

  ELSE
    RAISE EXCEPTION 'Azione non supportata';
  END IF;

  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_seller, auth.uid(), 'customer_destination.' || _action, 'customer_destination', _id,
          jsonb_build_object('customer_record_id', _customer_record_id)
            || CASE WHEN _match AND _action IN ('create','update')
                    THEN jsonb_build_object('buyer_address_id', _buyer_address_id, 'is_head_office', coalesce(_is_head_office, false))
                    ELSE '{}'::jsonb END);

  RETURN _id;
END;
$function$;

REVOKE ALL ON FUNCTION public.manage_customer_destination(uuid, text, uuid, text, uuid, text, text, text, text, text, boolean, boolean, boolean, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_customer_destination(uuid, text, uuid, text, uuid, text, text, text, text, text, boolean, boolean, boolean, uuid, boolean) TO authenticated, service_role;

-- 4) Locali del cliente collegato alla scheda, per l'abbinamento (solo nome e indirizzo)
CREATE FUNCTION public.customer_destination_buyer_addresses(_customer_record_id uuid)
 RETURNS TABLE(id uuid, label text, address_line text, street_number text, postal_code text, city text, province text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.owns_customer_record(_customer_record_id) THEN
    RAISE EXCEPTION 'Scheda cliente non accessibile';
  END IF;
  RETURN QUERY
    SELECT a.id, a.label, a.address_line, a.street_number, a.postal_code, a.city, a.province
    FROM public.supplier_customer_relations r
    JOIN public.addresses a ON a.company_id = r.buyer_company_id
    WHERE r.customer_record_id = _customer_record_id
      AND r.status = 'attivo'
      AND a.status = 'attivo'
    ORDER BY a.label, a.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.customer_destination_buyer_addresses(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_destination_buyer_addresses(uuid) TO authenticated, service_role;

-- 5) Regola unica: blocco di consegna di un ordine per lo scarico Danea
CREATE FUNCTION public._danea_order_delivery(_seller_company_id uuid, _customer_record_id uuid, _buyer_address_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.customer_destinations; a public.addresses; v_place text;
BEGIN
  IF _buyer_address_id IS NULL THEN RETURN NULL; END IF;

  SELECT NULLIF(concat_ws(', ',
           NULLIF(btrim(b.label), ''),
           NULLIF(btrim(concat_ws(' ', b.address_line, b.street_number)), ''),
           NULLIF(btrim(concat_ws(' ', b.postal_code, b.city, b.province)), '')), '')
    INTO v_place FROM public.addresses b WHERE b.id = _buyer_address_id;

  IF _customer_record_id IS NOT NULL THEN
    SELECT * INTO d FROM public.customer_destinations cd
     WHERE cd.customer_record_id = _customer_record_id
       AND cd.seller_company_id = _seller_company_id
       AND cd.buyer_address_id = _buyer_address_id
       AND cd.status = 'attivo'
     LIMIT 1;
  END IF;

  IF d.id IS NULL THEN
    RETURN jsonb_build_object('status', 'da_abbinare', 'place', v_place);
  END IF;
  IF d.is_head_office THEN
    RETURN jsonb_build_object('status', 'sede', 'destination_id', d.id);
  END IF;
  IF d.address_id IS NOT NULL THEN
    SELECT * INTO a FROM public.addresses x WHERE x.id = d.address_id AND x.customer_record_id = _customer_record_id;
  END IF;
  IF a.id IS NULL THEN
    RETURN jsonb_build_object('status', 'da_abbinare', 'place', v_place, 'destination_id', d.id);
  END IF;
  -- Copiati come sono nella scheda del fornitore: nessun ritocco.
  RETURN jsonb_build_object(
    'status', 'destinazione', 'destination_id', d.id,
    'name', a.label,
    'address', NULLIF(concat_ws(' ', a.address_line, a.street_number), ''),
    'postcode', a.postal_code, 'city', a.city, 'province', a.province);
END;
$function$;

REVOKE ALL ON FUNCTION public._danea_order_delivery(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._danea_order_delivery(uuid, uuid, uuid) TO service_role;

-- 6) Candidati allo scarico: stessi filtri di prima, in più il blocco «delivery».
--    Ordini già scaricati: solo quanto registrato allo scarico (mai ricalcolato).
CREATE OR REPLACE FUNCTION public.danea_orders_export_candidates(_station_id uuid, _include_exported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.danea_stations; v jsonb;
BEGIN
  s := public._danea_order_station(_station_id);
  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'sent_at'), '[]'::jsonb) INTO v FROM (
    SELECT jsonb_build_object(
      'order_id', po.id,
      'number', po.number,
      'danea_number', CASE WHEN po.danea_number_seller_id = s.company_id THEN po.danea_number END,
      'already_exported', po.danea_exported_at IS NOT NULL,
      'sent_at', po.sent_at,
      'order_date', (po.sent_at AT TIME ZONE 'Europe/Rome')::date,
      'delivery_date', po.delivery_date,
      'delivery_time_from', po.delivery_time_from,
      'delivery_time_to', po.delivery_time_to,
      'delivery_address_text', po.delivery_address_text,
      'delivery', CASE WHEN po.danea_exported_at IS NOT NULL THEN (
          SELECT e.deliveries -> po.id::text
            FROM public.danea_order_exports e
           WHERE e.station_id = s.id AND e.company_id = s.company_id
             AND e.outcome = 'scaricato' AND po.id = ANY(e.order_ids)
           ORDER BY e.created_at DESC LIMIT 1)
        ELSE public._danea_order_delivery(s.company_id, cr.id, po.destination_address_id) END,
      'notes', po.notes,
      'buyer_name', bc.legal_name,
      'customer', CASE WHEN cr.id IS NULL THEN NULL ELSE jsonb_build_object(
        'code', NULLIF(trim(cr.internal_reference), ''),
        'name', cr.legal_name, 'address', cr.address_line, 'postcode', cr.postal_code,
        'city', cr.city, 'province', cr.province, 'country', cr.country,
        'fiscal_code', cr.tax_code, 'vat_code', cr.vat_number, 'email', cr.email,
        'phone', cr.phone, 'sdi_code', cr.sdi_code, 'pec', cr.pec,
        'archive_ok', cr.archive_id IS NOT DISTINCT FROM s.archive_id) END,
      'lines', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'item_id', i.id,
          'seller_code', NULLIF(trim(sp.code), ''),
          'description', COALESCE(sp.description, i.product_name),
          'quantity', COALESCE(i.purchase_quantity, i.ordered_quantity),
          'unit', COALESCE(i.purchase_unit_code, i.unit_code),
          'price', i.unit_cost,
          'price_unit', i.price_unit_code,
          'vat_code', sp.vat_code,
          'vat_perc', sp.vat_perc,
          'notes', i.notes) ORDER BY i.created_at, i.id)
        FROM public.purchase_order_items i
        LEFT JOIN public.product_supplier_links l ON l.id = i.product_supplier_link_id
        LEFT JOIN public.products sp ON sp.id = l.b2b_item_id AND sp.company_id = s.company_id
        WHERE i.order_id = po.id), '[]'::jsonb)
    ) AS x
    FROM public.purchase_orders po
    JOIN public.supplier_customer_relations r ON r.id = po.relation_id
    LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id AND cr.seller_company_id = s.company_id
    LEFT JOIN public.companies bc ON bc.id = po.company_id
    WHERE r.seller_company_id = s.company_id
      AND po.relation_id IS NOT NULL
      AND po.status NOT IN ('bozza','annullato')
      AND po.sent_at IS NOT NULL AND po.origin <> 'telefonico_ddt'
      AND (po.danea_exported_at IS NULL
           OR (COALESCE(_include_exported, false) AND po.danea_exported_station_id = s.id))
  ) q;
  RETURN v;
END $function$;

-- 7) Fotografia del blocco di consegna scritto nel file (una volta sola, dopo la registrazione)
CREATE FUNCTION public.danea_set_export_deliveries(_station_id uuid, _export_id uuid, _deliveries jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.danea_stations;
BEGIN
  s := public._danea_order_station(_station_id);
  IF _deliveries IS NULL OR jsonb_typeof(_deliveries) <> 'object' THEN
    RAISE EXCEPTION 'Dati di consegna non validi';
  END IF;
  UPDATE public.danea_order_exports SET deliveries = _deliveries
   WHERE id = _export_id AND station_id = s.id AND outcome = 'scaricato' AND deliveries = '{}'::jsonb;
END $function$;

REVOKE ALL ON FUNCTION public.danea_set_export_deliveries(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.danea_set_export_deliveries(uuid, uuid, jsonb) TO service_role;

-- 8) Avviso «Locale da abbinare»: ordini in attesa di scarico (stessi filtri dei candidati) con locale non abbinato
CREATE FUNCTION public.danea_orders_delivery_unmatched(_company_id uuid)
 RETURNS TABLE(order_id uuid, number text, buyer_name text, customer_record_id uuid, place text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_company_member(_company_id) THEN
    RAISE EXCEPTION 'Azienda non accessibile';
  END IF;
  RETURN QUERY
    SELECT q.id, q.number, q.legal_name, q.cr_id,
           COALESCE(NULLIF(btrim(q.delivery_address_text), ''), q.d ->> 'place')
    FROM (
      SELECT po.id, po.number, bc.legal_name, cr.id AS cr_id, po.delivery_address_text, po.sent_at,
             public._danea_order_delivery(_company_id, cr.id, po.destination_address_id) AS d
      FROM public.purchase_orders po
      JOIN public.supplier_customer_relations r ON r.id = po.relation_id
      LEFT JOIN public.customer_records cr ON cr.id = r.customer_record_id AND cr.seller_company_id = _company_id
      LEFT JOIN public.companies bc ON bc.id = po.company_id
      WHERE r.seller_company_id = _company_id
        AND po.status NOT IN ('bozza','annullato')
        AND po.sent_at IS NOT NULL AND po.origin <> 'telefonico_ddt'
        AND po.danea_exported_at IS NULL
        AND po.destination_address_id IS NOT NULL
    ) q
    WHERE q.d ->> 'status' = 'da_abbinare'
    ORDER BY q.sent_at, q.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.danea_orders_delivery_unmatched(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.danea_orders_delivery_unmatched(uuid) TO authenticated, service_role;