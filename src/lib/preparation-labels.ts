/**
 * Etichette box della Preparazione: solo presentazione.
 * Misura e contenuto sono una preferenza del dispositivo (ogni postazione ha la sua etichettatrice);
 * nessun dato operativo viene letto o scritto oltre all'ordine già a schermo.
 */

export const BOX_LABEL_FIELDS = [
  { key: "customer", label: "Nome del cliente" },
  { key: "packages", label: "Numero di colli" },
  { key: "deliveryDate", label: "Data di consegna" },
  { key: "deliveryTime", label: "Orario di consegna" },
  { key: "address", label: "Indirizzo di consegna" },
  { key: "orderNumber", label: "Numero dell'ordine" },
] as const;
export type BoxLabelField = (typeof BOX_LABEL_FIELDS)[number]["key"];

export type BoxLabelSettings = {
  widthMm: number;
  heightMm: number;
  /** true: un'etichetta per ogni collo («Collo 1 di 3»); false: una sola con il totale («3 colli»). */
  perBox: boolean;
  fields: Record<BoxLabelField, boolean>;
};
export type BoxLabelOrder = {
  id: string;
  number: string | null;
  customer: string;
  deliveryDate: string | null;
  timeFrom: string | null;
  timeTo: string | null;
  address: string | null;
  addressKind?: "destinazione" | "solo_ordine" | null;
};
export type BoxLabelLine = { kind: "customer" | "packages" | "info"; text: string };

export const BOX_LABEL_PRESETS = [
  { widthMm: 100, heightMm: 150 },
  { widthMm: 100, heightMm: 100 },
  { widthMm: 100, heightMm: 50 },
  { widthMm: 62, heightMm: 29 },
] as const;
export const BOX_LABEL_MIN_MM = 20;
export const BOX_LABEL_MAX_MM = 300;
export const BOX_LABEL_MAX_PACKAGES = 99;
export const DEFAULT_BOX_LABEL_SETTINGS: BoxLabelSettings = {
  widthMm: 100,
  heightMm: 50,
  perBox: true,
  fields: {
    customer: true,
    packages: true,
    deliveryDate: true,
    deliveryTime: false,
    address: false,
    orderNumber: false,
  },
};
const STORAGE_KEY = "trevi:preparazione:etichette-box";

const clampMm = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(BOX_LABEL_MAX_MM, Math.max(BOX_LABEL_MIN_MM, Math.round(n)));
};
/** Numero di colli valido: intero da 1 a 99. */
export function boxLabelPackages(value: unknown) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(BOX_LABEL_MAX_PACKAGES, n);
}
/** Ripulisce una preferenza letta dal dispositivo: valori mancanti o strani tornano a quelli iniziali. */
export function sanitizeBoxLabelSettings(raw: unknown): BoxLabelSettings {
  const base = DEFAULT_BOX_LABEL_SETTINGS;
  if (!raw || typeof raw !== "object") return { ...base, fields: { ...base.fields } };
  const value = raw as Record<string, unknown>;
  const rawFields = (value["fields"] && typeof value["fields"] === "object" ? value["fields"] : {}) as Record<string, unknown>;
  const fields = { ...base.fields };
  for (const field of BOX_LABEL_FIELDS) {
    const v = rawFields[field.key];
    if (typeof v === "boolean") fields[field.key] = v;
  }
  return {
    widthMm: clampMm(value["widthMm"], base.widthMm),
    heightMm: clampMm(value["heightMm"], base.heightMm),
    perBox: typeof value["perBox"] === "boolean" ? value["perBox"] : base.perBox,
    fields,
  };
}
export function loadBoxLabelSettings(): BoxLabelSettings {
  if (typeof window === "undefined") return sanitizeBoxLabelSettings(null);
  try {
    return sanitizeBoxLabelSettings(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return sanitizeBoxLabelSettings(null);
  }
}
export function saveBoxLabelSettings(settings: BoxLabelSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* preferenza non salvata: la stampa funziona comunque */
  }
}

const itDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};
/** Quante etichette escono: una per collo, oppure una sola con il totale. */
export function boxLabelCount(packages: number, settings: BoxLabelSettings) {
  return settings.perBox ? boxLabelPackages(packages) : 1;
}
/** Righe di una etichetta, nell'ordine di stampa. `index` parte da 1. */
export function boxLabelLines(
  order: BoxLabelOrder,
  settings: BoxLabelSettings,
  index: number,
  packages: number,
): BoxLabelLine[] {
  const total = boxLabelPackages(packages);
  const f = settings.fields;
  const lines: BoxLabelLine[] = [];
  if (f.customer) lines.push({ kind: "customer", text: order.customer });
  if (f.packages)
    lines.push({
      kind: "packages",
      text: settings.perBox ? `Collo ${index} di ${total}` : total === 1 ? "1 collo" : `${total} colli`,
    });
  if (f.deliveryDate && order.deliveryDate)
    lines.push({ kind: "info", text: `Consegna ${itDate(order.deliveryDate)}` });
  if (f.deliveryTime && order.timeFrom)
    lines.push({
      kind: "info",
      text: `Ore ${order.timeFrom.slice(0, 5)}${order.timeTo ? `–${order.timeTo.slice(0, 5)}` : ""}`,
    });
  if (f.address && order.address) lines.push({ kind: "info", text: order.addressKind === "solo_ordine" ? `Indirizzo solo per quest'ordine: ${order.address}` : order.address });
  if (f.orderNumber && order.number) lines.push({ kind: "info", text: `Ordine ${order.number}` });
  return lines;
}

const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
/** Altezza del nome cliente in mm, proporzionata all'etichetta e a quante righe ci sono. */
export function boxLabelBaseMm(settings: BoxLabelSettings, lineCount: number) {
  const byHeight = (settings.heightMm - 4) / (Math.max(1, lineCount) * 1.25 + 0.6);
  const byWidth = settings.widthMm / 8;
  return Math.round(Math.min(16, Math.max(2.2, Math.min(byHeight, byWidth))) * 10) / 10;
}
/** Pagina di stampa: una pagina grande quanto l'etichetta per ogni etichetta, senza margini. */
export function boxLabelsHtml(order: BoxLabelOrder, packages: number, raw: BoxLabelSettings) {
  const settings = sanitizeBoxLabelSettings(raw);
  const count = boxLabelCount(packages, settings);
  const labels = Array.from({ length: count }, (_, i) => boxLabelLines(order, settings, i + 1, packages));
  const base = boxLabelBaseMm(settings, labels[0]?.length ?? 1);
  const { widthMm: w, heightMm: h } = settings;
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Etichette box — ${esc(order.customer)}</title>
  <style>@page{size:${w}mm ${h}mm;margin:0}html,body{margin:0;padding:0}body{font-family:system-ui,sans-serif;color:#000;background:#fff}.label{box-sizing:border-box;width:${w}mm;height:${h}mm;padding:2mm;overflow:hidden;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:${(base * 0.2).toFixed(1)}mm;break-after:page;page-break-after:always}.label:last-child{break-after:auto;page-break-after:auto}.label div{max-width:100%;line-height:1.1;overflow-wrap:break-word}.customer{font-size:${base}mm;font-weight:800}.packages{font-size:${(base * 0.85).toFixed(1)}mm;font-weight:700}.info{font-size:${(base * 0.6).toFixed(1)}mm}</style></head><body>${labels
    .map((lines) => `<div class="label">${lines.map((l) => `<div class="${l.kind}">${esc(l.text)}</div>`).join("")}</div>`)
    .join("")}</body></html>`;
}
