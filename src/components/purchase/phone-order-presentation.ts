import type { OrderTimeline, OrderTimelineFacts } from "./order-list-presentation";
import { deliveryTimelineFacts } from "@/lib/incassi/incassi-link";

/** Shared read-only facts: original DDT first; registration time is not preparation time. */
export function phoneOrderFacts(input: {
  status: string;
  progress: Parameters<typeof deliveryTimelineFacts>[0];
  document: Pick<PhoneOrderDocument, "prepared_at"> | null | undefined;
  contested: boolean;
}): PhoneOrderTimelineFacts {
  const delivery = deliveryTimelineFacts(input.progress);
  return {
    ...delivery,
    status: input.status,
    contested: input.contested,
    prepared_at: input.document?.prepared_at ?? delivery.prepared_at,
    confirmed_at: null,
  };
}

/** Phone orders (origin telefonico_ddt): the DDT exists, so the goods are already prepared. */
export type PhoneOrderTimelineFacts = Pick<OrderTimelineFacts, "status" | "prepared_at" | "shipped_at" | "delivered_at" | "contested" | "not_delivered"> & { confirmed_at: string | null };

const PHONE_STEPS = [
  ["preparato", "Ordine preparato", "bg-chart-4"],
  ["in_consegna", "In consegna", "bg-chart-5"],
  ["consegnato", "Consegnato", "bg-primary"],
  ["completato", "Completato", "bg-success"],
] as const;

/** 4-step bar: no Inviato/Visto/In lavorazione and no invented times. */
export function phoneOrderTimeline(f: PhoneOrderTimelineFacts): OrderTimeline {
  const done = f.status === "consegnato" || f.status === "chiuso";
  const facts: (string | null | undefined | true)[] = [f.prepared_at ?? f.confirmed_at ?? true, f.shipped_at, f.delivered_at, done ? true : null];
  let idx = -1;
  facts.forEach((v, i) => { if (v) idx = i; });
  const steps = PHONE_STEPS.map(([key, label, color], i) => {
    const v = facts[i];
    return { key, label, color: v ? color : "bg-muted", reachedAt: typeof v === "string" ? v : null, reached: Boolean(v), current: i === idx };
  });
  const currentStep = PHONE_STEPS[Math.max(idx, 0)] ?? PHONE_STEPS[0];
  let currentLabel: string = currentStep[1];
  let currentColor: string = currentStep[2];
  if (f.status === "annullato") { currentLabel = "Annullato"; currentColor = "bg-muted-foreground"; }
  else if (f.status === "parzialmente_consegnato") { currentLabel = "Ricevuto in parte"; currentColor = "bg-warning"; }
  return { steps, currentLabel, currentColor, contested: Boolean(f.contested), notDelivered: Boolean(f.not_delivered) && !f.delivered_at };
}

export type PhoneDocLine = { description: string | null; customerProductCode: string | null; qty: number | null; um: string | null; price: number | null; total: number | null };
export type PhoneOrderDocument = { order_id: string; doc_number: string | null; doc_date: string | null; prepared_at: string | null; confirmed_at: string | null; lines: PhoneDocLine[] };

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const txt = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Normalize raw DDT lines; missing values stay null (never shown, never invented). */
export function phoneDocLines(raw: unknown): PhoneDocLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return { description: txt(o["description"]), customerProductCode: txt(o["customer_product_code"]), qty: num(o["qty"]), um: txt(o["um"]), price: num(o["price"]), total: num(o["total"]) };
  });
}

/** Document total only when every line has an amount. */
export function phoneDocTotal(lines: PhoneDocLine[]): number | null {
  if (!lines.length || lines.some((l) => l.total == null)) return null;
  return Math.round(lines.reduce((s, l) => s + (l.total ?? 0), 0) * 100) / 100;
}

/** La nota tecnica creata da create_phone_order_from_document non è una nota scritta dal cliente. */
export function isAutomaticPhoneOrderNote(note: string | null | undefined): boolean {
  return /^Ordine telefonico · DDT(?:\s|$)/.test(note?.trim() ?? "");
}

export function phoneOrderHeading(d: Pick<PhoneOrderDocument, "doc_number" | "doc_date">): string {
  const parts = ["Ordine telefonico"];
  if (d.doc_number) {
    const date = d.doc_date ? d.doc_date.slice(0, 10).split("-").reverse().join("/") : null;
    parts.push(`DDT n. ${d.doc_number}${date ? ` del ${date}` : ""}`);
  }
  return parts.join(" · ");
}
