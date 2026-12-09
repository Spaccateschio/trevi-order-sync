/**
 * Modelli comunicazioni: regole pure (nessuna lettura, scrittura o invio).
 * «Non pagato» riusa isOpen di contabilita-view: residuo e stato arrivano già calcolati da Trevi Incassi.
 */
import { isOpen, type ContabDoc } from "@/lib/incassi/contabilita-view";
import { shareHref, shareRecipientError } from "@/lib/order-sharing";

export type CommChannel = "email" | "lettera" | "whatsapp" | "app";
export const COMM_CHANNELS: { value: CommChannel; label: string; group: string }[] = [
  { value: "email", label: "E-mail", group: "E-mail" },
  { value: "lettera", label: "Lettera", group: "Lettere" },
  { value: "whatsapp", label: "WhatsApp", group: "WhatsApp" },
  { value: "app", label: "Avviso in app", group: "Avviso in app" },
];
export const channelLabel = (c: CommChannel) => COMM_CHANNELS.find((x) => x.value === c)?.label ?? c;
/** L'oggetto (titolo per l'avviso in app) non esiste nei messaggi WhatsApp. */
export const channelHasSubject = (c: CommChannel) => c !== "whatsapp";

export type CommTemplate = { id: string; channel: CommChannel; name: string; subject: string; body: string };

export type CommParty = { name: string; address?: string | null; phone?: string | null; email?: string | null; vat?: string | null };
export type CommContext = {
  sender: CommParty & { iban?: string | null };
  recipient: CommParty & { contact?: string | null; paymentTerms?: string | null };
  /** Giorno dell'invio, AAAA-MM-GG. */
  date: string;
  documents: ContabDoc[];
  saldo: number | null;
  credito?: number | null;
  updatedAt?: string | null;
};

export const PLACEHOLDER_GROUPS: { group: string; items: string[] }[] = [
  { group: "Destinatario", items: ["Dest. - Denominazione", "Dest. - Indirizzo", "Dest. - Referente", "Dest. - Partita IVA", "Dest. - Termini di pagamento"] },
  { group: "Mittente", items: ["Mitt. - Denominazione", "Mitt. - Indirizzo", "Mitt. - Telefono", "Mitt. - Email", "Mitt. - Partita IVA", "Mitt. - IBAN"] },
  { group: "Pagamenti", items: ["Elenco Pagamenti", "Totale Pagamenti", "Saldo", "Credito", "Numero documento", "Scadenza", "Dati aggiornati al"] },
  { group: "Generali", items: ["Data"] },
];
export const PLACEHOLDERS = PLACEHOLDER_GROUPS.flatMap((g) => g.items);

// Formato tedesco: stessi segni dell’italiano ma con il punto delle migliaia anche a quattro cifre (1.840,60 €).
const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
export const formatEuro = (n: number) => euro.format(n).replace(/\u00a0/g, " ");
export function formatDay(d: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

/** Documenti non pagati, dal più vecchio. */
export function unpaidDocuments(docs: ContabDoc[]): ContabDoc[] {
  return docs.filter(isOpen).sort((a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999"));
}
export const unpaidTotal = (docs: ContabDoc[]) => unpaidDocuments(docs).reduce((sum, d) => sum + (d.residuo ?? 0), 0);

function docName(d: ContabDoc) {
  const kind = d.tipo === "I" ? (d.sottotipo === "nota_credito" ? "Nota di credito" : "Fattura") : "DDT";
  return `${kind} ${d.numero ?? "s.n."}`;
}
function docLine(d: ContabDoc) {
  const parts = [docName(d)];
  const data = formatDay(d.data);
  if (data) parts.push(`del ${data}`);
  parts.push(formatDay(d.scadenza) ? `scadenza ${formatDay(d.scadenza)}` : "scadenza non indicata");
  parts.push(formatEuro(d.residuo ?? 0));
  return parts.join(" – ");
}

export type DueState = "scaduto" | "in_scadenza" | "da_pagare" | "nessuno";
/** Giorni entro cui un documento è «in scadenza»: valore dell'anteprima, da confermare prima del collegamento. */
export const DUE_SOON_DAYS = 7;
/** Stato dei pagamenti di un cliente: solo i documenti con data di scadenza possono risultare scaduti o in scadenza. */
export function dueState(docs: ContabDoc[], today: string): DueState {
  const open = unpaidDocuments(docs);
  if (open.length === 0) return "nessuno";
  const limit = new Date(`${today}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + DUE_SOON_DAYS);
  const soon = limit.toISOString().slice(0, 10);
  if (open.some((d) => d.scadenza && d.scadenza.slice(0, 10) < today)) return "scaduto";
  if (open.some((d) => d.scadenza && d.scadenza.slice(0, 10) <= soon)) return "in_scadenza";
  return "da_pagare";
}

const clean = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

/** Valore di un segnaposto; null quando il dato manca (mai un valore inventato). */
export function placeholderValue(name: string, ctx: CommContext, channel: CommChannel): string | null {
  const open = unpaidDocuments(ctx.documents);
  const oldest = open[0];
  switch (name) {
    case "Dest. - Denominazione": return clean(ctx.recipient.name);
    case "Dest. - Indirizzo": return clean(ctx.recipient.address);
    case "Dest. - Referente": return clean(ctx.recipient.contact);
    case "Dest. - Partita IVA": return clean(ctx.recipient.vat);
    case "Dest. - Termini di pagamento": return clean(ctx.recipient.paymentTerms);
    case "Mitt. - Denominazione": return clean(ctx.sender.name);
    case "Mitt. - Indirizzo": return clean(ctx.sender.address);
    case "Mitt. - Telefono": return clean(ctx.sender.phone);
    case "Mitt. - Email": return clean(ctx.sender.email);
    case "Mitt. - Partita IVA": return clean(ctx.sender.vat);
    case "Mitt. - IBAN": return clean(ctx.sender.iban);
    case "Data": return formatDay(ctx.date);
    case "Elenco Pagamenti": return open.length ? open.map((d) => (channel === "whatsapp" ? `• ${docLine(d)}` : `- ${docLine(d)}`)).join("\n") : null;
    case "Totale Pagamenti": return open.length ? formatEuro(unpaidTotal(ctx.documents)) : null;
    case "Saldo": return typeof ctx.saldo === "number" ? formatEuro(ctx.saldo) : null;
    case "Credito": return typeof ctx.credito === "number" ? formatEuro(ctx.credito) : null;
    // Regola approvata: il documento non pagato più vecchio.
    case "Numero documento": return oldest ? docName(oldest) : null;
    case "Scadenza": return formatDay(oldest?.scadenza);
    case "Dati aggiornati al": return formatDay(ctx.updatedAt);
    default: return null;
  }
}

export type RenderedText = { text: string; missing: string[] };
/** Sostituisce i segnaposto noti; quelli senza dato restano tra parentesi quadre e vengono segnalati. */
export function renderText(source: string, ctx: CommContext, channel: CommChannel): RenderedText {
  const missing: string[] = [];
  const text = source.replace(/\[([^\[\]\n]+)\]/g, (whole, raw: string) => {
    const name = raw.trim();
    if (!PLACEHOLDERS.includes(name)) return whole;
    const value = placeholderValue(name, ctx, channel);
    if (value === null) { if (!missing.includes(name)) missing.push(name); return `[${name}]`; }
    return value;
  });
  return { text, missing };
}
export function renderTemplate(t: Pick<CommTemplate, "channel" | "subject" | "body">, ctx: CommContext) {
  const subject = channelHasSubject(t.channel) ? renderText(t.subject, ctx, t.channel) : { text: "", missing: [] };
  const body = renderText(t.body, ctx, t.channel);
  return { subject: subject.text, body: body.text, missing: [...new Set([...subject.missing, ...body.missing])] };
}

/** Inserisce il segnaposto nel punto del cursore. */
export function insertPlaceholder(text: string, name: string, start: number, end: number) {
  const token = `[${name}]`;
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  return { text: text.slice(0, s) + token + text.slice(e), cursor: s + token.length };
}

export type CommContacts = { email?: string | null; phone?: string | null; linked?: boolean };
/** Recapito usato per il canale; null con il motivo quando manca. */
export function channelContact(channel: CommChannel, c: CommContacts): { value: string | null; problem: string | null } {
  if (channel === "email") {
    const v = clean(c.email);
    return v && !shareRecipientError("email", v) ? { value: v, problem: null } : { value: null, problem: "Manca l'indirizzo e-mail" };
  }
  if (channel === "whatsapp") {
    const v = clean(c.phone);
    if (!v) return { value: null, problem: "Manca il numero di telefono" };
    return shareRecipientError("whatsapp", v) || !v.startsWith("+") ? { value: null, problem: "Numero senza prefisso internazionale" } : { value: v, problem: null };
  }
  if (channel === "app") return c.linked === false ? { value: null, problem: "Cliente non collegato all'app" } : { value: "Campanella dell'app", problem: null };
  return { value: "PDF da stampare", problem: null };
}
/** Link che apre WhatsApp con il testo già scritto: nessuna API, l'invio lo fa la persona. */
export const whatsappLink = (phone: string, text: string) => shareHref("whatsapp", phone, null, text);
