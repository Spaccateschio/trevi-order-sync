import type { SupplierColorCode } from "./supplier-color";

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
  country: string;
  /** Sede operativa: Danea non scrive campi Delivery per questi documenti. */
  headOffice: boolean;
};

export type DeliveryFields = {
  DeliveryName: string;
  DeliveryAddress: string;
  DeliveryPostcode: string;
  DeliveryCity: string;
  DeliveryProvince: string;
  DeliveryCountry: string;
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
      DeliveryCountry: destination.country,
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
export type CustomerLinkState = Record<
  string,
  {
    linked: boolean;
    ownerEmail: string | null;
    /** Email con cui l'azienda era collegata prima di entrare nel gruppo, se diversa dal titolare. */
    originEmail?: string | null;
  }
>;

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
export function associateCustomers(
  state: CustomerLinkState,
  ids: readonly string[],
  email: string,
  /** Email con cui ciascun cliente è collegato oggi, quando non è già nello stato dell'anteprima. */
  currentEmails: Record<string, string | null | undefined> = {},
): CustomerLinkState {
  const next = { ...state };
  const owner = ownerKey(email);
  for (const id of ids) {
    const before = state[id];
    const known = before?.originEmail ?? (before?.linked ? before.ownerEmail : null) ?? currentEmails[id] ?? null;
    const origin = known ? ownerKey(known) : null;
    next[id] = { linked: true, ownerEmail: owner, originEmail: origin && origin !== owner ? origin : null };
  }
  return next;
}

export type LinkCandidateInput = { id: string; name: string; linked: boolean; email: string | null };
export type OwnerEmailCandidate = { email: string; companyName: string };

/**
 * Email fra cui scegliere il titolare quando alcuni selezionati sono già collegati: distinte, nell'ordine
 * di selezione, con l'azienda di provenienza. Nessuna scelta se nessuno è collegato o se tutti i
 * selezionati stanno già sotto la stessa email (gruppo esistente).
 */
export function ownerEmailChoice(selected: readonly LinkCandidateInput[]): { candidates: OwnerEmailCandidate[]; needsChoice: boolean } {
  const byEmail = new Map<string, string[]>();
  for (const item of selected) {
    if (!item.linked || !item.email?.trim()) continue;
    const email = ownerKey(item.email);
    byEmail.set(email, [...(byEmail.get(email) ?? []), item.name]);
  }
  const candidates = [...byEmail].map(([email, names]) => ({ email, companyName: names.join(", ") }));
  const sameGroup =
    candidates.length === 1 && selected.every((item) => item.linked && item.email && ownerKey(item.email) === candidates[0]!.email);
  return { candidates, needsChoice: candidates.length > 0 && !sameGroup };
}

/**
 * Stato iniziale dell'anteprima: tre clienti di esempio già collegati, ognuno con la propria email e non
 * associati fra loro. Gli id esistono solo fra i dati di esempio: su altri clienti non ha alcun effetto.
 */
export const EXAMPLE_LINKED_CUSTOMERS: CustomerLinkState = {
  "08000000-0000-4000-8000-000000000021": { linked: true, ownerEmail: "a@alder.it" },
  "08000000-0000-4000-8000-000000000022": { linked: true, ownerEmail: "r1@riposati.it" },
  "08000000-0000-4000-8000-000000000023": { linked: true, ownerEmail: "r2@riposati.it" },
};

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

/** «Associa aziende» ha senso solo fra almeno due clienti. */
export function canAssociate(selectedCount: number): boolean {
  return selectedCount >= 2;
}

/** Otto tinte pastello dei gruppi, prese dai token già usati per i fornitori (chiaro e scuro). */
export const LINK_GROUP_COLORS = ["p01", "p06", "p03", "p08", "p05", "p07", "p10", "p12"] as const satisfies readonly SupplierColorCode[];
export type LinkGroupColor = (typeof LINK_GROUP_COLORS)[number];
/** Colore per email del titolare: solo i gruppi con almeno due clienti ne hanno uno. */
export type LinkGroupColors = Record<string, LinkGroupColor>;

/**
 * Riallinea i colori dopo un cambio dei gruppi: chi ha già un colore lo tiene, un gruppo nuovo prende
 * la prima tinta libera, un gruppo vuoto o rimasto con un solo cliente lo perde.
 */
export function syncGroupColors(
  colors: LinkGroupColors,
  state: CustomerLinkState,
  /** Colore scelto in «Associa aziende»: vale solo per un gruppo che nasce ora, mai per uno esistente. */
  chosen?: { email: string; color: LinkGroupColor },
): LinkGroupColors {
  const sizes = new Map<string, number>();
  for (const entry of Object.values(state)) {
    if (entry.linked && entry.ownerEmail) sizes.set(entry.ownerEmail, (sizes.get(entry.ownerEmail) ?? 0) + 1);
  }
  const groups = [...sizes].filter(([, size]) => size > 1).map(([email]) => email);
  const next: LinkGroupColors = {};
  for (const email of groups) if (colors[email]) next[email] = colors[email];
  const chosenEmail = chosen ? ownerKey(chosen.email) : null;
  if (chosen && chosenEmail && groups.includes(chosenEmail) && !next[chosenEmail]) next[chosenEmail] = chosen.color;
  for (const email of groups) {
    if (next[email]) continue;
    const used = new Set(Object.values(next));
    next[email] = LINK_GROUP_COLORS.find((color) => !used.has(color)) ?? LINK_GROUP_COLORS[Object.keys(next).length % LINK_GROUP_COLORS.length]!;
  }
  return next;
}

/** Prima tinta libera: quella proposta in «Associa aziende» e assegnata in automatico a un gruppo nuovo. */
export function nextFreeGroupColor(colors: LinkGroupColors): LinkGroupColor {
  const used = new Set(Object.values(colors));
  return LINK_GROUP_COLORS.find((color) => !used.has(color)) ?? LINK_GROUP_COLORS[Object.keys(colors).length % LINK_GROUP_COLORS.length]!;
}

/** Colore del gruppo già esistente per quell'email, se c'è: in associazione resta invariato. */
export function existingGroupColor(colors: LinkGroupColors, email: string): LinkGroupColor | undefined {
  return colors[ownerKey(email)];
}

/** La scelta dell'utente cambia solo il gruppo indicato; un gruppo senza colore non ne riceve uno. */
export function chooseGroupColor(colors: LinkGroupColors, ownerEmail: string, color: LinkGroupColor): LinkGroupColors {
  return colors[ownerEmail] ? { ...colors, [ownerEmail]: color } : colors;
}

/**
 * Anteprima «un cliente con più destinazioni merce»: un'azienda sola (una P.IVA) con più luoghi di consegna.
 * Le destinazioni non sono aziende associate: non entrano in gruppi, colori o richieste di associazione.
 * Tutti i dati sono inventati.
 */
export type PreviewDestination = DaneaDestination & {
  /** Soprannome scelto dal fornitore, visibile solo a lui. */
  nickname: string;
  /** Destinazione principale del cliente. */
  main: boolean;
  /** Abbinata a una destinazione dell'anagrafica Danea: senza abbinamento l'ordine non si scarica. */
  matched: boolean;
};

export const EXAMPLE_DESTINATION_CUSTOMER_ID = "08000000-0000-4000-8000-000000000024";
export const EXAMPLE_DESTINATION_CUSTOMER = { name: "ALBERGO TREVI S.R.L.", vat: "00000000004", code: "EX004" } as const;

const ROME = { postcode: "00100", city: "Roma", province: "RM", country: "Italia" } as const;
export const EXAMPLE_DESTINATIONS: readonly PreviewDestination[] = [
  { id: "sede", name: "(Sede operativa)", nickname: "Sede operativa", address: "Via dell'Esempio 10", ...ROME, headOffice: true, main: false, matched: true },
  { id: "albergo", name: "Albergo Trevi", nickname: "Albergo Trevi", address: "Via dell'Esempio 12", ...ROME, headOffice: false, main: true, matched: true },
  { id: "manthia", name: "AL MANTHIA", nickname: "Al Manthia", address: "Via dei Campioni 35/B", ...ROME, headOffice: false, main: false, matched: true },
  { id: "sala", name: "Sala nuova", nickname: "Sala nuova", address: "Vicolo di Prova 3", ...ROME, headOffice: false, main: false, matched: true },
];

/**
 * Luogo di consegna del documento (uno per ordine, facoltativo): dice al fornitore dove portare la merce dentro la destinazione.
 * Resta nell'Hub: non entra nei campi Delivery* del documento Danea. La sede non ne ha uno.
 */
export const EXAMPLE_DOCUMENT_PLACE: Readonly<Record<string, string>> = { albergo: "Cucina albergo", manthia: "Ristorante", sala: "Dispensa sala" };

/** Destinazione nuova, creata dal cliente e non ancora abbinata dal fornitore. */
export const EXAMPLE_NEW_DESTINATION: PreviewDestination = {
  id: "terrazza", name: "Terrazza", nickname: "Terrazza", address: "Salita del Modello 7", ...ROME, headOffice: false, main: false, matched: false,
};

/** Destinazioni d'esempio del cliente indicato: vuoto per qualsiasi altro cliente. */
export function exampleDestinationsFor(customerId: string): readonly PreviewDestination[] {
  return customerId === EXAMPLE_DESTINATION_CUSTOMER_ID ? EXAMPLE_DESTINATIONS : [];
}

/** Quante destinazioni ha il cliente: la sede operativa conta come le altre (sede + 3 = 4). */
export function destinationCount(destinations: readonly PreviewDestination[]): number {
  return destinations.length;
}

export function destinationCountLabel(count: number): string {
  return count === 1 ? "1 destinazione" : `${count} destinazioni`;
}

export type DestinationOrderLine = { product: string; quantity: number; unit: string; destinationId: string };
export type DaneaDocument = {
  destinationId: string;
  nickname: string;
  /** null per la sede operativa: Danea non scrive campi di consegna. */
  fields: DeliveryFields | null;
  lines: DestinationOrderLine[];
};
export type DaneaDocumentsOutcome = {
  /** true se almeno una riga va a una destinazione non abbinata: l'ordine resta fuori dallo scarico. */
  blocked: boolean;
  /** Nomi delle destinazioni da abbinare, per l'avviso. */
  unmatched: string[];
  documents: DaneaDocument[];
};

/**
 * Un documento Danea per destinazione, mai uniti. Ogni riga va a una sola destinazione.
 * Se una destinazione usata dall'ordine non è abbinata, nessun documento è scaricabile.
 */
export function daneaDocuments(lines: readonly DestinationOrderLine[], destinations: readonly PreviewDestination[]): DaneaDocumentsOutcome {
  const usedIds = [...new Set(lines.map((line) => line.destinationId))];
  const unmatched = usedIds
    .filter((id) => !destinations.some((d) => d.id === id && d.matched))
    .map((id) => destinations.find((d) => d.id === id)?.nickname ?? id);
  if (unmatched.length > 0) return { blocked: true, unmatched, documents: [] };
  const documents = destinations
    .filter((destination) => usedIds.includes(destination.id))
    .map((destination) => {
      const outcome = daneaDelivery(destination.id, destinations);
      return {
        destinationId: destination.id,
        nickname: destination.nickname,
        fields: outcome.status === "destinazione" ? outcome.fields : null,
        lines: lines.filter((line) => line.destinationId === destination.id),
      };
    });
  return { blocked: false, unmatched: [], documents };
}
