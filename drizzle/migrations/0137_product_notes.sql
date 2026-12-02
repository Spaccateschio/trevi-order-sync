-- Note per prodotto: preferenza del cliente per articolo, nota del fornitore sul catalogo, copia della nota sulla riga d'ordine.
CREATE TABLE public.company_product_notes (
  company_id uuid NOT NULL REFERENCES public.companies(id),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  note text NOT NULL CHECK (char_length(note) BETWEEN 1 AND 120),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, product_id)
);
CREATE INDEX company_product_notes_product_idx ON public.company_product_notes (product_id);
GRANT SELECT ON public.company_product_notes TO authenticated;
GRANT ALL ON public.company_product_notes TO service_role;
ALTER TABLE public.company_product_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY company_product_notes_select ON public.company_product_notes FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));
COMMENT ON TABLE public.company_product_notes IS 'Nota persistente del cliente per articolo (azienda + prodotto): scritta solo da save_shopping_item_note.';

ALTER TABLE public.products ADD COLUMN customer_note text;
ALTER TABLE public.products ADD CONSTRAINT products_customer_note_len CHECK (customer_note IS NULL OR char_length(customer_note) <= 120);
COMMENT ON COLUMN public.products.customer_note IS 'Nota del fornitore per i clienti: scritta solo da set_product_customer_note, mai da Danea o dagli import.';

CREATE OR REPLACE FUNCTION public._shopping_item_note_default()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
BEGIN
  IF NEW.notes IS NULL THEN
    NEW.notes := (SELECT n.note FROM public.company_product_notes n
                   WHERE n.company_id = NEW.company_id AND n.product_id = NEW.product_id);
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER shopping_list_items_note_default BEFORE INSERT ON public.shopping_list_items
  FOR EACH ROW EXECUTE FUNCTION public._shopping_item_note_default();

CREATE OR REPLACE FUNCTION public.save_shopping_item_note(_company_id uuid, _item_id uuid, _notes text, _remember boolean DEFAULT true)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid(); v_company uuid; v_product uuid; v_old text; v_status text;
  v_note text := NULLIF(btrim(COALESCE(_notes, '')), '');
BEGIN
  IF v_uid IS NULL OR NOT public.is_company_member(_company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  SELECT i.company_id, i.product_id, i.notes, l.status INTO v_company, v_product, v_old, v_status
    FROM public.shopping_list_items i JOIN public.shopping_lists l ON l.id = i.list_id
   WHERE i.id = _item_id FOR UPDATE OF i;
  IF v_company IS NULL OR v_company <> _company_id THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  IF v_status IS NULL OR v_status <> 'aperta' THEN RAISE EXCEPTION 'La Lista non è più aperta: le note non si cambiano'; END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 120 AND v_note IS DISTINCT FROM v_old THEN
    RAISE EXCEPTION 'La nota può avere al massimo 120 caratteri';
  END IF;
  UPDATE public.shopping_list_items SET notes = v_note, updated_at = now() WHERE id = _item_id;
  -- Ordini ancora in bozza (non inviati) nati da questa riga: la nota resta allineata. Ordini inviati: mai toccati.
  UPDATE public.purchase_order_items oi SET notes = v_note
    FROM public.purchase_orders o, public.shopping_list_item_suppliers a
   WHERE o.id = oi.order_id AND o.company_id = _company_id AND o.status = 'bozza'
     AND a.id = oi.source_assignment_id AND a.item_id = _item_id
     AND oi.notes IS DISTINCT FROM v_note;
  IF COALESCE(_remember, false) THEN
    IF v_note IS NULL THEN
      DELETE FROM public.company_product_notes WHERE company_id = _company_id AND product_id = v_product;
    ELSIF char_length(v_note) <= 120 THEN
      INSERT INTO public.company_product_notes (company_id, product_id, note, updated_by, updated_at)
      VALUES (_company_id, v_product, v_note, v_uid, now())
      ON CONFLICT (company_id, product_id) DO UPDATE SET note = EXCLUDED.note, updated_by = EXCLUDED.updated_by, updated_at = now();
    END IF;
  END IF;
END $fn$;
REVOKE ALL ON FUNCTION public.save_shopping_item_note(uuid, uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_shopping_item_note(uuid, uuid, text, boolean) TO authenticated, service_role;

-- La vecchia chiamata resta valida: salva solo la nota della riga, senza toccare la preferenza.
CREATE OR REPLACE FUNCTION public.set_shopping_list_item_notes(_company_id uuid, _item_id uuid, _notes text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
BEGIN
  PERFORM public.save_shopping_item_note(_company_id, _item_id, _notes, false);
END $fn$;

CREATE OR REPLACE FUNCTION public.company_product_notes_list(_company_id uuid)
 RETURNS TABLE(product_id uuid, note text, updated_at timestamptz, updated_by_name text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_member(_company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  RETURN QUERY
  SELECT n.product_id, n.note, n.updated_at,
         NULLIF(btrim(COALESCE(p.first_name, '') || ' ' || COALESCE(p.last_name, '')), '')
    FROM public.company_product_notes n
    LEFT JOIN public.profiles p ON p.user_id = n.updated_by
   WHERE n.company_id = _company_id;
END $fn$;
REVOKE ALL ON FUNCTION public.company_product_notes_list(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_product_notes_list(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_product_customer_note(_company_id uuid, _product_id uuid, _note text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE v_note text := NULLIF(btrim(COALESCE(_note, '')), '');
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_admin(_company_id) THEN RAISE EXCEPTION 'Permessi insufficienti'; END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 120 THEN RAISE EXCEPTION 'La nota può avere al massimo 120 caratteri'; END IF;
  UPDATE public.products SET customer_note = v_note WHERE id = _product_id AND company_id = _company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Prodotto non trovato'; END IF;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (_company_id, auth.uid(), 'product.customer_note', 'product', _product_id, jsonb_build_object('customer_note', v_note));
END $fn$;
REVOKE ALL ON FUNCTION public.set_product_customer_note(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_product_customer_note(uuid, uuid, text) TO authenticated, service_role;

-- Note del fornitore per gli articoli del cliente: stesse condizioni della vetrina (rapporto attivo, prodotto pubblicato e in vetrina).
CREATE OR REPLACE FUNCTION public.supplier_product_notes(_company_id uuid)
 RETURNS TABLE(product_id uuid, supplier_name text, note text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_company_member(_company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  RETURN QUERY
  SELECT l.product_id, COALESCE(sr.legal_name, c.legal_name)::text, sp.customer_note
    FROM public.product_supplier_links l
    JOIN public.products sp ON sp.id = l.b2b_item_id AND sp.company_id = l.supplier_company_id
    JOIN public.companies c ON c.id = sp.company_id
    LEFT JOIN public.supplier_records sr ON sr.id = l.supplier_record_id
   WHERE l.company_id = _company_id AND l.is_active
     AND sp.customer_note IS NOT NULL
     AND sp.publish_status = 'pubblicato' AND sp.b2b_visible
     AND EXISTS (SELECT 1 FROM public.supplier_customer_relations r
                  WHERE r.seller_company_id = sp.company_id AND r.buyer_company_id = _company_id
                    AND r.status = 'attivo' AND r.seller_enabled AND r.buyer_enabled)
     AND (public.buyer_visible_archive(sp.company_id, _company_id) IS NULL
          OR sp.archive_id = public.buyer_visible_archive(sp.company_id, _company_id));
END $fn$;
REVOKE ALL ON FUNCTION public.supplier_product_notes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.supplier_product_notes(uuid) TO authenticated, service_role;

-- Le tre funzioni che creano righe d'ordine dalla Lista: unica differenza, la nota della riga della Lista copiata sulla riga d'ordine.
-- Il testo attuale di ogni funzione viene letto e cambiato solo nei due punti indicati (elenco colonne e valore): tutto il resto resta identico.
DO $m$
DECLARE r record; d text;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('public.create_purchase_orders_from_list(uuid,uuid,uuid,uuid)',
     E'supplier_product_code, source_assignment_id, price_unit_id, price_unit_code)\n    SELECT',
     E'supplier_product_code, source_assignment_id, price_unit_id, price_unit_code, notes)\n    SELECT',
     E'           v_prices -> a.id::text ->> ''unit_code''\n      FROM',
     E'           v_prices -> a.id::text ->> ''unit_code'',\n           i.notes\n      FROM'),
    ('public.close_shopping_list(uuid,uuid,jsonb,text,jsonb,jsonb)',
     E'      product_name, product_code)\n    SELECT',
     E'      product_name, product_code, notes)\n    SELECT',
     E'           bp.description, bp.code\n      FROM',
     E'           bp.description, bp.code, i.notes\n      FROM'),
    ('public.generate_supplier_order(uuid,uuid,uuid,jsonb,uuid[])',
     E'price_unit_id, price_unit_code, product_name, product_code)\n  SELECT',
     E'price_unit_id, price_unit_code, product_name, product_code, notes)\n  SELECT',
     E'x.unit_id, x.unit_code, bp.description, bp.code\n    FROM _gso_cand c',
     E'x.unit_id, x.unit_code, bp.description, bp.code, i.notes\n    FROM _gso_cand c')
  ) v(fn, a1, b1, a2, b2)
  LOOP
    d := pg_get_functiondef(r.fn::regprocedure);
    IF (length(d) - length(replace(d, r.a1, ''))) / length(r.a1) <> 1
       OR (length(d) - length(replace(d, r.a2, ''))) / length(r.a2) <> 1 THEN
      RAISE EXCEPTION 'Testo inatteso in %: nessuna modifica applicata', r.fn;
    END IF;
    EXECUTE replace(replace(d, r.a1, r.b1), r.a2, r.b2);
  END LOOP;
END $m$;