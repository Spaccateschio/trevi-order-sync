import { z } from "zod";

/** Contratto Trevi Incassi → Hub, evento contabilita_cliente. Campi mancanti o non previsti → 400. */
const num = z.number().finite();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ts = z.string().datetime({ offset: true });
const code = z.string().trim().min(1).max(60);
const id = z.string().trim().min(1).max(120);

const Documento = z.object({
  documento_id: id, customer_code: code,
  tipo: z.enum(["D", "I"]),
  sottotipo: z.enum(["ddt", "fattura_giornaliera", "fattura_riepilogativa", "nota_credito"]),
  numero: z.string().max(60), anno: z.number().int(), data: day,
  totale: num, importo_incasso: num, pagato: num, residuo: num, abbuono: num, rettifiche: num,
  stato_pagamento: z.enum(["pagato", "fine_mese", "da_pagare", "parziale"]),
  scadenza: day.nullable(), scadenza_stato: z.string().max(40).nullable(),
  fattura: z.object({ id, numero: z.string().max(60), anno: z.number().int(), data: day }).strict().nullable(),
  destinazione: z.object({ id, nome: z.string().max(200), indirizzo: z.string().max(400).nullable() }).strict().nullable(),
  annullato: z.boolean(),
  ha_pdf: z.boolean().optional(),
}).strict();

const Pagamento = z.object({
  pagamento_id: id, customer_code: code, luogo_id: z.string().max(120).nullable(), data: ts, importo: num,
  metodo: z.enum(["contanti", "bonifico", "carta", "assegno"]),
  documento: z.object({ id, tipo: z.string().max(10), numero: z.string().max(60), anno: z.number().int(), data: day }).strict().nullable(),
}).strict();

const Saldo = z.object({
  saldo_id: id, customer_code: code, luogo_id: z.string().max(120).nullable(), luogo_nome: z.string().max(200).nullable(),
  totale: z.boolean(), saldo: num, credito: num, aggiornato_at: ts,
}).strict();

const lists = <D, P, S>(d: z.ZodType<D>, p: z.ZodType<P>, s: z.ZodType<S>) => ({
  documenti: z.array(d).max(5000), pagamenti: z.array(p).max(5000), saldi: z.array(s).max(1000),
});
const head = { evento: z.literal("contabilita_cliente"), customer_code: code, versione: z.string().trim().min(1).max(128) };

const Full = z.object({ ...head, sostituzione: z.literal(true), ...lists(Documento, Pagamento, Saldo) }).strict();
const Diff = z.object({
  ...head, sostituzione: z.literal(false),
  ...lists(Documento.partial().required({ documento_id: true }).strict(), Pagamento.partial().required({ pagamento_id: true }).strict(), Saldo.partial().required({ saldo_id: true }).strict()),
}).strict();

export const ContabilitaEvent = z.discriminatedUnion("sostituzione", [Full, Diff]).superRefine((ev, ctx) => {
  const top = ev.customer_code.trim().toLowerCase();
  (["documenti", "pagamenti", "saldi"] as const).forEach((k) => {
    const seen = new Set<string>();
    ev[k].forEach((row, i) => {
      const r = row as Record<string, unknown>;
      const c = r["customer_code"];
      if (typeof c === "string" && c.trim().toLowerCase() !== top) ctx.addIssue({ code: "custom", path: [k, i, "customer_code"], message: "diverso dal cliente dell'evento" });
      const key = String(r[k === "documenti" ? "documento_id" : k === "pagamenti" ? "pagamento_id" : "saldo_id"]);
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: [k, i], message: "chiave ripetuta" });
      seen.add(key);
    });
  });
});
export type ContabilitaEventT = z.infer<typeof ContabilitaEvent>;

export function isContabilitaEvent(raw: unknown): boolean {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw) && (raw as Record<string, unknown>)["evento"] === "contabilita_cliente";
}

export function parseContabilita(raw: unknown): { ok: true; data: ContabilitaEventT } | { ok: false; details: string[] } {
  const r = ContabilitaEvent.safeParse(raw);
  return r.success ? { ok: true, data: r.data } : { ok: false, details: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
}
