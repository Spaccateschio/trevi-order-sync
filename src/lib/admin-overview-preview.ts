import { EXAMPLE_DESTINATIONS, memberSeesPrices, memberSites, type PreviewMember } from "./sites-preview";
import type { SupplierColorCode } from "./supplier-color";

/**
 * Regole pure dell'anteprima «Amministratore di più aziende e locali» (solo dati inventati).
 * Nessuna lettura o scrittura: mostrano come si restringono totali e accessi per azienda e locale.
 */
export type OverviewCompany = { id: string; name: string; vat: string };
export type OverviewSite = {
  id: string;
  companyId: string;
  name: string;
  /** Indirizzo della destinazione merce. */
  address: string;
  lastList: string;
  lastInventory: string;
};
/** Gli importi vengono solo da fatture e documenti ricevuti, mai dagli ordini. */
export type OverviewDocument = {
  id: string;
  siteId: string;
  daysAgo: number;
  number: string;
  kind: "Fattura" | "DDT";
  supplier: string;
  amount: number;
  paid: boolean;
};
export type OverviewOrder = { id: string; siteId: string; number: string; supplier: string; daysAgo: number; open: boolean };
export type OverviewPurchase = { siteId: string; product: string; unit: string; quantity: number; price: string };

/** Persona dell'anteprima; «companyIds» limita un amministratore alle sole aziende collegate al suo accesso. */
export type OverviewMember = PreviewMember & { companyIds?: string[] };

export type OverviewScope = { kind: "tutti" } | { kind: "azienda"; companyId: string } | { kind: "locale"; siteId: string };

/** Locali compresi nel filtro scelto. */
export function scopeSiteIds(scope: OverviewScope, sites: readonly OverviewSite[]): string[] {
  if (scope.kind === "tutti") return sites.map((site) => site.id);
  if (scope.kind === "azienda") return sites.filter((site) => site.companyId === scope.companyId).map((site) => site.id);
  return sites.filter((site) => site.id === scope.siteId).map((site) => site.id);
}

/** Tutti / azienda / locale: tiene solo le righe dei locali compresi nel filtro. */
export function filterByScope<T extends { siteId: string }>(rows: readonly T[], scope: OverviewScope, sites: readonly OverviewSite[]): T[] {
  const ids = scopeSiteIds(scope, sites);
  return rows.filter((row) => ids.includes(row.siteId));
}

export type OverviewTotals = { spent: number; toPay: number; documents: number; openOrders: number };

export function overviewTotals(
  documents: readonly OverviewDocument[],
  orders: readonly OverviewOrder[],
  scope: OverviewScope,
  sites: readonly OverviewSite[],
): OverviewTotals {
  const docs = filterByScope(documents, scope, sites);
  const sum = (rows: readonly OverviewDocument[]) => Math.round(rows.reduce((total, row) => total + row.amount, 0) * 100) / 100;
  return {
    spent: sum(docs),
    toPay: sum(docs.filter((doc) => !doc.paid)),
    documents: docs.length,
    openOrders: filterByScope(orders, scope, sites).filter((order) => order.open).length,
  };
}

/** Spesa per giorno, dal più lontano a oggi (indice finale = oggi). */
export function dailySpend(documents: readonly OverviewDocument[], days = 7): { daysAgo: number; value: number }[] {
  return Array.from({ length: days }, (_, index) => {
    const daysAgo = days - 1 - index;
    const value = documents.filter((doc) => doc.daysAgo === daysAgo).reduce((total, doc) => total + doc.amount, 0);
    return { daysAgo, value: Math.round(value * 100) / 100 };
  });
}

/** Prodotti più acquistati: somma per prodotto e unità, i primi `limit`. */
export function topPurchases(purchases: readonly OverviewPurchase[], limit = 5): { product: string; unit: string; quantity: number }[] {
  const totals = new Map<string, { product: string; unit: string; quantity: number }>();
  for (const row of purchases) {
    const key = `${row.product}|${row.unit}`;
    const current = totals.get(key);
    if (current) current.quantity += row.quantity;
    else totals.set(key, { product: row.product, unit: row.unit, quantity: row.quantity });
  }
  return [...totals.values()].sort((a, b) => b.quantity - a.quantity || a.product.localeCompare(b.product, "it")).slice(0, limit);
}

/** L'amministratore vede tutti i locali; il collaboratore solo quelli assegnati. */
export function visibleSites(member: OverviewMember, sites: readonly OverviewSite[]): OverviewSite[] {
  const own = memberSites(member, sites);
  // Chi amministra solo alcune aziende vede solo i locali di quelle.
  return member.companyIds ? own.filter((site) => member.companyIds?.includes(site.companyId)) : own;
}

/** La dashboard di gruppo (totali, grafici, documenti di tutte le aziende) è solo dell'amministratore. */
export function showsGroupDashboard(member: OverviewMember): boolean {
  return member.admin;
}

/** Un locale si apre solo se è fra quelli visibili alla persona. */
export function canOpenSite(member: OverviewMember, siteId: string, sites: readonly OverviewSite[]): boolean {
  return visibleSites(member, sites).some((site) => site.id === siteId);
}

/** Prezzi e importi nel locale aperto: decide l'amministratore dell'azienda di quel locale. */
export function pricesVisibleInSite(member: OverviewMember, site: OverviewSite): boolean {
  return memberSeesPrices(member, site.companyId);
}

/** Locali raggruppati per azienda, nell'ordine delle aziende; le aziende senza locali visibili non compaiono. */
export function groupSitesByCompany(
  companies: readonly OverviewCompany[],
  sites: readonly OverviewSite[],
): { company: OverviewCompany; sites: OverviewSite[] }[] {
  return companies
    .map((company) => ({ company, sites: sites.filter((site) => site.companyId === company.id) }))
    .filter((group) => group.sites.length > 0);
}

/** Valore del menu del filtro: «tutti», «azienda:<id>» o «locale:<id>». */
export function scopeToValue(scope: OverviewScope): string {
  if (scope.kind === "tutti") return "tutti";
  return scope.kind === "azienda" ? `azienda:${scope.companyId}` : `locale:${scope.siteId}`;
}

export function scopeFromValue(value: string): OverviewScope {
  if (value.startsWith("azienda:")) return { kind: "azienda", companyId: value.slice("azienda:".length) };
  if (value.startsWith("locale:")) return { kind: "locale", siteId: value.slice("locale:".length) };
  return { kind: "tutti" };
}

// ---- Dati d'esempio: aziende indicate da Andrea con P.IVA finte; locali, persone, documenti e numeri inventati. ----

export const OVERVIEW_COMPANIES: readonly OverviewCompany[] = [
  { id: "alder", name: "ALDER SRL", vat: "00000000001" },
  { id: "riposati-sas", name: "RIPOSATI GIOVANNI SAS", vat: "00000000002" },
  { id: "riposati-srl", name: "RIPOSATI GIOVANNI SRL", vat: "00000000003" },
  { id: "trevi", name: "ALBERGO TREVI S.R.L.", vat: "00000000004" },
];

const TREVI_NUMBERS: Record<string, { lastList: string; lastInventory: string }> = {
  sede: { lastList: "12 giorni fa", lastInventory: "Mai" },
  albergo: { lastList: "Oggi", lastInventory: "Ieri" },
  manthia: { lastList: "Ieri", lastInventory: "3 giorni fa" },
  sala: { lastList: "5 giorni fa", lastInventory: "8 giorni fa" },
};

export const OVERVIEW_SITES: readonly OverviewSite[] = [
  { id: "alder-bar", companyId: "alder", name: "Bar", address: "Via Esempio 1, Roma", lastList: "Ieri", lastInventory: "2 giorni fa" },
  { id: "alder-cucina", companyId: "alder", name: "Cucina", address: "Via Esempio 1 (interno), Roma", lastList: "Oggi", lastInventory: "Oggi" },
  { id: "sas-negozio", companyId: "riposati-sas", name: "Negozio", address: "Via Esempio 2, Roma", lastList: "3 giorni fa", lastInventory: "6 giorni fa" },
  { id: "srl-ristorante", companyId: "riposati-srl", name: "Ristorante", address: "Via Esempio 3, Roma", lastList: "Oggi", lastInventory: "4 giorni fa" },
  ...EXAMPLE_DESTINATIONS.map((destination) => ({
    id: `trevi-${destination.id}`,
    companyId: "trevi",
    name: destination.nickname,
    address: `${destination.address}, ${destination.postcode} ${destination.city} (${destination.province})`,
    lastList: TREVI_NUMBERS[destination.id]?.lastList ?? "—",
    lastInventory: TREVI_NUMBERS[destination.id]?.lastInventory ?? "—",
  })),
];

export const OVERVIEW_OWNER_ID = "owner";
export const OVERVIEW_MEMBERS: readonly OverviewMember[] = [
  { id: OVERVIEW_OWNER_ID, name: "Amministratore", email: "proprietario@esempio.it", admin: true, siteIds: [], priceCompanyIds: [] },
  { id: "giulia", name: "Giulia (collaboratrice)", email: "giulia@esempio.it", admin: false, siteIds: ["alder-bar"], priceCompanyIds: [] },
  { id: "una-azienda", name: "Una sola azienda", email: "albergo@esempio.it", admin: true, siteIds: [], priceCompanyIds: [], companyIds: ["trevi"] },
  { id: "marco", name: "Marco (collaboratore)", email: "marco@esempio.it", admin: false, siteIds: ["alder-cucina", "trevi-manthia"], priceCompanyIds: ["trevi"] },
];

const ORTO = "Ortofrutta Esempio";
const LATTE = "Caseificio Esempio";
const DISPENSA = "Dispensa Esempio";

export const OVERVIEW_DOCUMENTS: readonly OverviewDocument[] = [
  { id: "d01", siteId: "alder-bar", daysAgo: 0, number: "DDT 412", kind: "DDT", supplier: ORTO, amount: 84.5, paid: false },
  { id: "d02", siteId: "alder-bar", daysAgo: 3, number: "FT 118", kind: "Fattura", supplier: LATTE, amount: 132, paid: true },
  { id: "d03", siteId: "alder-cucina", daysAgo: 1, number: "DDT 409", kind: "DDT", supplier: ORTO, amount: 216.4, paid: false },
  { id: "d04", siteId: "alder-cucina", daysAgo: 5, number: "FT 112", kind: "Fattura", supplier: DISPENSA, amount: 348, paid: true },
  { id: "d05", siteId: "sas-negozio", daysAgo: 2, number: "DDT 405", kind: "DDT", supplier: ORTO, amount: 96, paid: false },
  { id: "d06", siteId: "sas-negozio", daysAgo: 9, number: "FT 104", kind: "Fattura", supplier: ORTO, amount: 410.2, paid: true },
  { id: "d07", siteId: "srl-ristorante", daysAgo: 0, number: "DDT 413", kind: "DDT", supplier: LATTE, amount: 158.6, paid: false },
  { id: "d08", siteId: "srl-ristorante", daysAgo: 4, number: "FT 115", kind: "Fattura", supplier: ORTO, amount: 289, paid: false },
  { id: "d09", siteId: "trevi-albergo", daysAgo: 0, number: "DDT 414", kind: "DDT", supplier: ORTO, amount: 264.8, paid: false },
  { id: "d10", siteId: "trevi-albergo", daysAgo: 6, number: "FT 110", kind: "Fattura", supplier: DISPENSA, amount: 512, paid: true },
  { id: "d11", siteId: "trevi-manthia", daysAgo: 1, number: "DDT 410", kind: "DDT", supplier: ORTO, amount: 178.3, paid: false },
  { id: "d12", siteId: "trevi-manthia", daysAgo: 2, number: "FT 120", kind: "Fattura", supplier: LATTE, amount: 224, paid: false },
  { id: "d13", siteId: "trevi-sala", daysAgo: 5, number: "DDT 398", kind: "DDT", supplier: ORTO, amount: 142.7, paid: true },
  { id: "d14", siteId: "trevi-sede", daysAgo: 12, number: "FT 098", kind: "Fattura", supplier: DISPENSA, amount: 64, paid: true },
];

export const OVERVIEW_ORDERS: readonly OverviewOrder[] = [
  { id: "o01", siteId: "alder-bar", number: "ORD 231", supplier: ORTO, daysAgo: 0, open: true },
  { id: "o02", siteId: "alder-cucina", number: "ORD 232", supplier: ORTO, daysAgo: 0, open: true },
  { id: "o03", siteId: "alder-cucina", number: "ORD 228", supplier: DISPENSA, daysAgo: 2, open: true },
  { id: "o04", siteId: "alder-cucina", number: "ORD 219", supplier: ORTO, daysAgo: 5, open: false },
  { id: "o05", siteId: "sas-negozio", number: "ORD 225", supplier: ORTO, daysAgo: 3, open: false },
  { id: "o06", siteId: "srl-ristorante", number: "ORD 233", supplier: LATTE, daysAgo: 0, open: true },
  { id: "o07", siteId: "trevi-albergo", number: "ORD 234", supplier: ORTO, daysAgo: 0, open: true },
  { id: "o08", siteId: "trevi-albergo", number: "ORD 229", supplier: DISPENSA, daysAgo: 1, open: true },
  { id: "o09", siteId: "trevi-manthia", number: "ORD 230", supplier: ORTO, daysAgo: 1, open: true },
  { id: "o10", siteId: "trevi-sala", number: "ORD 221", supplier: ORTO, daysAgo: 5, open: false },
];

export const OVERVIEW_PURCHASES: readonly OverviewPurchase[] = [
  { siteId: "alder-bar", product: "Limoni", unit: "kg", quantity: 18, price: "1,90 €/kg" },
  { siteId: "alder-bar", product: "Burrata", unit: "pezzi", quantity: 24, price: "1,60 €/pezzo" },
  { siteId: "alder-cucina", product: "Zucchine", unit: "cassette", quantity: 9, price: "18,00 €/cassetta" },
  { siteId: "alder-cucina", product: "Pomodori ciliegino", unit: "cassette", quantity: 7, price: "22,50 €/cassetta" },
  { siteId: "alder-cucina", product: "Farina 00", unit: "sacchi", quantity: 4, price: "21,00 €/sacco" },
  { siteId: "sas-negozio", product: "Limoni", unit: "kg", quantity: 30, price: "1,90 €/kg" },
  { siteId: "sas-negozio", product: "Insalata gentile", unit: "cassette", quantity: 12, price: "9,00 €/cassetta" },
  { siteId: "srl-ristorante", product: "Mozzarella fiordilatte", unit: "kg", quantity: 22, price: "8,40 €/kg" },
  { siteId: "srl-ristorante", product: "Pomodori ciliegino", unit: "cassette", quantity: 10, price: "22,50 €/cassetta" },
  { siteId: "trevi-albergo", product: "Zucchine", unit: "cassette", quantity: 14, price: "18,00 €/cassetta" },
  { siteId: "trevi-albergo", product: "Limoni", unit: "kg", quantity: 25, price: "1,90 €/kg" },
  { siteId: "trevi-manthia", product: "Insalata gentile", unit: "cassette", quantity: 16, price: "9,00 €/cassetta" },
  { siteId: "trevi-manthia", product: "Mozzarella fiordilatte", unit: "kg", quantity: 12, price: "8,40 €/kg" },
  { siteId: "trevi-sala", product: "Olio extravergine", unit: "latte", quantity: 3, price: "54,00 €/latta" },
  { siteId: "trevi-sede", product: "Limoni", unit: "kg", quantity: 2, price: "1,90 €/kg" },
];

// ---- Card di Lista della Spesa e Inventario nello spazio del locale (dati inventati, nessuna lettura o scrittura). ----

export type SiteCardSupplier = { id: string; name: string; color: SupplierColorCode };
export const SITE_CARD_SUPPLIERS: readonly SiteCardSupplier[] = [
  { id: "orto", name: ORTO, color: "p09" },
  { id: "latte", name: LATTE, color: "p06" },
  { id: "dispensa", name: DISPENSA, color: "p03" },
];

export type SiteCardProduct = {
  id: string;
  code: string;
  name: string;
  category: string;
  /** U.M. del prodotto e altre U.M. selezionabili nella card. */
  unit: string;
  otherUnits: string[];
  supplierId: string;
  price: string;
  favorite: boolean;
  /** Nome della foto d'esempio; null = icona neutra per categoria, come nelle pagine vere. */
  image: string | null;
};

export const SITE_CARD_PRODUCTS: readonly SiteCardProduct[] = [
  { id: "zucchine", code: "EX-101", name: "Zucchine", category: "Verdura", unit: "cassette", otherUnits: ["kg"], supplierId: "orto", price: "18,00 €/cassetta", favorite: true, image: "zucchina" },
  { id: "pomodori", code: "EX-102", name: "Pomodori ciliegino", category: "Verdura", unit: "cassette", otherUnits: ["kg"], supplierId: "orto", price: "22,50 €/cassetta", favorite: true, image: "pomodoro" },
  { id: "insalata", code: "EX-103", name: "Insalata gentile", category: "Verdura", unit: "cassette", otherUnits: ["pezzi"], supplierId: "orto", price: "9,00 €/cassetta", favorite: true, image: "insalata" },
  { id: "patate", code: "EX-104", name: "Patate", category: "Verdura", unit: "kg", otherUnits: ["sacchi"], supplierId: "orto", price: "1,10 €/kg", favorite: false, image: "patate" },
  { id: "limoni", code: "EX-201", name: "Limoni", category: "Frutta", unit: "kg", otherUnits: ["cassette"], supplierId: "orto", price: "1,90 €/kg", favorite: true, image: null },
  { id: "arance", code: "EX-202", name: "Arance", category: "Frutta", unit: "kg", otherUnits: ["cassette"], supplierId: "orto", price: "1,60 €/kg", favorite: true, image: "arancia" },
  { id: "mozzarella", code: "EX-301", name: "Mozzarella fiordilatte", category: "Latticini", unit: "kg", otherUnits: ["pezzi"], supplierId: "latte", price: "8,40 €/kg", favorite: true, image: "mozzarella" },
  { id: "burrata", code: "EX-302", name: "Burrata", category: "Latticini", unit: "pezzi", otherUnits: ["kg"], supplierId: "latte", price: "1,60 €/pezzo", favorite: false, image: null },
  { id: "farina", code: "EX-401", name: "Farina 00", category: "Dispensa", unit: "sacchi", otherUnits: ["kg"], supplierId: "dispensa", price: "21,00 €/sacco", favorite: false, image: null },
  { id: "olio", code: "EX-402", name: "Olio extravergine", category: "Dispensa", unit: "latte", otherUnits: ["litri"], supplierId: "dispensa", price: "54,00 €/latta", favorite: true, image: "olio" },
];

/** Prodotti di un locale con i suoi numeri di partenza: quantità in lista, ultimo conteggio e giacenza calcolata. */
type SiteCardStart = { productId: string; list?: number; counted?: number; calculated?: number };
const SITE_CARD_START: Record<string, SiteCardStart[]> = {
  "alder-bar": [{ productId: "limoni", list: 5, counted: 3, calculated: 4 }, { productId: "burrata", counted: 6, calculated: 6 }, { productId: "arance", calculated: 8 }, { productId: "insalata" }],
  "alder-cucina": [
    { productId: "zucchine", list: 2, counted: 2, calculated: 3 },
    { productId: "pomodori", list: 3, calculated: 1 },
    { productId: "farina", list: 1, counted: 1, calculated: 1 },
    { productId: "olio", calculated: 2 },
    { productId: "patate" },
    { productId: "mozzarella", calculated: 4 },
  ],
  "sas-negozio": [{ productId: "limoni", calculated: 12 }, { productId: "insalata", list: 4, counted: 1, calculated: 1 }, { productId: "arance" }, { productId: "patate", calculated: 20 }],
  "srl-ristorante": [{ productId: "mozzarella", list: 6, counted: 2, calculated: 3 }, { productId: "pomodori", calculated: 2 }, { productId: "zucchine" }, { productId: "olio", counted: 1, calculated: 1 }, { productId: "burrata" }],
  "trevi-sede": [{ productId: "limoni", calculated: 1 }, { productId: "farina" }],
  "trevi-albergo": [{ productId: "zucchine", list: 10, counted: 1, calculated: 2 }, { productId: "limoni", list: 5, counted: 2, calculated: 2 }, { productId: "arance", calculated: 6 }, { productId: "mozzarella" }, { productId: "olio", calculated: 1 }],
  "trevi-manthia": [{ productId: "insalata", list: 8, counted: 2, calculated: 2 }, { productId: "pomodori", list: 12, counted: 1, calculated: 3 }, { productId: "mozzarella", calculated: 5 }, { productId: "burrata" }],
  "trevi-sala": [{ productId: "arance", list: 20, calculated: 4 }, { productId: "patate", list: 15, counted: 5, calculated: 5 }, { productId: "olio" }],
};

export type SiteCard = { product: SiteCardProduct; supplier: SiteCardSupplier; list: number | null; counted: number | null; calculated: number | null };

/** Card del solo locale indicato: un locale sconosciuto non ha card. */
export function siteCards(siteId: string): SiteCard[] {
  return (SITE_CARD_START[siteId] ?? []).flatMap((start) => {
    const product = SITE_CARD_PRODUCTS.find((p) => p.id === start.productId);
    const supplier = product ? SITE_CARD_SUPPLIERS.find((s) => s.id === product.supplierId) : undefined;
    if (!product || !supplier) return [];
    return [{ product, supplier, list: start.list ?? null, counted: start.counted ?? null, calculated: start.calculated ?? null }];
  });
}

/** Legge una quantità scritta all'italiana («2,5»); vuoto o testo non valido = nessuna quantità, mai zero. */
export function parseCardQuantity(value: string | null | undefined): number | null {
  const text = (value ?? "").trim().replace(",", ".");
  if (text === "") return null;
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function formatCardQuantity(value: number): string {
  return String(Math.round(value * 1000) / 1000).replace(".", ",");
}

/** Tasti rapidi +1 / +3 / +5 / +10: sommano alla quantità scritta (vuoto vale zero). */
export function addQuickQuantity(value: string, step: number): string {
  return formatCardQuantity((parseCardQuantity(value) ?? 0) + step);
}

/** Differenza fra contato e calcolato: sconosciuta finché manca uno dei due. */
export function countDifference(counted: number | null, calculated: number | null): number | null {
  return counted === null || calculated === null ? null : Math.round((counted - calculated) * 1000) / 1000;
}

/** Preferiti: restano visibili anche i prodotti non preferiti che hanno già una quantità. */
export function cardVisibleInFavorites(favorite: boolean, quantity: number | null): boolean {
  return favorite || (quantity !== null && quantity > 0);
}

// ---- Sottomenu della Panoramica e indirizzo della pagina: la voce scelta nel menu e il filtro in pagina leggono lo stesso indirizzo. ----

/** Parametri dell'indirizzo: «come» = persona di «Guarda come», «azienda» = panoramica filtrata, «locale» = spazio del locale, «filtro» = panoramica di un solo locale. */
export type OverviewSearch = { come?: string; azienda?: string; locale?: string; filtro?: string };

export function parseOverviewSearch(raw: Record<string, unknown>): OverviewSearch {
  const out: OverviewSearch = {};
  for (const key of ["come", "azienda", "locale", "filtro"] as const) {
    const value = raw[key];
    if (typeof value === "string" && value) out[key] = value;
  }
  return out;
}

export type OverviewView = { member: OverviewMember; scope: OverviewScope; openSite: OverviewSite | null };

/** Dall'indirizzo alla vista: valori sconosciuti o non permessi alla persona tornano alla vista generale, mai a un locale altrui. */
export function resolveOverviewView(
  search: OverviewSearch,
  members: readonly OverviewMember[],
  companies: readonly OverviewCompany[],
  sites: readonly OverviewSite[],
): OverviewView | null {
  const member = members.find((m) => m.id === search.come) ?? members.find((m) => m.admin) ?? members[0];
  if (!member) return null;
  const openSite = search.locale && canOpenSite(member, search.locale, sites) ? sites.find((site) => site.id === search.locale) ?? null : null;
  let scope: OverviewScope = { kind: "tutti" };
  if (showsGroupDashboard(member) && !openSite) {
    const own = visibleSites(member, sites);
    if (search.azienda && companies.some((company) => company.id === search.azienda) && own.some((site) => site.companyId === search.azienda)) scope = { kind: "azienda", companyId: search.azienda };
    else if (search.filtro && own.some((site) => site.id === search.filtro)) scope = { kind: "locale", siteId: search.filtro };
  }
  return { member, scope, openSite };
}

/** Indirizzo di una vista; l'amministratore è il valore predefinito e non compare. */
export function overviewSearch(member: OverviewMember, target: { scope?: OverviewScope; siteId?: string } = {}): OverviewSearch {
  const out: OverviewSearch = {};
  if (member.id !== OVERVIEW_OWNER_ID) out.come = member.id;
  if (target.siteId) out.locale = target.siteId;
  else if (target.scope?.kind === "azienda") out.azienda = target.scope.companyId;
  else if (target.scope?.kind === "locale") out.filtro = target.scope.siteId;
  return out;
}

export type OverviewNav = {
  /** «Tutte le aziende»: solo all'amministratore con più aziende. */
  showAll: boolean;
  /** Aziende cliccabili (panoramica filtrata): solo all'amministratore con più aziende. */
  companyLinks: boolean;
  /** Una sola azienda: i locali sono elencati direttamente, senza il livello azienda. */
  flat: boolean;
  groups: { company: OverviewCompany; sites: OverviewSite[] }[];
};

/**
 * Sottomenu della Panoramica. Compare solo con più aziende, oppure con una sola azienda e più locali:
 * - un solo locale → nessun sottomenu, la Panoramica resta quella di oggi;
 * - una sola azienda con più locali → solo i locali;
 * - più aziende, amministratore → «Tutte le aziende» + aziende con i loro locali;
 * - collaboratore → solo i locali assegnati.
 */
export function overviewNav(member: OverviewMember, companies: readonly OverviewCompany[], sites: readonly OverviewSite[]): OverviewNav | null {
  const groups = groupSitesByCompany(companies, visibleSites(member, sites));
  if (groups.reduce((total, group) => total + group.sites.length, 0) < 2) return null;
  const several = groups.length > 1;
  return { showAll: member.admin && several, companyLinks: member.admin && several, flat: !several, groups };
}

/**
 * Sottomenu nel menu laterale: è la vista del CLIENTE. Il fornitore non lo vede mai;
 * compare solo dentro l'anteprima «come lo vede il cliente», con la regola di overviewNav.
 */
export function sidebarOverviewNav(
  clientView: boolean,
  member: OverviewMember,
  companies: readonly OverviewCompany[],
  sites: readonly OverviewSite[],
): OverviewNav | null {
  return clientView ? overviewNav(member, companies, sites) : null;
}

/** Voce del sottomenu da evidenziare: «tutti», «azienda:<id>» o «locale:<id>»; null se nessuna voce corrisponde alla vista. */
export function overviewNavActive(view: OverviewView): string | null {
  if (view.openSite) return `locale:${view.openSite.id}`;
  if (!showsGroupDashboard(view.member)) return null;
  if (view.scope.kind === "locale") return null;
  return scopeToValue(view.scope);
}

/** Azienda da tenere aperta nel sottomenu: quella della voce o del filtro in corso. */
export function overviewNavOpenCompany(view: OverviewView, sites: readonly OverviewSite[]): string | null {
  if (view.openSite) return view.openSite.companyId;
  if (view.scope.kind === "azienda") return view.scope.companyId;
  if (view.scope.kind === "locale") { const id = view.scope.siteId; return sites.find((site) => site.id === id)?.companyId ?? null; }
  return null;
}
