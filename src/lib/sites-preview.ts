/**
 * Regole pure dell'anteprima «Locali e più aziende» (solo dati di esempio).
 * Nessuna lettura o scrittura: servono a mostrare come si comporterà il collegamento reale.
 */
export type DaneaDestination = {
  id: string;
  name: string;
  address: string;
  postcode: string;
  city: string;
  province: string;
  /** Sede operativa: Danea non scrive campi Delivery per questi documenti. */
  headOffice: boolean;
};

export type DeliveryFields = {
  DeliveryName: string;
  DeliveryAddress: string;
  DeliveryPostcode: string;
  DeliveryCity: string;
  DeliveryProvince: string;
};

export type DaneaDeliveryOutcome =
  | { status: "da_abbinare" }
  | { status: "sede" }
  | { status: "destinazione"; fields: DeliveryFields };

/**
 * Cosa scrive lo scarico per un locale: testo copiato dalla destinazione Danea senza ritocchi,
 * nessun campo per la sede operativa, ordine fermo se il locale non è abbinato.
 */
export function daneaDelivery(destinationId: string | null, destinations: readonly DaneaDestination[]): DaneaDeliveryOutcome {
  const destination = destinationId ? destinations.find((d) => d.id === destinationId) : undefined;
  if (!destination) return { status: "da_abbinare" };
  if (destination.headOffice) return { status: "sede" };
  return {
    status: "destinazione",
    fields: {
      DeliveryName: destination.name,
      DeliveryAddress: destination.address,
      DeliveryPostcode: destination.postcode,
      DeliveryCity: destination.city,
      DeliveryProvince: destination.province,
    },
  };
}

/** priceCompanyIds: aziende in cui l'amministratore di quella società ha attivato i prezzi per il collaboratore. */
export type PreviewMember = { id: string; name: string; email: string; admin: boolean; siteIds: string[]; priceCompanyIds: string[] };

/** L'amministratore vede tutti i locali; il collaboratore solo quelli assegnati. */
export function memberSites<T extends { id: string }>(member: PreviewMember, sites: readonly T[]): T[] {
  return member.admin ? [...sites] : sites.filter((site) => member.siteIds.includes(site.id));
}

/** Prezzi: sempre all'amministratore; al collaboratore solo nelle aziende in cui sono stati attivati per lui. */
export function memberSeesPrices(member: PreviewMember, companyId: string): boolean {
  return member.admin || member.priceCompanyIds.includes(companyId);
}

export type CompanyLink = { companyId: string; status: "in_attesa" | "accettato" };

/** «Collega azienda» dà accesso solo dopo la conferma dell'azienda. */
export function linkedCompanyIds(links: readonly CompanyLink[]): string[] {
  return links.filter((link) => link.status === "accettato").map((link) => link.companyId);
}

/**
 * Anteprima «Associa / Scollega aziende» nella pagina Clienti: contiene solo le righe cambiate
 * nella pagina aperta. Il gruppo è l'email del titolare; nulla viene letto o scritto altrove.
 */
export type CustomerLinkState = Record<string, { linked: boolean; ownerEmail: string | null }>;

const ownerKey = (email: string) => email.trim().toLowerCase();

/** Stato mostrato: la scelta fatta nell'anteprima, altrimenti il collegamento già esistente. */
export function customerIsLinked(id: string, realLinked: boolean, state: CustomerLinkState): boolean {
  return state[id]?.linked ?? realLinked;
}

/** In una selezione mista si scollegano solo i clienti collegati. */
export function unlinkableIds(ids: readonly string[], isLinked: (id: string) => boolean): string[] {
  return ids.filter(isLinked);
}

/** «Scollega aziende» è attivo solo con almeno un cliente collegato fra i selezionati. */
export function canUnlink(ids: readonly string[], isLinked: (id: string) => boolean): boolean {
  return ids.some(isLinked);
}

/** Collega i clienti all'email del titolare; chi era in un altro gruppo lo lascia. */
export function associateCustomers(state: CustomerLinkState, ids: readonly string[], email: string): CustomerLinkState {
  const next = { ...state };
  for (const id of ids) next[id] = { linked: true, ownerEmail: ownerKey(email) };
  return next;
}

export function unlinkCustomers(state: CustomerLinkState, ids: readonly string[]): CustomerLinkState {
  const next = { ...state };
  for (const id of ids) next[id] = { linked: false, ownerEmail: null };
  return next;
}

/** Clienti collegati alla stessa email del cliente indicato (lui compreso); vuoto se non ha un titolare. */
export function customerLinkGroup(id: string, state: CustomerLinkState): string[] {
  const own = state[id];
  if (!own?.linked || !own.ownerEmail) return [];
  return Object.keys(state).filter((key) => state[key]!.linked && state[key]!.ownerEmail === own.ownerEmail);
}

/** «Collegato» con una sola azienda, «Collegato · N» con più aziende sulla stessa email. */
export function customerLinkLabel(id: string, realLinked: boolean, state: CustomerLinkState): string {
  if (!customerIsLinked(id, realLinked, state)) return "Non collegato";
  const size = customerLinkGroup(id, state).length;
  return size > 1 ? `Collegato · ${size}` : "Collegato";
}
