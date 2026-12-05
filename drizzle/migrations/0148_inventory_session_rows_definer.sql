-- La lettura delle card usa _inventory_card_stock, riservata al server: con le autorizzazioni del chiamante (0103) veniva rifiutata.
-- Torna SECURITY DEFINER: l'appartenenza all'azienda della sessione resta verificata dentro la funzione con is_company_member.
ALTER FUNCTION public.inventory_session_rows(uuid, uuid, text, text, text, boolean, integer) SECURITY DEFINER;
ALTER FUNCTION public.inventory_session_rows(uuid, uuid, text, text, text, boolean, integer) SET search_path = public;
REVOKE ALL ON FUNCTION public.inventory_session_rows(uuid, uuid, text, text, text, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inventory_session_rows(uuid, uuid, text, text, text, boolean, integer) TO authenticated, service_role;