-- Elenco dell'Inventario leggibile da chi appartiene all'azienda e rifiutato agli estranei.
-- Sola lettura su 3 EMME ROMA SRL con lo strumento del database; il DO termina SEMPRE con un errore: nulla resta salvato.
-- Usa l'ultimo inventario di 3 EMME (anche chiuso) e il suo autore: mai sessioni di altre aziende.
-- Regola: inventory_session_rows usa _inventory_card_stock (riservata al server), quindi deve restare SECURITY DEFINER
-- con il controllo is_company_member al suo interno. Esito atteso in inventory_rows_readable.expected.
DO $$
DECLARE
  s uuid; u uuid; attese int; lette int; estraneo text;
  u_x uuid := '0f00ea59-a549-4bcd-8dde-9bfc1a9a2781'; -- utente di un'altra azienda
BEGIN
  SELECT i.id, i.created_by INTO s, u FROM public.inventory_sessions i
   WHERE i.company_id = '052667cd-c742-43b4-87f9-02ef0527a1d5' ORDER BY i.created_at DESC LIMIT 1;
  IF s IS NULL THEN RAISE EXCEPTION 'ESITO nessun inventario su 3 EMME'; END IF;
  SELECT count(*) INTO attese FROM public.inventory_session_products sp WHERE sp.session_id = s;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO lette FROM public.inventory_session_rows(s);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', u_x, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM count(*) FROM public.inventory_session_rows(s);
    estraneo := 'AMMESSO';
  EXCEPTION WHEN OTHERS THEN estraneo := SQLERRM; END;

  RAISE EXCEPTION 'ESITO attese=% lette=% tutte_le_card_lette=% estraneo=%', attese, lette, (lette = attese AND lette > 0), estraneo;
END $$;
