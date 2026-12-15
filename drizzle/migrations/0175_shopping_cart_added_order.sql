ALTER TABLE public.shopping_list_items ADD COLUMN IF NOT EXISTS quantity_set_at timestamptz;
COMMENT ON COLUMN public.shopping_list_items.quantity_set_at IS 'Momento in cui la riga ha ricevuto la prima quantità positiva (ordine di aggiunta nel carrello). Sola presentazione.';

CREATE OR REPLACE FUNCTION public.shopping_list_items_quantity_set_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.decided_quantity IS NULL OR NEW.decided_quantity <= 0 THEN
    NEW.quantity_set_at := NULL;
  ELSIF TG_OP = 'INSERT' THEN
    NEW.quantity_set_at := COALESCE(NEW.quantity_set_at, now());
  ELSIF OLD.decided_quantity IS NULL OR OLD.decided_quantity <= 0 THEN
    NEW.quantity_set_at := now();
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.shopping_list_items_quantity_set_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS shopping_list_items_quantity_set_at ON public.shopping_list_items;
CREATE TRIGGER shopping_list_items_quantity_set_at
  BEFORE INSERT OR UPDATE OF decided_quantity ON public.shopping_list_items
  FOR EACH ROW EXECUTE FUNCTION public.shopping_list_items_quantity_set_at();

CREATE OR REPLACE FUNCTION public.set_shopping_cart_added_order(_items jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _changed integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Accesso richiesto';
  END IF;
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RETURN 0;
  END IF;
  IF jsonb_array_length(_items) > 2000 THEN
    RAISE EXCEPTION 'Troppe righe';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(_items) AS x(item_id uuid, added_at timestamptz)
    JOIN public.shopping_list_items i ON i.id = x.item_id
    WHERE NOT public.is_company_member(i.company_id)
  ) THEN
    RAISE EXCEPTION 'Riga non appartenente alla tua azienda';
  END IF;

  UPDATE public.shopping_list_items i
  SET quantity_set_at = LEAST(x.added_at, now())
  FROM jsonb_to_recordset(_items) AS x(item_id uuid, added_at timestamptz), public.shopping_lists l
  WHERE i.id = x.item_id
    AND l.id = i.list_id
    AND l.status = 'aperta'
    AND x.added_at IS NOT NULL
    AND i.decided_quantity > 0
    AND i.quantity_set_at IS DISTINCT FROM LEAST(x.added_at, now());
  GET DIAGNOSTICS _changed = ROW_COUNT;
  RETURN _changed;
END;
$$;
REVOKE ALL ON FUNCTION public.set_shopping_cart_added_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_shopping_cart_added_order(jsonb) TO authenticated, service_role;