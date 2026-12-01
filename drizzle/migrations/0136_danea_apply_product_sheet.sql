CREATE OR REPLACE FUNCTION public.danea_apply_product_sheet(
  _company_id uuid,
  _archive_id uuid,
  _user_id uuid,
  _label text,
  _received integer,
  _rows jsonb,
  _unpublish_ids uuid[],
  _full boolean
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_run uuid;
  r jsonb;
  p record;
  v_code text;
  v_desc text;
  v_pub boolean;
  v_created integer := 0;
  v_updated integer := 0;
  v_unpublished integer := 0;
  v_n integer;
  v_now timestamptz := now();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.danea_archives a
    WHERE a.id = _archive_id AND a.company_id = _company_id
      AND a.status = 'attivo' AND NOT a.is_internal
  ) THEN
    RAISE EXCEPTION 'Archivio Danea non valido per questa azienda';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('danea_product_sheet:' || _archive_id::text));

  INSERT INTO public.danea_sync_runs (company_id, archive_id, source, imported_by, mode, creator)
  VALUES (_company_id, _archive_id, 'manuale', _user_id,
          CASE WHEN _full THEN 'full' ELSE 'incremental' END::public.danea_sync_mode, _label)
  RETURNING id INTO v_run;

  FOR r IN SELECT * FROM jsonb_array_elements(coalesce(_rows, '[]'::jsonb)) LOOP
    v_code := btrim(coalesce(r->>'code', ''));
    v_desc := btrim(coalesce(r->>'description', ''));
    IF v_code = '' THEN RAISE EXCEPTION 'Riga senza codice prodotto'; END IF;
    IF v_desc = '' THEN RAISE EXCEPTION 'Prodotto % senza descrizione', v_code; END IF;
    v_pub := coalesce((r->>'publish')::boolean, false);

    SELECT id, origin, danea_um, publish_status INTO p
    FROM public.products
    WHERE company_id = _company_id AND archive_id = _archive_id AND code = v_code
    FOR UPDATE;

    IF NOT FOUND THEN
      INSERT INTO public.products (company_id, archive_id, code, description, category, subcategory,
                                   danea_um, vat_code, origin, publish_status, unpublished_at,
                                   last_received_at, last_sync_run_id)
      VALUES (_company_id, _archive_id, v_code, v_desc,
              nullif(btrim(r->>'category'), ''), nullif(btrim(r->>'subcategory'), ''),
              nullif(btrim(r->>'um'), ''), nullif(btrim(r->>'vat_code'), ''), 'danea',
              CASE WHEN v_pub THEN 'pubblicato' ELSE 'non_pubblicato' END::public.product_publish_status,
              CASE WHEN v_pub THEN NULL ELSE v_now END, v_now, v_run);
      v_created := v_created + 1;
    ELSIF p.origin <> 'danea' THEN
      RAISE EXCEPTION 'Il codice % appartiene a un prodotto non Danea: nessuna modifica', v_code;
    ELSE
      UPDATE public.products SET
        description = v_desc,
        category = CASE WHEN r ? 'category' THEN nullif(btrim(r->>'category'), '') ELSE category END,
        subcategory = CASE WHEN r ? 'subcategory' THEN nullif(btrim(r->>'subcategory'), '') ELSE subcategory END,
        danea_um = CASE WHEN r ? 'um' THEN nullif(btrim(r->>'um'), '') ELSE danea_um END,
        publish_status = CASE WHEN v_pub THEN 'pubblicato' ELSE 'non_pubblicato' END::public.product_publish_status,
        unpublished_at = CASE WHEN v_pub THEN NULL
                              WHEN publish_status = 'pubblicato' THEN v_now
                              ELSE unpublished_at END,
        last_received_at = v_now,
        last_sync_run_id = v_run
      WHERE id = p.id;
      v_updated := v_updated + 1;
      IF p.publish_status = 'pubblicato' AND NOT v_pub THEN v_unpublished := v_unpublished + 1; END IF;
      IF r ? 'um' AND lower(btrim(coalesce(p.danea_um, ''))) <> lower(btrim(coalesce(r->>'um', ''))) THEN
        UPDATE public.product_sale_units SET needs_review = true
        WHERE product_id = p.id AND conversion_factor IS NOT NULL;
      END IF;
    END IF;
  END LOOP;

  -- Rimozioni scelte dall'utente: solo prodotti Danea oggi pubblicati, mai cancellati.
  UPDATE public.products SET publish_status = 'non_pubblicato', unpublished_at = v_now
  WHERE id = ANY (coalesce(_unpublish_ids, '{}'::uuid[]))
    AND company_id = _company_id AND archive_id = _archive_id
    AND origin = 'danea' AND publish_status = 'pubblicato'
    AND last_sync_run_id IS DISTINCT FROM v_run
    AND NOT (created_from_document_id IS NOT NULL AND last_sync_run_id IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_unpublished := v_unpublished + v_n;

  UPDATE public.danea_sync_runs SET
    outcome = 'completato', received_count = coalesce(_received, 0), created_count = v_created,
    updated_count = v_updated, unpublished_count = v_unpublished, finished_at = now()
  WHERE id = v_run;

  RETURN jsonb_build_object('run_id', v_run, 'created', v_created, 'updated', v_updated, 'unpublished', v_unpublished);
END;
$$;

REVOKE ALL ON FUNCTION public.danea_apply_product_sheet(uuid, uuid, uuid, text, integer, jsonb, uuid[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.danea_apply_product_sheet(uuid, uuid, uuid, text, integer, jsonb, uuid[], boolean) TO service_role;