/**
 * Scarico ordini B2B verso Danea Easyfatt («Scarica ordini da e-commerce»).
 * Modulo puro: validazione e generazione del tracciato Easyfatt-XML
 * (EasyfattDocuments, DocumentType «C» = ordine cliente), nessun accesso al DB.
 *
 * Regole:
 * - CustomerCode = codice cliente Danea dell'anagrafica collegata, mai inventato.
 * - Code riga = codice articolo Danea del VENDITORE (collegamento B2B).
 * - Quantità e U.M. come ordinate: nessuna conversione.
 * - Price solo se U.M. della riga = U.M. del prezzo e prezzo valido (> 0);
 *   altrimenti il campo viene omesso (mai 0) e il prezzo indicativo va in nota.
 * - Number = numerazione progressiva per fornitore (danea_number), assegnata
 *   una sola volta prima dello scarico: clienti diversi non collidono. Ordini
 *   già scaricati senza danea_number usano la parte numerica dell'ORD
 *   (compatibilità); il numero completo resta in InternalComment.
 * - Notes riga: al primo scarico inizia sempre con quello che ha ordinato il
 *   cliente in forma breve («<quantità> <U.M. del cliente>», es. 10 pz), poi le
 *   note già esistenti. Nei riscarichi nessun prefisso, XML come prima.
 * - Ordine righe <Rows>: al primo scarico alfabetico per descrizione (italiano,
 *   maiuscole/minuscole ignorate), a parità per codice. Nei riscarichi le righe
 *   restano nell'ordine con cui erano state inviate.
 * - Date del documento = giorno di consegna; se manca, la data di invio dell'ordine.
 *   Nelle note «Consegna richiesta: …» e «Ordine ricevuto il …». Riscarichi nel
 *   formato storico: Date = data di invio e note come prima.
 * - Filtri di Danea (firstdate/lastdate/firstnum/lastnum) applicati; il filtro
 *   per date usa sempre la data di invio, così le consegne future non restano fuori.
 * - Destinazione: se il locale del cliente è abbinato a una destinazione Danea
 *   del fornitore, il documento porta DeliveryName/Address/Postcode/City/Province
 *   copiati dalla scheda senza ritocchi; per la sede nessun Delivery*. Locale non
 *   abbinato: l'ordine esce lo stesso, con il luogo solo nelle note. Il blocco è
 *   scelto dal database e fotografato al primo scarico: i riscarichi lo riusano.
 */

import { daneaCustomerNote, PRODUCT_NOTE_MAX } from "./product-notes";

export type DaneaOrderCustomer = {
  code: string | null;
  name: string | null;
  address: string | null;
  postcode: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
  fiscal_code: string | null;
  vat_code: string | null;
  email: string | null;
  phone: string | null;
  sdi_code: string | null;
  pec: string | null;
  archive_ok: boolean;
};

export type DaneaOrderLine = {
  item_id: string;
  seller_code: string | null;
  description: string | null;
  quantity: number | string | null;
  unit: string | null;
  price: number | string | null;
  price_unit: string | null;
  vat_code: string | null;
  vat_perc: number | string | null;
  notes: string | null;
  /** Riga lavorata in Preparazione: `quantity`/`unit` sono il preparato, qui resta l'ordinato dal cliente. */
  ordered_quantity?: number | string | null;
  ordered_unit?: string | null;
  /** Riga «Aggiunto» in Preparazione: non è una riga dell'ordine del cliente. */
  added?: boolean;
  /** Prezzo registrato allo scarico (listino in vigore): se presente sostituisce `price`. */
  export_price?: DaneaExportPrice | null;
};

export type DaneaExportReason =
  | "rapporto_non_attivo"
  | "listino_non_assegnato"
  | "prezzo_mancante"
  | "um_diversa"
  | "articolo_mancante";

export type DaneaExportPrice = {
  item_id: string;
  price: number | string | null;
  price_unit_code: string | null;
  list_price: number | string | null;
  reason: DaneaExportReason | null;
  customer_price: number | string | null;
  customer_price_unit_code: string | null;
};

/**
 * Blocco di consegna deciso dal database (_danea_order_delivery):
 * «destinazione» = campi Delivery* da scrivere; «sede» = nessun Delivery*;
 * «da_abbinare» = locale del cliente non abbinato, solo nota («place» = locale del cliente).
 */
export type DaneaOrderDelivery = {
  status: "destinazione" | "sede" | "da_abbinare";
  destination_id?: string | null;
  name?: string | null;
  address?: string | null;
  postcode?: string | null;
  city?: string | null;
  province?: string | null;
  place?: string | null;
};

export type DaneaOrderCandidate = {
  order_id: string;
  number: string | null;
  /** Numero Danea per fornitore; null solo per ordini storici (fallback all'ORD). */
  danea_number?: number | null;
  /** Già scaricato in precedenza dalla stessa postazione (riscarico richiesto da Danea). */
  already_exported?: boolean;
  /** false = scaricato con la regola unica delle righe: il riscarico senza modifiche resta nel formato del primo scarico. */
  legacy_format?: boolean | null;
  /** Ultimo scarico (file o automatico) e stato rispetto al contenuto attuale: solo per i riepiloghi. */
  downloaded_at?: string | null;
  download_kind?: "file" | "automatico" | null;
  downloaded_by?: string | null;
  needs_redownload?: boolean;
  /** Preparazione iniziata e non conclusa («DA COMPLETARE»). */
  incomplete?: boolean;
  archive_id?: string | null;
  sent_at: string | null;
  order_date: string | null;
  delivery_date: string | null;
  delivery_time_from: string | null;
  delivery_time_to: string | null;
  delivery_address_text: string | null;
  /** Assente o null: ordine senza locale oppure scaricato prima dei campi Delivery*. */
  delivery?: DaneaOrderDelivery | null;
  notes: string | null;
  buyer_name: string | null;
  customer: DaneaOrderCustomer | null;
  lines: DaneaOrderLine[];
};

export type DaneaOrderIssue = { order_id: string; number: string | null; reasons: string[] };

const toNum = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const sameUnit = (a: string | null, b: string | null) =>
  Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());

/** Numero d'ordine per Danea: solo cifre (ORD-2026-00004 → 4). */
export function daneaOrderNumber(number: string | null): number | null {
  const m = number?.match(/(\d+)\s*$/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Numero <Number> del documento: numerazione per fornitore, fallback storico all'ORD. */
export function daneaDocumentNumber(order: Pick<DaneaOrderCandidate, "number" | "danea_number">): number | null {
  const n = order.danea_number;
  if (n !== null && n !== undefined && Number.isSafeInteger(n) && n > 0) return n;
  return daneaOrderNumber(order.number);
}

export type DaneaRequestFilter = {
  firstDate: string | null;
  lastDate: string | null;
  firstNum: number | null;
  lastNum: number | null;
};

const isoDate = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const posInt = (v: string | null) => {
  if (!v || !/^\d{1,9}$/.test(v.trim())) return null;
  return Number(v.trim());
};

/** Parametri che Danea accoda all'URL; valori non validi vengono ignorati. */
export function parseDaneaRequestFilter(params: URLSearchParams): DaneaRequestFilter {
  return {
    firstDate: isoDate(params.get("firstdate")),
    lastDate: isoDate(params.get("lastdate")),
    firstNum: posInt(params.get("firstnum")),
    lastNum: posInt(params.get("lastnum")),
  };
}

/** Danea ha chiesto esplicitamente un intervallo di numeri. */
export const filterHasNumberRange = (f: DaneaRequestFilter) => f.firstNum !== null || f.lastNum !== null;

export function matchesDaneaFilter(order: DaneaOrderCandidate, f: DaneaRequestFilter): boolean {
  const d = order.order_date;
  if (f.firstDate && (!d || d < f.firstDate)) return false;
  if (f.lastDate && (!d || d > f.lastDate)) return false;
  if (filterHasNumberRange(f)) {
    const n = daneaDocumentNumber(order);
    if (n === null) return false;
    if (f.firstNum !== null && n < f.firstNum) return false;
    if (f.lastNum !== null && n > f.lastNum) return false;
  }
  return true;
}

/** Messaggi diagnostici comprensibili: l'ordine NON esce se ce n'è almeno uno. */
export function validateDaneaOrder(order: DaneaOrderCandidate): string[] {
  const reasons: string[] = [];
  if (!order.customer) {
    reasons.push("Cliente non collegato a un'anagrafica cliente: collegare il cliente prima dello scarico");
  } else {
    if (!order.customer.code) reasons.push("Codice cliente Danea mancante nell'anagrafica cliente");
    if (!order.customer.archive_ok) {
      reasons.push("L'anagrafica cliente appartiene a un archivio Danea diverso da quello della postazione");
    }
  }
  if (daneaDocumentNumber(order) === null) reasons.push("Numero ordine non valido per Danea");
  if (!order.lines.length) reasons.push("Ordine senza righe");
  for (const line of order.lines) {
    const label = line.description ?? "riga senza descrizione";
    if (!line.seller_code) reasons.push(`Codice articolo Danea mancante: ${label}`);
    const q = toNum(line.quantity);
    if (q === null || q <= 0) reasons.push(`Quantità non valida: ${label}`);
    if (!line.unit) reasons.push(`U.M. mancante: ${label}`);
  }
  return reasons;
}

export type LinePriceDecision = { price: number | null; note: string | null; unit?: string | null };

const euro = (n: number) =>
  n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** Prezzo da inviare a Danea: mai convertito, mai trasformato in zero. */
export function daneaLinePrice(line: Pick<DaneaOrderLine, "price" | "price_unit" | "unit">): LinePriceDecision {
  const p = toNum(line.price);
  if (p === null || p <= 0) return { price: null, note: "Prezzo su richiesta" };
  if (sameUnit(line.unit, line.price_unit)) return { price: p, note: null };
  const pu = line.price_unit ? `/${line.price_unit}` : "";
  return { price: null, note: `Prezzo indicativo ${euro(p)} €${pu} – da pesare` };
}

/**
 * Prezzo da listino registrato allo scarico: già scelto dal database
 * (listino del cliente, stesso archivio, U.M. verificata). Mai 0, mai un altro listino.
 */
export function daneaExportLineDecision(
  ep: DaneaExportPrice,
  ordered?: { quantity: number | string | null; unit: string | null; reexport?: boolean },
): LinePriceDecision {
  const p = toNum(ep.price);
  const notes: string[] = [];
  let price: number | null = null;
  let unit: string | null | undefined;
  const lpNew = toNum(ep.list_price);
  // U.M. del prezzo: quella del listino; se manca, quella fotografata sulla riga d'ordine del cliente.
  const puNew = ep.price_unit_code?.trim() || ep.customer_price_unit_code?.trim() || null;
  const firstExport = ep.reason === "um_diversa" && ordered && !ordered.reexport && lpNew !== null && lpNew > 0 && puNew;
  if (firstExport && sameUnit(ordered.unit, puNew)) {
    // Stessa U.M.: riga normale col prezzo del listino.
    price = lpNew;
  } else if (firstExport) {
    // U.M. del cliente diversa: prezzo e U.M. del listino, quantità invariata.
    price = lpNew;
    unit = puNew;
  } else if (ep.reason === null && p !== null && p > 0) {
    price = p;
  } else if (ep.reason === "rapporto_non_attivo") {
    notes.push("Prezzo da verificare");
  } else if (ep.reason === "um_diversa") {
    const lp = toNum(ep.list_price);
    const pu = ep.price_unit_code ? `/${ep.price_unit_code}` : "";
    notes.push(lp !== null && lp > 0 ? `U.M. prezzo diversa – da pesare (listino ${euro(lp)} €${pu})` : "U.M. prezzo diversa – da pesare");
  } else {
    notes.push("Prezzo su richiesta");
  }
  const cp = toNum(ep.customer_price);
  if (cp !== null && cp > 0 && (price === null || Math.abs(cp - price) > 1e-9)) {
    const cu = ep.customer_price_unit_code ? `/${ep.customer_price_unit_code}` : "";
    notes.push(`Prezzo visto dal cliente all'ordine ${euro(cp)} €${cu}`);
  }
  return { price, note: notes.length ? notes.join(" – ") : null, ...(unit ? { unit } : {}) };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const el = (tag: string, value: string | number | null | undefined, indent: string) =>
  value === null || value === undefined || value === "" ? "" : `${indent}<${tag}>${escapeXml(String(value))}</${tag}>\n`;

const fmtNum = (n: number) => String(Number(n.toFixed(6)));

const itCollator = new Intl.Collator("it", { sensitivity: "base" });

/**
 * Ordine di scrittura delle righe: alfabetico per descrizione (italiano,
 * maiuscole/minuscole ignorate), a parità per codice articolo.
 * Vale solo per il primo scarico: nei riscarichi le righe restano nell'ordine
 * con cui erano state inviate.
 */
export function daneaSortedLines(lines: DaneaOrderLine[]): DaneaOrderLine[] {
  return [...lines].sort((a, b) => {
    const byDescription = itCollator.compare(a.description ?? "", b.description ?? "");
    if (byDescription !== 0) return byDescription;
    return itCollator.compare(a.seller_code ?? "", b.seller_code ?? "");
  });
}

/**
 * Prefisso di ogni riga al primo scarico: quello che ha ordinato il cliente,
 * in forma breve «<quantità> <U.M. scelta dal cliente>» (es. 10 pz, 1 cassa).
 * Nessuna conversione, nessuna U.M. del listino: solo la riga d'ordine.
 */
export function daneaOrderedNote(line: Pick<DaneaOrderLine, "quantity" | "unit">): string | null {
  const q = toNum(line.quantity);
  const unit = line.unit?.trim();
  if (q === null || q <= 0 || !unit) return null;
  return `${fmtNum(q)} ${unit}`;
}

/**
 * Prefisso di una riga con la regola unica: riga aggiunta dal fornitore, riga lavorata
 * («ordinato 9 kg» accanto alla quantità preparata) oppure riga non toccata (forma breve di sempre).
 */
export function daneaPreparedNote(
  line: Pick<DaneaOrderLine, "quantity" | "unit" | "ordered_quantity" | "ordered_unit" | "added">,
): string | null {
  if (line.added) return "Aggiunto in preparazione";
  const q = toNum(line.ordered_quantity);
  if (q === null) return daneaOrderedNote(line);
  const unit = line.ordered_unit?.trim();
  return q > 0 && unit ? `ordinato ${fmtNum(q)} ${unit}` : null;
}

/** Riscarico nel formato storico: righe nell'ordine d'invio, nessun prefisso. */
const isLegacyReexport = (order: Pick<DaneaOrderCandidate, "already_exported" | "legacy_format">) =>
  order.already_exported === true && order.legacy_format !== false;

const itDay = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

/** Data del documento: giorno di consegna, altrimenti data di invio. Nei riscarichi storici resta la data di invio. */
export function daneaDocumentDate(
  order: Pick<DaneaOrderCandidate, "order_date" | "delivery_date" | "already_exported" | "legacy_format">,
): string | null {
  if (isLegacyReexport(order)) return order.order_date;
  return order.delivery_date && /^\d{4}-\d{2}-\d{2}$/.test(order.delivery_date) ? order.delivery_date : order.order_date;
}

function footNotes(order: DaneaOrderCandidate): string | null {
  const parts: string[] = [];
  if (order.delivery_date) {
    const [y, m, d] = order.delivery_date.split("-");
    const time =
      order.delivery_time_from || order.delivery_time_to
        ? ` ${(order.delivery_time_from ?? "").slice(0, 5)}–${(order.delivery_time_to ?? "").slice(0, 5)}`
        : "";
    parts.push(`Consegna richiesta: ${d}/${m}/${y}${time}`);
  }
  // Il documento porta il giorno di consegna: la data in cui l'ordine è arrivato resta leggibile nelle note.
  if (!isLegacyReexport(order) && order.order_date && /^\d{4}-\d{2}-\d{2}$/.test(order.order_date)) {
    parts.push(`Ordine ricevuto il ${itDay(order.order_date)}`);
  }
  if (order.delivery_address_text) parts.push(`Luogo di consegna: ${order.delivery_address_text}`);
  // Locale non abbinato e nessun testo sull'ordine: il luogo resta almeno nelle note.
  else if (order.delivery?.status === "da_abbinare" && order.delivery.place) {
    parts.push(`Luogo di consegna: ${order.delivery.place}`);
  }
  if (order.notes) parts.push(`Note cliente: ${order.notes}`);
  return parts.length ? parts.join(" — ") : null;
}

export type DaneaDeliveryFields = {
  name: string | null;
  address: string | null;
  postcode: string | null;
  city: string | null;
  province: string | null;
};

/** Campi Delivery* da scrivere: solo per una destinazione abbinata, mai per la sede o per un locale da abbinare. */
export function daneaDeliveryFields(order: Pick<DaneaOrderCandidate, "delivery">): DaneaDeliveryFields | null {
  const d = order.delivery;
  if (!d || d.status !== "destinazione") return null;
  return {
    name: d.name ?? null,
    address: d.address ?? null,
    postcode: d.postcode ?? null,
    city: d.city ?? null,
    province: d.province ?? null,
  };
}

/** Avviso per lo storico: ordini usciti con il locale solo nelle note. Non blocca lo scarico. */
export function daneaDeliveryWarnings(candidates: DaneaOrderCandidate[], orderIds: string[]): string[] {
  const wanted = new Set(orderIds);
  return candidates
    .filter((o) => wanted.has(o.order_id) && o.delivery?.status === "da_abbinare")
    .map((o) => {
      const place = o.delivery_address_text ?? o.delivery?.place ?? null;
      return `Locale da abbinare: ${o.number ?? o.order_id}${place ? ` · ${place}` : ""} (uscito con il luogo solo nelle note)`;
    });
}

/** Blocco di consegna scritto nel file, per ordine: registrato allo scarico e riusato nei riscarichi. */
export function daneaDeliverySnapshot(
  candidates: DaneaOrderCandidate[],
  orderIds: string[],
): Record<string, DaneaOrderDelivery> {
  const wanted = new Set(orderIds);
  const out: Record<string, DaneaOrderDelivery> = {};
  for (const o of candidates) {
    if (wanted.has(o.order_id) && o.delivery) out[o.order_id] = o.delivery;
  }
  return out;
}

function documentXml(order: DaneaOrderCandidate): string {
  const c = order.customer!;
  const i = "      ";
  let x = "    <Document>\n";
  x += el("CustomerCode", c.code, i);
  x += el("CustomerName", c.name ?? order.buyer_name, i);
  x += el("CustomerAddress", c.address, i);
  x += el("CustomerPostcode", c.postcode, i);
  x += el("CustomerCity", c.city, i);
  x += el("CustomerProvince", c.province, i);
  x += el("CustomerCountry", c.country, i);
  x += el("CustomerFiscalCode", c.fiscal_code, i);
  x += el("CustomerVatCode", c.vat_code, i);
  x += el("CustomerTel", c.phone, i);
  x += el("CustomerEmail", c.email, i);
  x += el("CustomerPec", c.pec, i);
  x += el("CustomerEInvoiceDestCode", c.sdi_code, i);
  const delivery = daneaDeliveryFields(order);
  if (delivery) {
    x += el("DeliveryName", delivery.name, i);
    x += el("DeliveryAddress", delivery.address, i);
    x += el("DeliveryPostcode", delivery.postcode, i);
    x += el("DeliveryCity", delivery.city, i);
    x += el("DeliveryProvince", delivery.province, i);
  }
  x += el("DocumentType", "C", i);
  x += el("Date", daneaDocumentDate(order), i);
  x += el("Number", daneaDocumentNumber(order), i);
  x += el("InternalComment", `Ordine Trevi Fruit ${order.number ?? order.order_id}`, i);
  x += el("FootNotes", footNotes(order), i);
  x += `${i}<Rows>\n`;
  const r = "          ";
  // Riscarichi: ordine righe invariato; primo scarico: righe in ordine alfabetico.
  const legacy = isLegacyReexport(order);
  const rows = legacy ? order.lines : daneaSortedLines(order.lines);
  for (const line of rows) {
    const decision = line.export_price
      ? daneaExportLineDecision(line.export_price, { quantity: line.quantity, unit: line.unit, reexport: legacy })
      : daneaLinePrice(line);
    // Riscarichi: nessun prefisso, l'XML resta identico a quello già inviato.
    const ordered = legacy ? null : daneaPreparedNote(line);
    // Nota del cliente: al massimo 120 caratteri con «…» (intera in Hub). Regola uguale per primo scarico e riscarichi,
    // così l'XML di un ordine resta sempre identico a quello già inviato.
    const notes = [ordered, daneaCustomerNote(line.notes).text, decision.note].filter(Boolean).join(" – ");
    x += "        <Row>\n";
    x += el("Code", line.seller_code, r);
    x += el("Description", line.description, r);
    x += el("Qty", fmtNum(toNum(line.quantity)!), r);
    x += el("Um", decision.unit ?? line.unit, r);
    if (decision.price !== null) x += el("Price", fmtNum(decision.price), r);
    x += el("VatCode", line.vat_code, r);
    x += el("Notes", notes || null, r);
    x += "        </Row>\n";
  }
  x += `${i}</Rows>\n`;
  x += "    </Document>\n";
  return x;
}

/**
 * Segnalazioni per lo storico degli scarichi: note del cliente accorciate a 120 caratteri nell'XML.
 * Una riga per ordine, con i codici degli articoli interessati; nessuna nota viene modificata in Hub.
 */
export function daneaTruncatedNoteWarnings(candidates: DaneaOrderCandidate[], orderIds: string[]): string[] {
  const wanted = new Set(orderIds);
  const out: string[] = [];
  for (const order of candidates) {
    if (!wanted.has(order.order_id)) continue;
    const codes = order.lines
      .filter((line) => daneaCustomerNote(line.notes).truncated)
      .map((line) => line.seller_code ?? line.description ?? "riga");
    if (codes.length) {
      out.push(`Nota del cliente abbreviata a ${PRODUCT_NOTE_MAX} caratteri nello scarico (intera in Hub): ${order.number ?? order.order_id} · ${codes.join(", ")}`);
    }
  }
  return out;
}

export type DaneaOrdersBuild = {
  xml: string;
  exportedIds: string[];
  excluded: DaneaOrderIssue[];
};

/** Validazione + XML. Gli ordini con errori restano fuori e in diagnostica. */
export function buildDaneaOrdersXml(
  companyName: string | null,
  candidates: DaneaOrderCandidate[],
): DaneaOrdersBuild {
  const excluded: DaneaOrderIssue[] = [];
  const valid: DaneaOrderCandidate[] = [];
  for (const order of candidates) {
    const reasons = validateDaneaOrder(order);
    if (reasons.length) excluded.push({ order_id: order.order_id, number: order.number, reasons });
    else valid.push(order);
  }
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<EasyfattDocuments AppVersion="2" Creator="Trevi Fruit">\n';
  if (companyName) xml += `  <Company>\n${el("Name", companyName, "    ")}  </Company>\n`;
  xml += "  <Documents>\n";
  for (const order of valid) xml += documentXml(order);
  xml += "  </Documents>\n</EasyfattDocuments>\n";
  return { xml, exportedIds: valid.map((o) => o.order_id), excluded };
}
