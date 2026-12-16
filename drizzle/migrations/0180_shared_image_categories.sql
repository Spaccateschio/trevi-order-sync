CREATE TABLE public.shared_image_categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
 parent_id uuid REFERENCES public.shared_image_categories(id),
 created_by uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX shared_image_categories_top_name ON public.shared_image_categories (lower(name)) WHERE parent_id IS NULL;
CREATE UNIQUE INDEX shared_image_categories_child_name ON public.shared_image_categories (parent_id, lower(name)) WHERE parent_id IS NOT NULL;
GRANT SELECT ON public.shared_image_categories TO authenticated;
GRANT ALL ON public.shared_image_categories TO service_role;
ALTER TABLE public.shared_image_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY shared_image_categories_read ON public.shared_image_categories FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.company_members AS member WHERE member.user_id = (SELECT auth.uid()) AND member.status = 'attivo')
 OR EXISTS (SELECT 1 FROM public.platform_team_members AS member WHERE member.user_id = (SELECT auth.uid()) AND member.status = 'attivo')
);
COMMENT ON TABLE public.shared_image_categories IS 'Platform-wide managed list for the shared image library, deliberately not company-owned: depth 0 = sector, 1 = category, 2 = subcategory. Writes only via manage_shared_image_category.';

ALTER TABLE public.shared_product_images
 ADD COLUMN sector text CHECK (sector IS NULL OR length(btrim(sector)) BETWEEN 1 AND 60),
 ADD COLUMN subcategory text CHECK (subcategory IS NULL OR length(btrim(subcategory)) BETWEEN 1 AND 60);

DO $$
DECLARE sector_id uuid; fv_id uuid;
BEGIN
 INSERT INTO public.shared_image_categories(name) VALUES ('Alimentari') RETURNING id INTO sector_id;
 INSERT INTO public.shared_image_categories(name,parent_id) VALUES ('Frutta e verdura',sector_id) RETURNING id INTO fv_id;
 INSERT INTO public.shared_image_categories(name,parent_id) VALUES ('Carne',sector_id),('Pesce',sector_id),('Latticini',sector_id),('Dispensa',sector_id),('Bevande',sector_id),('Altro',sector_id);
 INSERT INTO public.shared_image_categories(name,parent_id) VALUES ('Frutta',fv_id),('Verdura',fv_id),('Insalata',fv_id),('Erbe aromatiche',fv_id),('Frutta secca',fv_id);
 UPDATE public.shared_product_images SET subcategory = category, category = 'Frutta e verdura' WHERE category IN ('Frutta','Verdura','Insalata','Erbe aromatiche','Frutta secca');
 UPDATE public.shared_product_images SET sector = 'Alimentari';
 INSERT INTO public.shared_image_categories(name,parent_id)
 SELECT DISTINCT i.category, sector_id FROM public.shared_product_images i
 WHERE NOT EXISTS (SELECT 1 FROM public.shared_image_categories c WHERE c.parent_id = sector_id AND lower(c.name) = lower(i.category));
END $$;

CREATE OR REPLACE FUNCTION public.manage_shared_image_category(_name text, _parent_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result uuid; clean text := btrim(coalesce(_name,'')); depth integer := 0; grand uuid;
BEGIN
 IF NOT public._is_active_platform_super() THEN RAISE EXCEPTION 'Operazione riservata al super amministratore'; END IF;
 IF length(clean) NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'Scrivi un nome di massimo 60 caratteri'; END IF;
 IF _parent_id IS NOT NULL THEN
  SELECT p.parent_id INTO grand FROM public.shared_image_categories p WHERE p.id = _parent_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Voce superiore non trovata'; END IF;
  depth := 1;
  IF grand IS NOT NULL THEN
   depth := 2;
   IF EXISTS (SELECT 1 FROM public.shared_image_categories g WHERE g.id = grand AND g.parent_id IS NOT NULL) THEN RAISE EXCEPTION 'Sono previsti solo settore, categoria e sottocategoria'; END IF;
  END IF;
 END IF;
 IF EXISTS (SELECT 1 FROM public.shared_image_categories c WHERE c.parent_id IS NOT DISTINCT FROM _parent_id AND lower(c.name) = lower(clean)) THEN RAISE EXCEPTION 'Questa voce esiste già'; END IF;
 INSERT INTO public.shared_image_categories(name,parent_id,created_by) VALUES (clean,_parent_id,auth.uid()) RETURNING id INTO result;
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,details) VALUES (auth.uid(),'impostazioni','galleria_categoria_aggiunta',jsonb_build_object('category_id',result,'name',clean,'level',depth));
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.manage_shared_image_category(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_shared_image_category(text,uuid) TO authenticated,service_role;

DROP FUNCTION public.manage_shared_product_image(uuid,text,text,text[],text,text,integer);
CREATE FUNCTION public.manage_shared_product_image(_id uuid, _name text, _category text, _keywords text[], _path text DEFAULT NULL, _checksum text DEFAULT NULL, _bytes integer DEFAULT NULL, _sector text DEFAULT NULL, _subcategory text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result uuid; sector_row record; category_row record; sub_name text := NULL;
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
  UPDATE public.shared_product_images SET name=btrim(_name),sector=sector_row.name,category=category_row.name,subcategory=sub_name,keywords=_keywords,updated_at=now() WHERE id=_id RETURNING id INTO result;
  IF result IS NULL THEN RAISE EXCEPTION 'Immagine non trovata'; END IF;
 END IF;
 INSERT INTO public.platform_audit_log(actor_user_id,section,action,details) VALUES(auth.uid(),'impostazioni','galleria_immagini_salvata',jsonb_build_object('image_id',result,'name',_name));
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.manage_shared_product_image(uuid,text,text,text[],text,text,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_shared_product_image(uuid,text,text,text[],text,text,integer,text,text) TO authenticated,service_role;