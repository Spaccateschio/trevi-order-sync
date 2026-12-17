ALTER TABLE public.inventory_locations
  ADD COLUMN IF NOT EXISTS destination_address_id uuid REFERENCES public.addresses(id);

COMMENT ON COLUMN public.inventory_locations.destination_address_id IS
  'Facoltativa: destinazione (indirizzo dell''azienda) a cui appartiene il luogo di conservazione. NULL = luogo senza destinazione, comportamento invariato.';

CREATE INDEX IF NOT EXISTS inventory_locations_destination_address_id_idx
  ON public.inventory_locations (destination_address_id)
  WHERE destination_address_id IS NOT NULL;