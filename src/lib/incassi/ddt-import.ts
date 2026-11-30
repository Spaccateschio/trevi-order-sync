import { z } from "zod";
import { IncassiDocumentBody, IncassiLineSchema } from "@/lib/incassi/incassi-document-schema";

export const INCASSI_DDT_ENDPOINT = "https://trevi-incassi.lovable.app/api/public/hub/ddt-senza-ordine";
export const INCASSI_DDT_TIME_ZONE = "Europe/Rome";

export type DdtPeriodKey = "oggi" | "ieri" | "settimana_corrente" | "settimana_scorsa" | "ultimi_7_giorni" | "personalizzato";
export type DdtPeriod = { dal: string; al: string };

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data non valida");
const dayNumber = (value: string) => Date.parse(`${value}T00:00:00.000Z`) / 86_400_000;

export const ddtPeriodSchema = z.object({ dal: dateOnly, al: dateOnly }).strict().superRefine((period, ctx) => {
  const days = dayNumber(period.al) - dayNumber(period.dal);
  if (days < 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La data iniziale deve precedere quella finale" });
  if (days > 30) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Il periodo non può superare 31 giorni" });
});

function romeDate(now: Date): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: INCASSI_DDT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDays(value: string, amount: number): string {
  return new Date((dayNumber(value) + amount) * 86_400_000).toISOString().slice(0, 10);
}

/** Periodi calcolati sul calendario di Roma; la settimana inizia sempre di lunedì. */
export function resolveDdtPeriod(key: Exclude<DdtPeriodKey, "personalizzato">, now = new Date()): DdtPeriod {
  const today = romeDate(now);
  if (key === "oggi") return { dal: today, al: today };
  if (key === "ieri") return { dal: addDays(today, -1), al: addDays(today, -1) };
  if (key === "ultimi_7_giorni") return { dal: addDays(today, -6), al: today };
  const weekday = new Date(`${today}T12:00:00.000Z`).getUTCDay();
  const monday = addDays(today, -((weekday + 6) % 7));
  if (key === "settimana_corrente") return { dal: monday, al: today };
  return { dal: addDays(monday, -7), al: addDays(monday, -1) };
}

export function validateCustomDdtPeriod(dal: string, al: string): string | null {
  const parsed = ddtPeriodSchema.safeParse({ dal, al });
  return parsed.success ? null : parsed.error.issues[0]?.message ?? "Periodo non valido";
}

export const PulledDdtResponse = z.object({
  documenti: z.array(IncassiDocumentBody.extend({
    doc_type: z.literal("ddt"),
    doc_number: z.string().max(60),
    doc_date: dateOnly,
    customer_code: z.string().trim().min(1).max(60),
    notes: z.string().max(4000),
    lines: z.array(IncassiLineSchema).max(500),
  })).max(1000),
}).strict();

export type PulledDdt = z.infer<typeof PulledDdtResponse>["documenti"][number];

const normalizedCode = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/** Solo i codici con relazione attiva possono proseguire verso il salvataggio. */
export function partitionLinkedDdtDocuments<T extends { customer_code: string | null | undefined }>(
  documents: readonly T[],
  linkedCodes: ReadonlySet<string>,
): { linked: T[]; unlinked: number } {
  const normalized = new Set([...linkedCodes].map(normalizedCode));
  const linked: T[] = [];
  let unlinked = 0;
  for (const document of documents) {
    if (normalized.has(normalizedCode(document.customer_code))) linked.push(document);
    else unlinked += 1;
  }
  return { linked, unlinked };
}

export function ddtImportHttpError(status: number): string {
  if (status === 401) return "Autorizzazione a Trevi Incassi non valida";
  if (status === 400) return "Periodo non valido: massimo 31 giorni";
  if (status === 503) return "Trevi Incassi non è disponibile: riprova tra poco";
  return "Prelievo non riuscito: riprova tra poco";
}
