// Anteprima «Tutte le aziende»: dati inventati e calcoli puri. Nessuna lettura o scrittura reale.

export type PreviewCompany = { id: string; name: string; short: string; tone: 1 | 2 | 3 };
export type OrderState = "da_inviare" | "inviato" | "in_consegna" | "consegnato";
export type PreviewOrder = { id: string; companyId: string; number: string; supplier: string; state: OrderState; daysAgo: number; delivery: string; products: number };
export type PreviewDocument = { id: string; companyId: string; kind: "DDT" | "Fattura"; number: string; supplier: string; daysAgo: number; total: number; residual: number };
export type PreviewNotice = { id: string; companyId: string; text: string; minutesAgo: number; unread: boolean };
export type PreviewList = { companyId: string; openList: boolean; toOrder: number };

export const ALL = "tutte" as const;
export type CompanyFilter = typeof ALL | string;

// Nomi delle aziende indicate da Andrea; ordini, documenti e avvisi sono inventati.
export const PREVIEW_COMPANIES: readonly PreviewCompany[] = [
  { id: "alder", name: "ALDER SRL", short: "Alder", tone: 1 },
  { id: "rip-sas", name: "RIPOSATI GIOVANNI SAS", short: "Riposati SAS", tone: 2 },
  { id: "rip-srl", name: "RIPOSATI GIOVANNI SRL", short: "Riposati SRL", tone: 3 },
];

export const PREVIEW_LISTS: readonly PreviewList[] = [
  { companyId: "alder", openList: true, toOrder: 12 },
  { companyId: "rip-sas", openList: false, toOrder: 0 },
  { companyId: "rip-srl", openList: true, toOrder: 5 },
];

export const PREVIEW_ORDERS: readonly PreviewOrder[] = [
  { id: "o1", companyId: "alder", number: "ORD 412", supplier: "Trevi Srl", state: "in_consegna", daysAgo: 0, delivery: "Oggi 10:00", products: 14 },
  { id: "o2", companyId: "rip-srl", number: "ORD 409", supplier: "Trevi Srl", state: "inviato", daysAgo: 0, delivery: "Domani 08:30", products: 9 },
  { id: "o3", companyId: "alder", number: "ORD 405", supplier: "Ittica Romana", state: "da_inviare", daysAgo: 1, delivery: "Ven 11:00", products: 4 },
  { id: "o4", companyId: "rip-sas", number: "ORD 398", supplier: "Trevi Srl", state: "consegnato", daysAgo: 1, delivery: "Ieri 09:00", products: 11 },
  { id: "o5", companyId: "rip-srl", number: "ORD 395", supplier: "Latticini Sabini", state: "consegnato", daysAgo: 2, delivery: "Mar 07:30", products: 6 },
  { id: "o6", companyId: "rip-sas", number: "ORD 401", supplier: "Panificio Monti", state: "inviato", daysAgo: 0, delivery: "Domani 06:00", products: 3 },
];

export const PREVIEW_DOCUMENTS: readonly PreviewDocument[] = [
  { id: "d1", companyId: "alder", kind: "DDT", number: "1288", supplier: "Trevi Srl", daysAgo: 1, total: 486.4, residual: 486.4 },
  { id: "d2", companyId: "alder", kind: "Fattura", number: "77/A", supplier: "Ittica Romana", daysAgo: 6, total: 912, residual: 0 },
  { id: "d3", companyId: "rip-sas", kind: "DDT", number: "1279", supplier: "Trevi Srl", daysAgo: 1, total: 318.9, residual: 318.9 },
  { id: "d4", companyId: "rip-sas", kind: "Fattura", number: "512", supplier: "Panificio Monti", daysAgo: 9, total: 140, residual: 70 },
  { id: "d5", companyId: "rip-srl", kind: "DDT", number: "1270", supplier: "Trevi Srl", daysAgo: 2, total: 274.15, residual: 274.15 },
  { id: "d6", companyId: "rip-srl", kind: "Fattura", number: "2031", supplier: "Latticini Sabini", daysAgo: 12, total: 602.5, residual: 0 },
];

export const PREVIEW_NOTICES: readonly PreviewNotice[] = [
  { id: "n1", companyId: "alder", text: "Trevi Srl ha preso in carico ORD 412", minutesAgo: 12, unread: true },
  { id: "n2", companyId: "rip-srl", text: "Nuovo DDT 1270 da Trevi Srl", minutesAgo: 45, unread: true },
  { id: "n3", companyId: "rip-sas", text: "ORD 398 consegnato: controlla l'arrivo merce", minutesAgo: 90, unread: true },
  { id: "n4", companyId: "alder", text: "Ittica Romana ha cambiato il nome di un prodotto", minutesAgo: 300, unread: false },
  { id: "n5", companyId: "rip-sas", text: "Fattura 512 in scadenza tra 3 giorni", minutesAgo: 1440, unread: false },
];

export const ORDER_STATE_LABEL: Record<OrderState, string> = {
  da_inviare: "Da inviare",
  inviato: "Inviato",
  in_consegna: "In consegna",
  consegnato: "Consegnato",
};

/** Tiene le righe dell'azienda scelta, oppure tutte con «Tutte le aziende». */
export function byCompany<T extends { companyId: string }>(rows: readonly T[], filter: CompanyFilter): T[] {
  return filter === ALL ? [...rows] : rows.filter((row) => row.companyId === filter);
}

/** Ordini di tutte le aziende in un solo elenco, dal più recente; a parità, prima quelli ancora da completare. */
export function mergedOrders(orders: readonly PreviewOrder[], filter: CompanyFilter): PreviewOrder[] {
  const weight: Record<OrderState, number> = { da_inviare: 0, in_consegna: 1, inviato: 2, consegnato: 3 };
  return byCompany(orders, filter).sort((a, b) => a.daysAgo - b.daysAgo || weight[a.state] - weight[b.state]);
}

/** Riepilogo per azienda: lista aperta, prodotti da ordinare, ordini aperti e consegne di oggi. Mai importi degli ordini. */
export function companyOverview(companyId: string, lists: readonly PreviewList[], orders: readonly PreviewOrder[]) {
  const list = lists.find((row) => row.companyId === companyId);
  const own = orders.filter((order) => order.companyId === companyId);
  return {
    openList: list?.openList ?? false,
    toOrder: list?.toOrder ?? 0,
    openOrders: own.filter((order) => order.state !== "consegnato").length,
    deliveriesToday: own.filter((order) => order.state === "in_consegna").length,
  };
}

const cents = (value: number) => Math.round(value * 100);

/** Saldo per azienda e totale complessivo, calcolati in centesimi per non perdere arrotondamenti. */
export function balanceTotals(documents: readonly PreviewDocument[], companies: readonly PreviewCompany[]) {
  const rows = companies.map((company) => {
    const own = documents.filter((doc) => doc.companyId === company.id);
    return {
      companyId: company.id,
      documents: own.length,
      total: own.reduce((sum, doc) => sum + cents(doc.total), 0) / 100,
      toPay: own.reduce((sum, doc) => sum + cents(doc.residual), 0) / 100,
    };
  });
  return {
    rows,
    total: rows.reduce((sum, row) => sum + cents(row.total), 0) / 100,
    toPay: rows.reduce((sum, row) => sum + cents(row.toPay), 0) / 100,
  };
}

/** Avvisi di tutte le aziende: prima i non letti, poi i più recenti. */
export function mergedNotices(notices: readonly PreviewNotice[], filter: CompanyFilter): PreviewNotice[] {
  return byCompany(notices, filter).sort((a, b) => Number(b.unread) - Number(a.unread) || a.minutesAgo - b.minutesAgo);
}

export const unreadCount = (notices: readonly PreviewNotice[]) => notices.filter((notice) => notice.unread).length;
