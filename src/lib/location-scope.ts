/**
 * Destinazione → luoghi di conservazione → prodotti: regole di sola presentazione.
 * La destinazione è l'indirizzo dell'azienda (addresses.id) scritto in inventory_locations.destination_address_id;
 * i luoghi di un prodotto sono le sue zone abituali (product_habitual_locations), che restano un'informazione.
 * Niente qui scrive dati o protegge dati: l'autorizzazione resta nel database.
 */
export type ScopeLocation = { id: string; name: string; destination_address_id?: string | null };
export type ScopeHabitual = { product_id: string; location_id: string };
export type DestinationOption = { id: string; name: string; locationIds: string[] };

/** Destinazioni che hanno almeno un luogo, in ordine alfabetico. Senza luoghi collegati l'elenco è vuoto e nulla cambia a schermo. */
export function destinationOptions(locations: readonly ScopeLocation[], names: ReadonlyMap<string, string>): DestinationOption[] {
  const byDestination = new Map<string, string[]>();
  for (const location of locations) {
    if (!location.destination_address_id) continue;
    byDestination.set(location.destination_address_id, [...(byDestination.get(location.destination_address_id) ?? []), location.id]);
  }
  return [...byDestination.entries()]
    .map(([id, locationIds]) => ({ id, name: names.get(id) ?? "Destinazione", locationIds }))
    .sort((left, right) => left.name.localeCompare(right.name, "it"));
}

/**
 * Luoghi visibili: quelli assegnati (null = tutti) ristretti alla destinazione scelta (null = tutte).
 * Ritorna null quando non c'è alcun limite: chi chiama non filtra e tutto resta come sempre.
 */
export function scopedLocationIds(
  locations: readonly ScopeLocation[],
  assigned: readonly string[] | null | undefined,
  destinationId: string | null,
): Set<string> | null {
  if (!assigned && !destinationId) return null;
  return new Set(
    locations
      .filter((location) => (!assigned || assigned.includes(location.id)) && (!destinationId || location.destination_address_id === destinationId))
      .map((location) => location.id),
  );
}

/** Prodotti che stanno di solito in almeno uno dei luoghi indicati. */
export function productIdsInLocations(habitual: readonly ScopeHabitual[], locationIds: ReadonlySet<string>): Set<string> {
  return new Set(habitual.filter((row) => locationIds.has(row.location_id)).map((row) => row.product_id));
}

/**
 * Righe visibili per luoghi e prodotti: null = nessun limite. L'ordine resta quello ricevuto.
 * Una riga senza luogo (zona del conteggio non ancora scelta) non viene nascosta dal filtro dei luoghi.
 */
export function rowsInScope<T extends { product_id: string; location_id: string }>(
  rows: readonly T[],
  locationIds: ReadonlySet<string> | null,
  productIds: ReadonlySet<string> | null | undefined,
): T[] {
  if (!locationIds && !productIds) return rows as T[];
  return rows.filter((row) => (!locationIds || !row.location_id || locationIds.has(row.location_id)) && (!productIds || productIds.has(row.product_id)));
}

/** Totale di una destinazione: somma dei suoi luoghi, solo se le U.M. coincidono; un luogo non contato non vale zero. */
export function destinationTotal(
  counts: readonly { location_id: string; quantity: number | null; unit: string | null }[],
  locationIds: ReadonlySet<string>,
): { total: number | null; unit: string | null; counted: number; places: number; reason: "ok" | "nessun_conteggio" | "um_diverse" } {
  const inside = counts.filter((row) => locationIds.has(row.location_id));
  const counted = inside.filter((row) => row.quantity !== null);
  if (!counted.length) return { total: null, unit: null, counted: 0, places: inside.length, reason: "nessun_conteggio" };
  const units = new Set(counted.map((row) => (row.unit ?? "").trim().toLowerCase()));
  if (units.size > 1) return { total: null, unit: null, counted: counted.length, places: inside.length, reason: "um_diverse" };
  const total = Math.round(counted.reduce((sum, row) => sum + (row.quantity ?? 0), 0) * 1000) / 1000;
  return { total, unit: counted[0]?.unit ?? null, counted: counted.length, places: inside.length, reason: "ok" };
}

/** Riga per il fornitore, per documento: il luogo di consegna dell'ordine. Resta nell'Hub, non va nei campi Danea. */
export function deliverToLabel(placeName: string | null | undefined, destinationName?: string | null): string | null {
  const place = placeName?.trim();
  if (!place) return null;
  const destination = destinationName?.trim();
  return destination ? `Porta in: ${place} · ${destination}` : `Porta in: ${place}`;
}
