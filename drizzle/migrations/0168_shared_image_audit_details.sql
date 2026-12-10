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
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,details) VALUES(auth.uid(),'impostazioni','galleria_immagini_salvata',jsonb_build_object('image_id',result,'name',_name));
 RETURN result;
END $$;