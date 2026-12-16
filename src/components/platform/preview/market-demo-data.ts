/** Dati finti dell'anteprima Home e analisi piattaforma: serie deterministiche, nessuna lettura e nessun dato reale. */
import { bucketFromEnd, bucketSize, comparePeriods, mergeSmallGroups, rankGuarded, splitPeriods, sum, type Period } from "./market-rules";

const DAYS = 730;
/** Giorno «oggi» dell'anteprima: fisso, così i numeri non cambiano a ogni apertura. */
const TODAY_UTC = Date.UTC(2026, 11, 16);
const DAY_MS = 86_400_000;
const WEEK_FACTOR = [0.22, 0.95, 1, 1.02, 1.08, 1.2, 1.3] as const;

function wave(index: number, seed: number): number {
  return (Math.sin(index * 0.71 + seed) + Math.sin(index * 0.13 + seed * 2.3)) / 2;
}

function series(base: number, growth: number, noise: number, seed: number, weekly: boolean): number[] {
  return Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(TODAY_UTC - (DAYS - 1 - index) * DAY_MS);
    const factor = weekly ? (WEEK_FACTOR[date.getUTCDay()] ?? 1) : 1;
    return Math.max(0, Math.round((base + (growth * index) / DAYS + wave(index, seed) * noise) * factor));
  });
}

export const DEMO_SERIES = {
  ordini: series(22, 26, 9, 1, true),
  aziende: series(11, 8, 1.5, 2, false),
  utenti: series(0.6, 1.2, 0.9, 3, false),
  visite: series(60, 90, 18, 4, true),
  fornitori: series(5, 4, 1, 5, false),
} as const;
export type SeriesKey = keyof typeof DEMO_SERIES;

function dayLabel(index: number, monthly: boolean): string {
  const date = new Date(TODAY_UTC - (DAYS - 1 - index) * DAY_MS);
  return monthly
    ? date.toLocaleDateString("it-IT", { month: "short", timeZone: "UTC" })
    : date.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
}

export type TrendPoint = { label: string; attuale: number; precedente: number | null };

/** mode «somma» per i conteggi (ordini, visite), «media» per le presenze (aziende attive al giorno). */
export function trend(key: SeriesKey, period: Period, mode: "somma" | "media" = "somma") {
  const { current, previous } = splitPeriods(DEMO_SERIES[key], period);
  const size = bucketSize(period);
  /** Giorni contenuti in ogni punto: il primo può essere parziale. */
  const scale = (values: number[], days: number) => values.map((value, index) => {
    if (mode === "somma") return value;
    const span = index === 0 ? days - (values.length - 1) * size : size;
    return Math.round(value / Math.max(1, span));
  });
  const currentBuckets = scale(bucketFromEnd(current, size), current.length);
  const previousBuckets = scale(bucketFromEnd(previous, size), previous.length);
  const points: TrendPoint[] = currentBuckets.map((attuale, index) => ({
    label: dayLabel(DAYS - 1 - (currentBuckets.length - 1 - index) * size, size >= 30),
    attuale,
    precedente: previousBuckets[index] ?? 0,
  }));
  const total = mode === "somma" ? sum(current) : Math.round(sum(current) / Math.max(1, current.length));
  const before = mode === "somma" ? sum(previous) : Math.round(sum(previous) / Math.max(1, previous.length));
  return { points, total, before, comparison: comparePeriods(total, before) };
}

export function today(key: SeriesKey): { value: number; yesterday: number } {
  const values = DEMO_SERIES[key];
  return { value: values[DAYS - 1] ?? 0, yesterday: values[DAYS - 2] ?? 0 };
}

type ByPeriod = Record<Period, number>;
const spread = (week: number, month: number, quarter: number, year: number): ByPeriod => ({ 7: week, 30: month, 90: quarter, 365: year });

export type DemoProduct = { id: string; name: string; unit: string; lines: number; monthly: number; growth: number; price: number; previousPrice: number; buyers: ByPeriod };

/** «lines» = righe d'ordine al mese (unità diverse non si sommano); «buyers» = aziende distinte che hanno comprato l'articolo nel periodo: decide la soglia. */
export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: "p1", lines: 310, name: "Limoni", unit: "kg", monthly: 4200, growth: 0.08, price: 1.42, previousPrice: 1.35, buyers: spread(11, 16, 18, 19) },
  { id: "p2", lines: 280, name: "Zucchine", unit: "kg", monthly: 3600, growth: -0.05, price: 1.88, previousPrice: 2.04, buyers: spread(9, 15, 17, 19) },
  { id: "p3", lines: 260, name: "Pomodori ciliegino", unit: "kg", monthly: 3100, growth: 0.12, price: 2.65, previousPrice: 2.4, buyers: spread(8, 14, 17, 18) },
  { id: "p4", lines: 330, name: "Patate", unit: "kg", monthly: 5200, growth: 0.02, price: 0.74, previousPrice: 0.72, buyers: spread(10, 15, 18, 19) },
  { id: "p5", lines: 190, name: "Cipolle dorate", unit: "kg", monthly: 2400, growth: -0.01, price: 0.68, previousPrice: 0.69, buyers: spread(7, 12, 15, 17) },
  { id: "p6", lines: 170, name: "Insalata gentile", unit: "cs", monthly: 640, growth: 0.04, price: 7.9, previousPrice: 7.6, buyers: spread(6, 11, 14, 16) },
  { id: "p7", lines: 120, name: "Kiwi", unit: "kg", monthly: 1500, growth: 0.21, price: 2.1, previousPrice: 1.95, buyers: spread(4, 9, 12, 14) },
  { id: "p8", lines: 70, name: "Ananas", unit: "pz", monthly: 380, growth: 0.15, price: 2.45, previousPrice: 2.5, buyers: spread(3, 6, 9, 12) },
  { id: "p9", lines: 40, name: "Mango", unit: "pz", monthly: 210, growth: 0.3, price: 1.9, previousPrice: 1.8, buyers: spread(2, 4, 7, 10) },
  { id: "p10", lines: 12, name: "Litchi", unit: "kg", monthly: 60, growth: 0.5, price: 6.4, previousPrice: 6.1, buyers: spread(1, 2, 3, 4) },
];

export function productRanking(period: Period) {
  return rankGuarded(DEMO_PRODUCTS.map((product) => {
    const orderLines = Math.round((product.lines * period) / 30);
    return { ...product, companies: product.buyers[period], orderLines, previousLines: Math.round(orderLines / (1 + product.growth)), quantity: Math.round((product.monthly * period) / 30) };
  }), (row) => row.orderLines);
}

export function priceRows(period: Period) {
  const drift = period === 7 ? 0.4 : period === 30 ? 1 : period === 90 ? 1.6 : 2.4;
  return rankGuarded(DEMO_PRODUCTS.map((product) => {
    const previous = Math.round((product.price - (product.price - product.previousPrice) * drift) * 100) / 100;
    return { ...product, companies: product.buyers[period], previous };
  }), (row) => row.price);
}

export type DemoZone = { id: string; name: string; monthlyOrders: number; growth: number; active: ByPeriod };

export const DEMO_ZONES: DemoZone[] = [
  { id: "rm", name: "Roma", monthlyOrders: 410, growth: 0.09, active: spread(8, 9, 9, 10) },
  { id: "lt", name: "Latina", monthlyOrders: 160, growth: 0.04, active: spread(5, 6, 6, 6) },
  { id: "na", name: "Napoli", monthlyOrders: 120, growth: 0.18, active: spread(4, 5, 6, 6) },
  { id: "vt", name: "Viterbo", monthlyOrders: 70, growth: -0.06, active: spread(3, 4, 5, 5) },
  { id: "fr", name: "Frosinone", monthlyOrders: 40, growth: 0.02, active: spread(2, 3, 3, 4) },
  { id: "ri", name: "Rieti", monthlyOrders: 12, growth: 0, active: spread(1, 1, 2, 2) },
];

export function zoneRanking(period: Period) {
  return rankGuarded(DEMO_ZONES.map((zone) => {
    const orders = Math.round((zone.monthlyOrders * period) / 30);
    return { ...zone, companies: zone.active[period], orders, previousOrders: Math.round(orders / (1 + zone.growth)) };
  }), (row) => row.orders);
}

/** Fornitori: solo quanti sono e come si distribuisce l'attività, mai una classifica con i nomi. */
export function sellerBands(period: Period) {
  const bands: { id: string; label: string; sellers: ByPeriod }[] = [
    { id: "b1", label: "Pochi ordini (1–5 al mese)", sellers: spread(6, 7, 8, 9) },
    { id: "b2", label: "Attività media (6–20 al mese)", sellers: spread(4, 5, 6, 6) },
    { id: "b3", label: "Molto attivi (oltre 20 al mese)", sellers: spread(2, 3, 4, 5) },
  ];
  return mergeSmallGroups(bands.map((band) => ({ label: band.label, companies: band.sellers[period] })));
}

export type DemoUsagePage = { id: string; label: string; monthlyViews: number; seconds: number; exit: number };

/** «exit» = quota di visite che finiscono su quella pagina: dove ci si ferma. Nessun utente, nessuna azienda. */
export const DEMO_USAGE_PAGES: DemoUsagePage[] = [
  { id: "u1", label: "Lista della Spesa", monthlyViews: 3900, seconds: 252, exit: 34 },
  { id: "u2", label: "Home", monthlyViews: 3400, seconds: 31, exit: 9 },
  { id: "u3", label: "Ordini clienti", monthlyViews: 2100, seconds: 143, exit: 21 },
  { id: "u4", label: "Catalogo", monthlyViews: 1700, seconds: 96, exit: 12 },
  { id: "u5", label: "Preparazione", monthlyViews: 1300, seconds: 318, exit: 15 },
  { id: "u6", label: "Inventario", monthlyViews: 900, seconds: 204, exit: 6 },
  { id: "u7", label: "Prodotti", monthlyViews: 620, seconds: 88, exit: 3 },
];

export function usagePages(period: Period) {
  return DEMO_USAGE_PAGES.map((page) => ({ ...page, views: Math.round((page.monthlyViews * period) / 30) }));
}

export const DEMO_USAGE_ROLES = [
  { role: "Amministratore", share: 38 },
  { role: "Compratore", share: 27 },
  { role: "Magazziniere", share: 21 },
  { role: "Operatore", share: 14 },
];

export const DEMO_DANEA = { last: "ieri 19:40", detail: "1 invio non riuscito", alert: true };

/** Andamento del prezzo medio di un articolo: periodo scelto e periodo precedente. */
export function priceTrend(product: DemoProduct, period: Period): TrendPoint[] {
  const size = bucketSize(period);
  const count = Math.ceil(period / size);
  const seed = Number(product.id.slice(1));
  const at = (index: number, base: number, target: number) =>
    Math.round((base + ((target - base) * index) / Math.max(1, count - 1) + wave(index, seed) * base * 0.03) * 100) / 100;
  const older = Math.round((product.previousPrice * 2 - product.price) * 100) / 100;
  return Array.from({ length: count }, (_, index) => ({
    label: dayLabel(DAYS - 1 - (count - 1 - index) * size, size >= 30),
    attuale: at(index, product.previousPrice, product.price),
    precedente: at(index, older, product.previousPrice),
  }));
}
