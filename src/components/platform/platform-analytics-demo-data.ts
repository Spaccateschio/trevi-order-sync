// Dati FINTI per il mockup della pagina «Analisi» della piattaforma.
// Nessuna lettura dal database: tutto è generato qui in modo ripetibile.

export const ANALYTICS_PERIODS = [7, 30, 90] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];
export type AnalyticsChannel = "b2b" | "telefonico";
export const MIN_SELLERS_FOR_MARKET_PRICE = 3;
export const ALL = "tutti";

export type AnalyticsFilters = {
  period: AnalyticsPeriod;
  country: string;
  region: string;
  province: string;
  category: string;
  seller: string;
  buyer: string;
  channel: typeof ALL | AnalyticsChannel;
  device: typeof ALL | "smartphone" | "computer";
  includeTest: boolean;
};

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilters = {
  period: 30,
  country: ALL,
  region: ALL,
  province: ALL,
  category: ALL,
  seller: ALL,
  buyer: ALL,
  channel: ALL,
  device: ALL,
  includeTest: false,
};

type Company = { id: string; name: string; province: string; region: string; country: string };
export type DemoBuyer = Company & { isTest: boolean; sellers: string[] };
type DemoProduct = {
  id: string; name: string; category: string; um: string; basePrice: number;
  sellers: string[]; neverOrdered?: true;
};

export const DEMO_SELLERS: Company[] = [
  { id: "s1", name: "Ortofrutta Demo Roma", province: "RM", region: "Lazio", country: "IT" },
  { id: "s2", name: "Frutta Demo Milano", province: "MI", region: "Lombardia", country: "IT" },
  { id: "s3", name: "Agrumi Demo Catania", province: "CT", region: "Sicilia", country: "IT" },
  { id: "s4", name: "Verdure Demo Napoli", province: "NA", region: "Campania", country: "IT" },
];

export const DEMO_BUYERS: DemoBuyer[] = [
  { id: "b1", name: "Ristorante Demo Trastevere", province: "RM", region: "Lazio", country: "IT", isTest: false, sellers: ["s1", "s3"] },
  { id: "b2", name: "Hotel Demo Centro", province: "RM", region: "Lazio", country: "IT", isTest: false, sellers: ["s1", "s2", "s4"] },
  { id: "b3", name: "Mensa Demo Navigli", province: "MI", region: "Lombardia", country: "IT", isTest: false, sellers: ["s2"] },
  { id: "b4", name: "Bar Demo Vomero", province: "NA", region: "Campania", country: "IT", isTest: false, sellers: ["s4", "s1"] },
  { id: "b5", name: "Trattoria Demo Etna", province: "CT", region: "Sicilia", country: "IT", isTest: false, sellers: ["s3"] },
  { id: "b6", name: "Bistrot Demo Lyon", province: "", region: "", country: "FR", isTest: false, sellers: ["s2"] },
  { id: "b7", name: "Negozio Demo senza provincia", province: "", region: "", country: "IT", isTest: false, sellers: ["s1"] },
  { id: "b8", name: "3 EMME ROMA SRL (azienda di prova)", province: "RM", region: "Lazio", country: "IT", isTest: true, sellers: ["s1"] },
];

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: "p1", name: "Arance", category: "Frutta", um: "kg", basePrice: 1.4, sellers: ["s1", "s2", "s3", "s4"] },
  { id: "p2", name: "Limoni", category: "Frutta", um: "kg", basePrice: 1.9, sellers: ["s1", "s3", "s4"] },
  { id: "p3", name: "Fragole", category: "Frutta", um: "vaschetta", basePrice: 2.6, sellers: ["s1", "s2"] },
  { id: "p4", name: "Pomodori", category: "Verdura", um: "kg", basePrice: 2.2, sellers: ["s1", "s2", "s4"] },
  { id: "p5", name: "Zucchine", category: "Verdura", um: "kg", basePrice: 1.8, sellers: ["s1", "s4"] },
  { id: "p6", name: "Insalata", category: "Verdura", um: "cassa", basePrice: 9.5, sellers: ["s1", "s2"] },
  { id: "p7", name: "Basilico", category: "Erbe", um: "mazzo", basePrice: 0.9, sellers: ["s1"] },
  { id: "p8", name: "Puntarelle", category: "Verdura", um: "kg", basePrice: 4.2, sellers: ["s1", "s2", "s4"] },
  { id: "p9", name: "Carciofi", category: "Verdura", um: "pz", basePrice: 0.8, sellers: ["s1", "s3", "s4"] },
  { id: "p10", name: "Zenzero", category: "Erbe", um: "kg", basePrice: 6.5, sellers: ["s2"], neverOrdered: true },
  { id: "p11", name: "Melograno", category: "Frutta", um: "pz", basePrice: 1.1, sellers: ["s3"], neverOrdered: true },
];

export type DemoLine = { productId: string; sellerId: string; qty: number; price: number; ordered: number; delivered: number };
export type DemoOrder = {
  id: string; day: number; sellerId: string; buyerId: string; channel: AnalyticsChannel;
  cancelled: boolean; seenMinutes: number | null; deliveryHours: number; onTime: boolean; lines: DemoLine[];
};

const SELLER_FACTOR: Record<string, number> = { s1: 1, s2: 1.12, s3: 0.9, s4: 0.96 };

function buildOrders(): DemoOrder[] {
  let seed = 20261202;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const orders: DemoOrder[] = [];
  for (let day = 0; day < 90; day += 1) {
    for (const buyer of DEMO_BUYERS) {
      for (const sellerId of buyer.sellers) {
        if (rnd() > 0.24) continue;
        const sellable = DEMO_PRODUCTS.filter((p) => p.sellers.includes(sellerId) && !p.neverOrdered);
        const channel: AnalyticsChannel = rnd() < 0.25 ? "telefonico" : "b2b";
        const cancelled = channel === "b2b" && rnd() < 0.08;
        const lineCount = Math.min(sellable.length, 2 + Math.floor(rnd() * 3));
        const start = Math.floor(rnd() * sellable.length);
        const lines: DemoLine[] = [];
        for (let i = 0; i < lineCount; i += 1) {
          const product = sellable[(start + i) % sellable.length];
          if (!product) continue;
          const qty = 2 + Math.floor(rnd() * 28);
          const price = Math.round(product.basePrice * (SELLER_FACTOR[sellerId] ?? 1) * (0.97 + rnd() * 0.06) * 100) / 100;
          const ordered = Math.round(qty * price * 100) / 100;
          const delivered = cancelled ? 0 : Math.round(ordered * (0.93 + rnd() * 0.13) * 100) / 100;
          lines.push({ productId: product.id, sellerId, qty, price, ordered, delivered });
        }
        orders.push({
          id: `demo-${orders.length + 1}`, day, sellerId, buyerId: buyer.id, channel, cancelled,
          seenMinutes: channel === "telefonico" ? null : 5 + Math.floor(rnd() * 175),
          deliveryHours: 14 + Math.floor(rnd() * 26), onTime: rnd() < 0.86, lines,
        });
      }
    }
  }
  return orders;
}

let cachedOrders: DemoOrder[] | null = null;
export function demoOrders(): DemoOrder[] {
  cachedOrders ??= buildOrders();
  return cachedOrders;
}

/** Etichetta geografica di un'azienda: mai nascosta, anche se la provincia manca. */
export function geoLabel(company: { region: string; country: string }): string {
  if (company.country !== "IT") return `Estero · ${company.country}`;
  return company.region || "Provincia non indicata";
}

/** Regola di riservatezza: sotto 3 venditori il prezzo medio non è una media di mercato. */
export function isBelowSellerThreshold(sellerCount: number): boolean {
  return sellerCount < MIN_SELLERS_FOR_MARKET_PRICE;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function summarizeAnalytics(filters: AnalyticsFilters, source: DemoOrder[] = demoOrders()) {
  const buyers = new Map(DEMO_BUYERS.map((b) => [b.id, b]));
  const sellers = new Map(DEMO_SELLERS.map((s) => [s.id, s]));
  const products = new Map(DEMO_PRODUCTS.map((p) => [p.id, p]));

  const matching = source.flatMap((order) => {
    const buyer = buyers.get(order.buyerId);
    if (!buyer || order.day >= filters.period) return [];
    if (buyer.isTest && !filters.includeTest) return [];
    if (filters.seller !== ALL && order.sellerId !== filters.seller) return [];
    if (filters.buyer !== ALL && order.buyerId !== filters.buyer) return [];
    if (filters.channel !== ALL && order.channel !== filters.channel) return [];
    if (filters.country !== ALL && buyer.country !== filters.country) return [];
    if (filters.region !== ALL && geoLabel(buyer) !== filters.region) return [];
    if (filters.province !== ALL && (buyer.province || "—") !== filters.province) return [];
    const lines = order.lines.filter(
      (line) => filters.category === ALL || products.get(line.productId)?.category === filters.category,
    );
    return lines.length ? [{ ...order, lines }] : [];
  });

  const valid = matching.filter((o) => !o.cancelled);
  const sum = (list: DemoOrder[], key: "ordered" | "delivered") =>
    list.reduce((t, o) => t + o.lines.reduce((s, l) => s + l[key], 0), 0);
  const delivered = sum(valid, "delivered");
  const ordered = sum(valid, "ordered");
  const seen = valid.flatMap((o) => (o.seenMinutes === null ? [] : [o.seenMinutes]));
  const avg = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

  const trend = Array.from({ length: filters.period }, (_, i) => {
    const day = filters.period - 1 - i;
    const dayOrders = valid.filter((o) => o.day === day);
    return {
      label: day === 0 ? "oggi" : `-${day}g`,
      ordini: dayOrders.length,
      telefonici: dayOrders.filter((o) => o.channel === "telefonico").length,
      consegnato: round2(sum(dayOrders, "delivered")),
    };
  });

  type ProductAgg = { qty: number; ordered: number; delivered: number; prices: { price: number; qty: number }[]; sellers: Set<string> };
  const byProduct = new Map<string, ProductAgg>();
  for (const order of valid) {
    for (const line of order.lines) {
      const agg = byProduct.get(line.productId) ?? { qty: 0, ordered: 0, delivered: 0, prices: [], sellers: new Set<string>() };
      agg.qty += line.qty;
      agg.ordered += line.ordered;
      agg.delivered += line.delivered;
      agg.prices.push({ price: line.price, qty: line.qty });
      agg.sellers.add(line.sellerId);
      byProduct.set(line.productId, agg);
    }
  }
  const productRows = [...byProduct.entries()].flatMap(([id, agg]) => {
    const product = products.get(id);
    if (!product) return [];
    const weighted = agg.prices.reduce((t, p) => t + p.price * p.qty, 0) / agg.qty;
    const min = Math.min(...agg.prices.map((p) => p.price));
    const max = Math.max(...agg.prices.map((p) => p.price));
    return [{
      id, name: product.name, category: product.category, um: product.um,
      qty: agg.qty, ordered: round2(agg.ordered), delivered: round2(agg.delivered),
      avgPrice: round2(weighted), minPrice: min, maxPrice: max,
      spreadPct: Math.round(((max - min) / weighted) * 100),
      sellerCount: agg.sellers.size, fewSellers: isBelowSellerThreshold(agg.sellers.size),
    }];
  }).sort((a, b) => b.delivered - a.delivered);

  // Le U.M. diverse non si sommano mai: un totale per ciascuna.
  const qtyByUm = [...productRows.reduce((map, row) => map.set(row.um, (map.get(row.um) ?? 0) + row.qty), new Map<string, number>())]
    .map(([um, qty]) => ({ um, qty }))
    .sort((a, b) => b.qty - a.qty);

  const sellerRows = [...sellers.values()].flatMap((seller) => {
    const list = valid.filter((o) => o.sellerId === seller.id);
    if (!list.length) return [];
    return [{
      id: seller.id, name: seller.name, area: geoLabel(seller), orders: list.length,
      delivered: round2(sum(list, "delivered")), activeBuyers: new Set(list.map((o) => o.buyerId)).size,
      phonePct: Math.round((list.filter((o) => o.channel === "telefonico").length / list.length) * 100),
    }];
  }).sort((a, b) => b.delivered - a.delivered);

  const buyerRows = [...buyers.values()].flatMap((buyer) => {
    const list = valid.filter((o) => o.buyerId === buyer.id);
    if (!list.length) return [];
    return [{
      id: buyer.id, name: buyer.name, area: geoLabel(buyer), isTest: buyer.isTest, orders: list.length,
      delivered: round2(sum(list, "delivered")), daysBetween: Math.round((filters.period / list.length) * 10) / 10,
      sellersUsed: new Set(list.map((o) => o.sellerId)).size,
    }];
  }).sort((a, b) => b.delivered - a.delivered);

  const geoMap = new Map<string, { buyers: Set<string>; orders: number; delivered: number }>();
  for (const order of valid) {
    const buyer = buyers.get(order.buyerId);
    if (!buyer) continue;
    const key = geoLabel(buyer);
    const agg = geoMap.get(key) ?? { buyers: new Set<string>(), orders: 0, delivered: 0 };
    agg.buyers.add(buyer.id);
    agg.orders += 1;
    agg.delivered += order.lines.reduce((s, l) => s + l.delivered, 0);
    geoMap.set(key, agg);
  }
  const geoRows = [...geoMap.entries()]
    .map(([area, agg]) => ({ area, buyers: agg.buyers.size, orders: agg.orders, delivered: round2(agg.delivered), fewBuyers: agg.buyers.size < 3 }))
    .sort((a, b) => b.delivered - a.delivered);

  const neverOrdered = DEMO_PRODUCTS.filter(
    (p) => !byProduct.has(p.id) && (filters.category === ALL || p.category === filters.category) &&
      (filters.seller === ALL || p.sellers.includes(filters.seller)),
  ).map((p) => ({ id: p.id, name: p.name, category: p.category, sellers: p.sellers.length }));

  return {
    totals: {
      orders: valid.length,
      cancelled: matching.length - valid.length,
      cancelledPct: matching.length ? Math.round(((matching.length - valid.length) / matching.length) * 100) : 0,
      delivered: round2(delivered),
      ordered: round2(ordered),
      avgOrder: valid.length ? round2(delivered / valid.length) : 0,
      phonePct: valid.length ? Math.round((valid.filter((o) => o.channel === "telefonico").length / valid.length) * 100) : 0,
      avgSeenMinutes: avg(seen),
      avgDeliveryHours: avg(valid.map((o) => o.deliveryHours)),
      onTimePct: valid.length ? Math.round((valid.filter((o) => o.onTime).length / valid.length) * 100) : 0,
      receivedPerDay: Math.round((valid.length / filters.period) * 10) / 10,
      activeSellers: sellerRows.length,
    },
    trend, productRows, qtyByUm, sellerRows, buyerRows, geoRows, neverOrdered,
  };
}

export type AnalyticsSummary = ReturnType<typeof summarizeAnalytics>;

// ---- Scheda «Utilizzo»: tracciamento anonimo (solo ruolo e tipo azienda) ----
export const DEMO_USAGE_PAGES = [
  { label: "Lista della Spesa", views: 1840, clicks: 5210, smartphonePct: 71 },
  { label: "Ordini clienti", views: 1320, clicks: 2980, smartphonePct: 24 },
  { label: "Inventario", views: 990, clicks: 3440, smartphonePct: 83 },
  { label: "Preparazione", views: 870, clicks: 2610, smartphonePct: 64 },
  { label: "Catalogo", views: 640, clicks: 1120, smartphonePct: 58 },
  { label: "Prodotti", views: 510, clicks: 930, smartphonePct: 12 },
  { label: "Ordini fornitore", views: 480, clicks: 760, smartphonePct: 49 },
];
export const DEMO_USAGE_BUTTONS = [
  { track: "lista-conferma-quantita", label: "Conferma quantità", page: "Lista della Spesa", clicks: 2140 },
  { track: "inventario-conferma-conteggio", label: "Conferma conteggio", page: "Inventario", clicks: 1760 },
  { track: "lista-conferma-carrello", label: "Conferma acquisti", page: "Lista della Spesa", clicks: 420 },
  { track: "preparazione-riga-pronta", label: "Riga preparata", page: "Preparazione", clicks: 1310 },
  { track: "ordini-crea-telefonico", label: "Crea ordine telefonico", page: "Ordini clienti", clicks: 96 },
  { track: "catalogo-aggiungi-lista", label: "Aggiungi alla Lista", page: "Catalogo", clicks: 388 },
  { track: "lista-svuota-quantita", label: "Svuota quantità", page: "Lista della Spesa", clicks: 31 },
  { track: "lista-nuova", label: "Nuova lista", page: "Lista della Spesa", clicks: 18 },
];
export const DEMO_USAGE_ROLES = [
  { label: "Amministratore", views: 2890 },
  { label: "Operatore", views: 3310 },
  { label: "Trasportatore", views: 450 },
];
export const DEMO_USAGE_COMPANY_TYPES = [
  { label: "Aziende che comprano", views: 4380 },
  { label: "Aziende che vendono", views: 2270 },
];
export const DEMO_EMPTY_SEARCHES = [
  { page: "Catalogo", count: 74 },
  { page: "Lista della Spesa", count: 39 },
  { page: "Prodotti", count: 22 },
];

// ---- Scheda «Salute» ----
export const DEMO_DANEA_HEALTH = [
  { seller: "Ortofrutta Demo Roma", lastSync: "oggi 07:12", lastWithProducts: "ieri 18:40", errors: 0, authFailures: 0, state: "ok" as const },
  { seller: "Frutta Demo Milano", lastSync: "3 giorni fa", lastWithProducts: "9 giorni fa", errors: 2, authFailures: 0, state: "attenzione" as const },
  { seller: "Agrumi Demo Catania", lastSync: "oggi 06:55", lastWithProducts: "oggi 06:55", errors: 0, authFailures: 5, state: "errore" as const },
  { seller: "Verdure Demo Napoli", lastSync: "mai", lastWithProducts: "mai", errors: 0, authFailures: 0, state: "non collegato" as const },
];
export const DEMO_DATA_QUALITY = [
  { label: "Aziende senza provincia riconosciuta", value: 2, hint: "Finiscono in «Provincia non indicata»" },
  { label: "Righe d'ordine senza prezzo", value: 4, hint: "Escluse dai valori ordinati" },
  { label: "Righe senza equivalente certo in kg", value: 37, hint: "Escluse dalla classifica unica in kg" },
  { label: "Ordini chiusi in automatico dopo 1 ora", value: 25, hint: "Nessuna conferma del cliente" },
  { label: "Ordini «da controllare»", value: 1, hint: "Chiusura automatica non riuscita" },
  { label: "Liste aperte e ferme da più di 7 giorni", value: 6, hint: "Liste abbandonate" },
];
export const DEMO_GROWTH = [
  { label: "Nuove aziende", value: 3 },
  { label: "Nuovi collegamenti fornitore-cliente", value: 5 },
  { label: "Tempo medio di approvazione collegamento", value: "9 ore" },
  { label: "Richieste «Vendo» in attesa", value: 1 },
];
