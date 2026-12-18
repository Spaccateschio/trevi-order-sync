-- 1. Bozze del caricamento multiplo
CREATE TABLE public.shared_image_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_user_id uuid NOT NULL,
 file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 200),
 name text NOT NULL DEFAULT '' CHECK (length(name) <= 60),
 tags text NOT NULL DEFAULT '' CHECK (length(tags) <= 700),
 sector text NOT NULL DEFAULT '' CHECK (length(sector) <= 60),
 category text NOT NULL DEFAULT '' CHECK (length(category) <= 60),
 subcategory text NOT NULL DEFAULT '' CHECK (length(subcategory) <= 60),
 status text NOT NULL DEFAULT 'da_sistemare' CHECK (status IN ('da_sistemare','confermata')),
 checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[0-9a-f]{64}$'),
 image_path text NOT NULL UNIQUE,
 byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 2097152),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shared_image_drafts_owner_created ON public.shared_image_drafts(owner_user_id, created_at, id);
GRANT SELECT ON public.shared_image_drafts TO authenticated;
GRANT ALL ON public.shared_image_drafts TO service_role;
ALTER TABLE public.shared_image_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY shared_image_drafts_own_read ON public.shared_image_drafts FOR SELECT TO authenticated
 USING (owner_user_id = (select auth.uid()) AND public._is_active_platform_super());
COMMENT ON TABLE public.shared_image_drafts IS 'Platform-wide, not company-owned: private drafts of the bulk gallery upload, one owner (super admin). Written only by manage_shared_image_draft.';

CREATE FUNCTION public.manage_shared_image_draft(_action text, _id uuid DEFAULT NULL, _file_name text DEFAULT NULL, _name text DEFAULT NULL, _tags text DEFAULT NULL, _sector text DEFAULT NULL, _category text DEFAULT NULL, _subcategory text DEFAULT NULL, _status text DEFAULT NULL, _path text DEFAULT NULL, _checksum text DEFAULT NULL, _bytes integer DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result text; total integer;
BEGIN
 IF NOT public._is_active_platform_super() THEN RAISE EXCEPTION 'Operazione riservata al super amministratore'; END IF;
 IF _action = 'crea' THEN
  IF _path IS NULL OR _path NOT LIKE 'bozze/' || auth.uid()::text || '/%' THEN RAISE EXCEPTION 'Percorso della bozza non valido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('shared_image_drafts:' || auth.uid()::text));
  SELECT count(*) INTO total FROM public.shared_image_drafts WHERE owner_user_id = auth.uid();
  IF total >= 100 THEN RAISE EXCEPTION 'Hai già 100 bozze: salva o scarta prima di caricarne altre'; END IF;
  INSERT INTO public.shared_image_drafts(owner_user_id,file_name,name,tags,sector,category,subcategory,checksum_sha256,image_path,byte_size)
  VALUES(auth.uid(),btrim(coalesce(_file_name,'')),coalesce(_name,''),coalesce(_tags,''),coalesce(_sector,''),coalesce(_category,''),coalesce(_subcategory,''),_checksum,_path,_bytes)
  RETURNING id::text INTO result;
 ELSIF _action = 'aggiorna' THEN
  IF _status IS NULL OR _status NOT IN ('da_sistemare','confermata') THEN RAISE EXCEPTION 'Stato della bozza non valido'; END IF;
  UPDATE public.shared_image_drafts SET name=coalesce(_name,''),tags=coalesce(_tags,''),sector=coalesce(_sector,''),category=coalesce(_category,''),subcategory=coalesce(_subcategory,''),status=_status,updated_at=now()
  WHERE id=_id AND owner_user_id=auth.uid() RETURNING id::text INTO result;
  IF result IS NULL THEN RAISE EXCEPTION 'Bozza non trovata'; END IF;
 ELSIF _action = 'scarta' THEN
  DELETE FROM public.shared_image_drafts WHERE id=_id AND owner_user_id=auth.uid() RETURNING image_path INTO result;
  IF result IS NULL THEN RAISE EXCEPTION 'Bozza non trovata'; END IF;
 ELSE
  RAISE EXCEPTION 'Azione non riconosciuta';
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.manage_shared_image_draft(text,uuid,text,text,text,text,text,text,text,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_shared_image_draft(text,uuid,text,text,text,text,text,text,text,text,text,integer) TO authenticated,service_role;

-- 2. Archiviazione delle immagini di galleria (mai cancellazione)
ALTER TABLE public.shared_product_images ADD COLUMN archived_at timestamptz, ADD COLUMN archived_by uuid;
CREATE INDEX shared_product_images_archived ON public.shared_product_images(archived_at) WHERE archived_at IS NOT NULL;

CREATE FUNCTION public.archive_shared_product_image(_id uuid, _archive boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE current_row record;
BEGIN
 IF NOT public._is_active_platform_super() THEN RAISE EXCEPTION 'Operazione riservata al super amministratore'; END IF;
 SELECT name, archived_at INTO current_row FROM public.shared_product_images WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 IF (current_row.archived_at IS NOT NULL) = coalesce(_archive,false) THEN RETURN; END IF;
 UPDATE public.shared_product_images SET archived_at = CASE WHEN _archive THEN now() END, archived_by = CASE WHEN _archive THEN auth.uid() END WHERE id=_id;
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,details)
 VALUES(auth.uid(),'impostazioni',CASE WHEN _archive THEN 'galleria_immagine_archiviata' ELSE 'galleria_immagine_ripristinata' END,jsonb_build_object('image_id',_id,'name',current_row.name));
END $$;
REVOKE ALL ON FUNCTION public.archive_shared_product_image(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.archive_shared_product_image(uuid,boolean) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.select_product_library_image(_product_id uuid, _image_id uuid, _prefer boolean DEFAULT true)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE company uuid; linked uuid;
BEGIN
 SELECT company_id, library_image_id INTO company, linked FROM public.products WHERE id=_product_id FOR UPDATE;
 IF company IS NULL OR NOT public.is_company_admin(company) THEN RAISE EXCEPTION 'Operazione riservata agli amministratori dell’azienda'; END IF;
 IF _image_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.shared_product_images WHERE id=_image_id) THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 IF _image_id IS NOT NULL AND linked IS DISTINCT FROM _image_id AND EXISTS(SELECT 1 FROM public.shared_product_images WHERE id=_image_id AND archived_at IS NOT NULL) THEN RAISE EXCEPTION 'Questa immagine non è più in galleria: scegline un’altra'; END IF;
 PERFORM set_config('app.library_image_rpc','on',true);
 UPDATE public.products SET library_image_id=_image_id,prefer_library_image=(_prefer AND _image_id IS NOT NULL) WHERE id=_product_id;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail) VALUES(company,auth.uid(),'product_image.library_selected','product',_product_id,jsonb_build_object('image_id',_image_id,'prefer',_prefer));
END $function$;

-- 3. Versioni precedenti delle foto (i file sostituiti restano)
CREATE TABLE public.shared_product_image_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 image_id uuid NOT NULL REFERENCES public.shared_product_images(id),
 image_path text NOT NULL UNIQUE,
 checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[0-9a-f]{64}$'),
 byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 2097152),
 replaced_at timestamptz NOT NULL DEFAULT now(),
 replaced_by uuid NOT NULL
);
CREATE INDEX shared_product_image_versions_image ON public.shared_product_image_versions(image_id, replaced_at DESC, id DESC);
GRANT SELECT ON public.shared_product_image_versions TO authenticated;
GRANT ALL ON public.shared_product_image_versions TO service_role;
ALTER TABLE public.shared_product_image_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY shared_image_versions_super_read ON public.shared_product_image_versions FOR SELECT TO authenticated USING (public._is_active_platform_super());
COMMENT ON TABLE public.shared_product_image_versions IS 'Platform-wide, not company-owned: photos replaced on a shared gallery image. Files are never deleted. Written only by manage_shared_product_image and restore_shared_product_image_version.';

CREATE OR REPLACE FUNCTION public.manage_shared_product_image(_id uuid, _name text, _category text, _keywords text[], _path text DEFAULT NULL::text, _checksum text DEFAULT NULL::text, _bytes integer DEFAULT NULL::integer, _sector text DEFAULT NULL::text, _subcategory text DEFAULT NULL::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE result uuid; sector_row record; category_row record; sub_name text := NULL; old_row record; replaced boolean := false;
BEGIN
 IF NOT public._is_active_platform_super() THEN RAISE EXCEPTION 'Operazione riservata al super amministratore'; END IF;
 SELECT id, name INTO sector_row FROM public.shared_image_categories WHERE parent_id IS NULL AND lower(name) = lower(btrim(coalesce(_sector,'')));
 IF NOT FOUND THEN RAISE EXCEPTION 'Scegli un settore dall’elenco'; END IF;
 SELECT id, name INTO category_row FROM public.shared_image_categories WHERE parent_id = sector_row.id AND lower(name) = lower(btrim(coalesce(_category,'')));
 IF NOT FOUND THEN RAISE EXCEPTION 'Scegli una categoria dall’elenco'; END IF;
 IF nullif(btrim(coalesce(_subcategory,'')),'') IS NOT NULL THEN
  SELECT name INTO sub_name FROM public.shared_image_categories WHERE parent_id = category_row.id AND lower(name) = lower(btrim(_subcategory));
  IF NOT FOUND THEN RAISE EXCEPTION 'Scegli una sottocategoria dall’elenco'; END IF;
 END IF;
 IF _id IS NULL THEN
  INSERT INTO public.shared_product_images(name,sector,category,subcategory,keywords,image_path,checksum_sha256,byte_size,uploaded_by)
  VALUES(btrim(_name),sector_row.name,category_row.name,sub_name,_keywords,_path,_checksum,_bytes,auth.uid()) RETURNING id INTO result;
 ELSE
  IF _path IS NOT NULL THEN
   SELECT image_path, checksum_sha256, byte_size INTO old_row FROM public.shared_product_images WHERE id=_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
   IF _checksum IS NULL OR _bytes IS NULL THEN RAISE EXCEPTION 'Foto nuova non valida'; END IF;
   IF old_row.checksum_sha256 = _checksum THEN RAISE EXCEPTION 'È la stessa foto già in uso'; END IF;
   INSERT INTO public.shared_product_image_versions(image_id,image_path,checksum_sha256,byte_size,replaced_by) VALUES(_id,old_row.image_path,old_row.checksum_sha256,old_row.byte_size,auth.uid());
   UPDATE public.shared_product_images SET image_path=_path,checksum_sha256=_checksum,byte_size=_bytes WHERE id=_id;
   replaced := true;
  END IF;
  UPDATE public.shared_product_images SET name=btrim(_name),sector=sector_row.name,category=category_row.name,subcategory=sub_name,keywords=_keywords,updated_at=now() WHERE id=_id RETURNING id INTO result;
  IF result IS NULL THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 END IF;
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,details) VALUES(auth.uid(),'impostazioni',CASE WHEN replaced THEN 'galleria_immagine_sostituita' ELSE 'galleria_immagini_salvata' END,jsonb_build_object('image_id',result,'name',_name));
 RETURN result;
END $function$;

CREATE FUNCTION public.restore_shared_product_image_version(_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE image_row record; version_row record;
BEGIN
 IF NOT public._is_active_platform_super() THEN RAISE EXCEPTION 'Operazione riservata al super amministratore'; END IF;
 SELECT name, image_path, checksum_sha256, byte_size INTO image_row FROM public.shared_product_images WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 SELECT id, image_path, checksum_sha256, byte_size INTO version_row FROM public.shared_product_image_versions WHERE image_id=_id ORDER BY replaced_at DESC, id DESC LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Nessuna foto precedente da ripristinare'; END IF;
 UPDATE public.shared_product_images SET image_path=version_row.image_path,checksum_sha256=version_row.checksum_sha256,byte_size=version_row.byte_size,updated_at=now() WHERE id=_id;
 UPDATE public.shared_product_image_versions SET image_path=image_row.image_path,checksum_sha256=image_row.checksum_sha256,byte_size=image_row.byte_size,replaced_at=now(),replaced_by=auth.uid() WHERE id=version_row.id;
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,details) VALUES(auth.uid(),'impostazioni','galleria_immagine_foto_ripristinata',jsonb_build_object('image_id',_id,'name',image_row.name));
 RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.restore_shared_product_image_version(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.restore_shared_product_image_version(uuid) TO authenticated,service_role;