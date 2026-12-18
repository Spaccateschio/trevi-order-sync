CREATE OR REPLACE FUNCTION public.can_change_product_photo(_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.has_company_role(_company_id, 'amministratore'::public.app_role)
 OR public.has_company_role(_company_id, 'operatore'::public.app_role);
$$;
REVOKE ALL ON FUNCTION public.can_change_product_photo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_change_product_photo(uuid) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.select_product_library_image(_product_id uuid, _image_id uuid, _prefer boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE company uuid; linked uuid;
BEGIN
 SELECT company_id, library_image_id INTO company, linked FROM public.products WHERE id=_product_id FOR UPDATE;
 IF company IS NULL OR NOT public.can_change_product_photo(company) THEN
 RAISE EXCEPTION 'Operazione riservata ad amministratori e operatori dell’azienda'; END IF;
 IF _image_id IS NULL AND NOT public.is_company_admin(company)
 AND NOT EXISTS(SELECT 1 FROM public.product_images WHERE product_id=_product_id) THEN
 RAISE EXCEPTION 'Solo l’amministratore può lasciare il prodotto senza foto'; END IF;
 IF _image_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.shared_product_images WHERE id=_image_id) THEN
 RAISE EXCEPTION 'Immagine non trovata'; END IF;
 IF _image_id IS NOT NULL AND linked IS DISTINCT FROM _image_id AND EXISTS(SELECT 1 FROM public.shared_product_images WHERE id=_image_id AND archived_at IS NOT NULL) THEN RAISE EXCEPTION 'Questa immagine non è più in galleria: scegline un’altra'; END IF;
 PERFORM set_config('app.library_image_rpc','on',true);
 UPDATE public.products SET library_image_id=_image_id,prefer_library_image=(_prefer AND _image_id IS NOT NULL) WHERE id=_product_id;
 INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
 VALUES(company,auth.uid(),'product_image.library_selected','product',_product_id,jsonb_build_object('image_id',_image_id,'prefer',_prefer));
END $$;