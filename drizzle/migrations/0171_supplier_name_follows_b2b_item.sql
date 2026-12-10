ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS supplier_previous_name text,
  ADD COLUMN IF NOT EXISTS supplier_name_changed_at timestamptz;
COMMENT ON COLUMN public.products.supplier_previous_name IS 'Nome che il prodotto aveva prima che il fornitore B2B rinominasse l''articolo collegato; NULL = nessun avviso da confermare. Scritto solo dal trigger products_follow_supplier_name e azzerato da confirm_supplier_name_change.';
COMMENT ON COLUMN public.products.supplier_name_changed_at IS 'Momento dell''ultimo cambio nome arrivato dal fornitore B2B, finché il cliente non lo conferma.';

CREATE INDEX IF NOT EXISTS products_supplier_rename_pending_idx
  ON public.products (company_id) WHERE supplier_previous_name IS NOT NULL;

-- Il prodotto interno copiato da un articolo B2B e ancora collegato a quello stesso articolo segue il nome del fornitore.
CREATE OR REPLACE FUNCTION public._products_follow_supplier_name() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.description IS NULL OR btrim(NEW.description) = '' OR NEW.description IS NOT DISTINCT FROM OLD.description THEN
    RETURN NEW;
  END IF;
  WITH changed AS (
    UPDATE public.products p SET
      supplier_previous_name = NULLIF(COALESCE(p.supplier_previous_name, p.description), NEW.description),
      supplier_name_changed_at = CASE WHEN NULLIF(COALESCE(p.supplier_previous_name, p.description), NEW.description) IS NULL THEN NULL ELSE now() END,
      description = NEW.description
    FROM (SELECT c.id, c.description AS old_name FROM public.products c
          WHERE c.origin = 'interno'
            AND c.created_from_product_id = NEW.id
            AND c.company_id <> NEW.company_id
            AND c.description IS DISTINCT FROM NEW.description
            AND EXISTS (SELECT 1 FROM public.product_supplier_links l
                        WHERE l.product_id = c.id AND l.is_active AND l.b2b_item_id = NEW.id)
          FOR UPDATE) o
    WHERE p.id = o.id
    RETURNING p.id, p.company_id, o.old_name
  )
  INSERT INTO public.audit_events(company_id, actor_user_id, action, entity_type, entity_id, detail)
  SELECT company_id, auth.uid(), 'product.supplier_renamed', 'product', id,
         jsonb_build_object('from', old_name, 'to', NEW.description, 'supplier_product_id', NEW.id)
  FROM changed;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._products_follow_supplier_name() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS products_follow_supplier_name ON public.products;
CREATE TRIGGER products_follow_supplier_name
  AFTER UPDATE OF description ON public.products
  FOR EACH ROW EXECUTE FUNCTION public._products_follow_supplier_name();

-- Il cliente conferma di aver visto il nuovo nome: sparisce solo l'avviso.
CREATE OR REPLACE FUNCTION public.confirm_supplier_name_change(_product_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE company uuid; previous text; current_name text;
BEGIN
  SELECT p.company_id, p.supplier_previous_name, p.description INTO company, previous, current_name
  FROM public.products p WHERE p.id = _product_id FOR UPDATE;
  IF company IS NULL OR NOT public.is_company_member(company) THEN
    RAISE EXCEPTION 'Operazione non consentita';
  END IF;
  IF previous IS NULL THEN
    RETURN;
  END IF;
  UPDATE public.products SET supplier_previous_name = NULL, supplier_name_changed_at = NULL WHERE id = _product_id;
  INSERT INTO public.audit_events(company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (company, auth.uid(), 'product.supplier_rename_confirmed', 'product', _product_id,
          jsonb_build_object('from', previous, 'to', current_name));
END $$;
REVOKE ALL ON FUNCTION public.confirm_supplier_name_change(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_supplier_name_change(uuid) TO authenticated, service_role;

-- Allineamento dei prodotti già disallineati: stesso criterio del trigger, con avviso.
WITH changed AS (
  UPDATE public.products p SET
    supplier_previous_name = o.old_name,
    supplier_name_changed_at = now(),
    description = o.new_name
  FROM (SELECT c.id, c.description AS old_name, s.description AS new_name, s.id AS supplier_product_id
        FROM public.products c
        JOIN public.products s ON s.id = c.created_from_product_id
        WHERE c.origin = 'interno'
          AND c.company_id <> s.company_id
          AND s.description IS NOT NULL AND btrim(s.description) <> ''
          AND c.description IS DISTINCT FROM s.description
          AND EXISTS (SELECT 1 FROM public.product_supplier_links l
                      WHERE l.product_id = c.id AND l.is_active AND l.b2b_item_id = s.id)) o
  WHERE p.id = o.id
  RETURNING p.id, p.company_id, o.old_name, o.new_name, o.supplier_product_id
)
INSERT INTO public.audit_events(company_id, actor_user_id, action, entity_type, entity_id, detail)
SELECT company_id, NULL, 'product.supplier_renamed', 'product', id,
       jsonb_build_object('from', old_name, 'to', new_name, 'supplier_product_id', supplier_product_id, 'backfill', true)
FROM changed;