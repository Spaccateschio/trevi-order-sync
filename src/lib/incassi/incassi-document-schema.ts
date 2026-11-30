import { z } from "zod";

const iso = z.string().datetime({ offset: true }).nullable().optional();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const IncassiLineSchema = z.object({
  code: z.string().max(80).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  qty: z.number().finite().nullable().optional(),
  um: z.string().max(20).nullable().optional(),
  price: z.number().finite().nullable().optional(),
  total: z.number().finite().nullable().optional(),
});

/** Contratto del singolo DDT/preventivo già accettato dal ricevitore pubblico. */
export const IncassiDocumentBody = z.object({
  external_id: z.string().trim().min(1).max(120),
  doc_type: z.enum(["ddt", "preventivo"]).optional(),
  doc_number: z.string().max(60).nullable().optional(),
  doc_date: dateOnly.nullable().optional(),
  customer_code: z.string().max(60).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  prepared_at: iso,
  in_carico_at: iso,
  consegna: z.object({
    stato: z.enum(["consegnato", "non_consegnato"]).nullable().optional(),
    at: iso,
  }).nullable().optional(),
  lines: z.array(IncassiLineSchema).max(500).optional(),
}).strict();

export type IncassiDocumentInput = z.infer<typeof IncassiDocumentBody>;
