CREATE TABLE public.shared_product_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
 category text NOT NULL CHECK (length(btrim(category)) BETWEEN 1 AND 60),
 keywords text[] NOT NULL DEFAULT '{}' CHECK (cardinality(keywords) <= 10),
 image_path text NOT NULL UNIQUE,
 checksum_sha256 text NOT NULL UNIQUE CHECK (checksum_sha256 ~ '^[0-9a-f]{64}$'),
 byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 2097152),
 uploaded_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.shared_product_images TO authenticated;
GRANT ALL ON public.shared_product_images TO service_role;
ALTER TABLE public.shared_product_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY shared_images_read ON public.shared_product_images FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE INDEX shared_product_images_category_name ON public.shared_product_images(category,name,id);
CREATE INDEX shared_product_images_uploaded_by ON public.shared_product_images(uploaded_by);
COMMENT ON TABLE public.shared_product_images IS 'Platform-wide shared library, deliberately not company-owned. Files are not duplicated per company.';
ALTER TABLE public.products ADD COLUMN library_image_id uuid REFERENCES public.shared_product_images(id), ADD COLUMN prefer_library_image boolean NOT NULL DEFAULT false;
CREATE INDEX products_library_image_id ON public.products(library_image_id) WHERE library_image_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.manage_shared_product_image(_id uuid, _name text, _category text, _keywords text[], _path text DEFAULT NULL, _checksum text DEFAULT NULL, _bytes integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result uuid;
BEGIN
 IF NOT public._is_active_platform_super() THEN RAISE EXCEPTION 'Operazione riservata al super amministratore'; END IF;
 IF _id IS NULL THEN
  INSERT INTO public.shared_product_images(name,category,keywords,image_path,checksum_sha256,byte_size,uploaded_by)
  VALUES(btrim(_name),btrim(_category),_keywords,_path,_checksum,_bytes,auth.uid()) RETURNING id INTO result;
 ELSE
  UPDATE public.shared_product_images SET name=btrim(_name),category=btrim(_category),keywords=_keywords,updated_at=now() WHERE id=_id RETURNING id INTO result;
  IF result IS NULL THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 END IF;
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,detail) VALUES(auth.uid(),'impostazioni','galleria_immagini_salvata',jsonb_build_object('image_id',result,'name',_name));
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.manage_shared_product_image(uuid,text,text,text[],text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_shared_product_image(uuid,text,text,text[],text,text,integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.guard_product_library_image() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF (NEW.library_image_id IS DISTINCT FROM OLD.library_image_id OR NEW.prefer_library_image IS DISTINCT FROM OLD.prefer_library_image) AND current_setting('app.library_image_rpc',true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION 'Usa il comando galleria immagini'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_product_library_image BEFORE UPDATE OF library_image_id,prefer_library_image ON public.products FOR EACH ROW EXECUTE FUNCTION public.guard_product_library_image();
CREATE OR REPLACE FUNCTION public.select_product_library_image(_product_id uuid,_image_id uuid,_prefer boolean DEFAULT true) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE company uuid;
BEGIN
 SELECT company_id INTO company FROM public.products WHERE id=_product_id FOR UPDATE;
 IF company IS NULL OR NOT public.is_company_admin(company) THEN RAISE EXCEPTION 'Operazione riservata agli amministratori dell’azienda'; END IF;
 IF _image_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.shared_product_images WHERE id=_image_id) THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 PERFORM set_config('app.library_image_rpc','on',true);
 UPDATE public.products SET library_image_id=_image_id,prefer_library_image=(_prefer AND _image_id IS NOT NULL) WHERE id=_product_id;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail) VALUES(company,auth.uid(),'product_image.library_selected','product',_product_id,jsonb_build_object('image_id',_image_id,'prefer',_prefer));
END $$;
REVOKE ALL ON FUNCTION public.select_product_library_image(uuid,uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.select_product_library_image(uuid,uuid,boolean) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.product_own_photo_preferred() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM set_config('app.library_image_rpc','on',true);
 UPDATE public.products SET prefer_library_image=false WHERE id=NEW.product_id;
 RETURN NEW;
END $$;
CREATE TRIGGER product_own_photo_preferred AFTER INSERT OR UPDATE ON public.product_images FOR EACH ROW EXECUTE FUNCTION public.product_own_photo_preferred();
CREATE POLICY shared_images_storage_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='shared-product-images' AND (select auth.uid()) IS NOT NULL);
