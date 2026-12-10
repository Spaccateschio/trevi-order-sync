-- Prova del nome che segue il fornitore: tutto dentro una transazione annullata (ROLLBACK), nessun dato resta modificato.
-- Uso: eseguire il blocco DO con un ruolo che può scrivere; il risultato atteso è l'errore «PROVA_ANNULLATA_OK: 5 casi superati».
BEGIN;
DO $$
DECLARE seller uuid; copy uuid; other uuid; old_seller text; n int; prev text; nm text; other_before text;
BEGIN
  SELECT c.id, s.id, s.description INTO copy, seller, old_seller
  FROM public.products c JOIN public.products s ON s.id = c.created_from_product_id
  WHERE c.origin = 'interno' AND c.supplier_previous_name IS NULL AND c.description = s.description
    AND EXISTS (SELECT 1 FROM public.product_supplier_links l WHERE l.product_id = c.id AND l.is_active AND l.b2b_item_id = s.id)
  LIMIT 1;
  IF copy IS NULL THEN RAISE EXCEPTION 'nessuna copia allineata per la prova'; END IF;
  -- un prodotto interno NON copiato da quell'articolo non deve cambiare
  SELECT p.id, p.description INTO other, other_before FROM public.products p
  WHERE p.origin = 'interno' AND p.created_from_product_id IS DISTINCT FROM seller LIMIT 1;

  -- 1) il fornitore rinomina: la copia prende il nome nuovo e ricorda il precedente
  UPDATE public.products SET description = 'PROVA NOME NUOVO' WHERE id = seller;
  SELECT description, supplier_previous_name INTO nm, prev FROM public.products WHERE id = copy;
  IF nm <> 'PROVA NOME NUOVO' OR prev IS DISTINCT FROM old_seller THEN RAISE EXCEPTION 'caso 1 fallito: % / %', nm, prev; END IF;
  IF (SELECT description FROM public.products WHERE id = other) IS DISTINCT FROM other_before THEN RAISE EXCEPTION 'prodotto estraneo modificato'; END IF;
  SELECT count(*) INTO n FROM public.audit_events WHERE entity_id = copy AND action = 'product.supplier_renamed' AND detail->>'to' = 'PROVA NOME NUOVO';
  IF n <> 1 THEN RAISE EXCEPTION 'registro mancante'; END IF;

  -- 2) secondo cambio prima della conferma: resta il primo nome precedente
  UPDATE public.products SET description = 'PROVA NOME TERZO' WHERE id = seller;
  SELECT description, supplier_previous_name INTO nm, prev FROM public.products WHERE id = copy;
  IF nm <> 'PROVA NOME TERZO' OR prev IS DISTINCT FROM old_seller THEN RAISE EXCEPTION 'caso 2 fallito: % / %', nm, prev; END IF;

  -- 3) il fornitore torna al nome di prima: nessun avviso
  UPDATE public.products SET description = old_seller WHERE id = seller;
  SELECT description, supplier_previous_name INTO nm, prev FROM public.products WHERE id = copy;
  IF nm <> old_seller OR prev IS NOT NULL THEN RAISE EXCEPTION 'caso 3 fallito: % / %', nm, prev; END IF;

  -- 4) collegamento spento: la copia non segue più
  UPDATE public.product_supplier_links SET is_active = false WHERE product_id = copy AND b2b_item_id = seller;
  UPDATE public.products SET description = 'PROVA NOME QUARTO' WHERE id = seller;
  IF (SELECT description FROM public.products WHERE id = copy) <> old_seller THEN RAISE EXCEPTION 'caso 4 fallito'; END IF;

  -- 5) senza appartenenza l'avviso non si toglie
  BEGIN
    PERFORM public.confirm_supplier_name_change(copy);
    RAISE EXCEPTION 'caso 5 fallito: conferma accettata senza appartenenza';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Operazione non consentita' THEN RAISE; END IF;
  END;
  -- L'errore finale è voluto: annulla ogni modifica della prova anche fuori da una transazione esplicita.
  RAISE EXCEPTION 'PROVA_ANNULLATA_OK: 5 casi superati';
END $$;
ROLLBACK;
