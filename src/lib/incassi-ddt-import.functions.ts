import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ddtImportHttpError, ddtPeriodSchema, INCASSI_DDT_ENDPOINT, partitionLinkedDdtDocuments, PulledDdtResponse } from "@/lib/incassi/ddt-import";

export type DdtImportSummary = { found: number; created: number; already: number; unlinked: number };
export type DdtImportResult = { ok: true; summary: DdtImportSummary } | { ok: false; message: string };

const RETRY_MESSAGE = "Impossibile prelevare i DDT da Trevi Incassi: riprova tra poco";

/** Prelievo manuale riservato ai membri attivi dell'azienda fornitrice configurata. */
export const pullIncassiDdt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ddtPeriodSchema.parse(input))
  .handler(async ({ data, context }): Promise<DdtImportResult> => {
    const key = process.env["TREVI_INCASSI_KEY"];
    const seller = process.env["TREVI_INCASSI_SELLER_COMPANY_ID"];
    if (process.env["TREVI_INCASSI_ENABLED"] !== "true" || !key || !seller) {
      return { ok: false, message: "Il collegamento con Trevi Incassi non è attivo" };
    }

    const { data: member, error: memberError } = await context.supabase.rpc("is_company_member", { _company_id: seller });
    if (memberError) return { ok: false, message: RETRY_MESSAGE };
    if (!member) return { ok: false, message: "Non sei autorizzato a prelevare questi documenti" };

    let payload: unknown;
    try {
      const response = await fetch(INCASSI_DDT_ENDPOINT, {
        method: "POST",
        headers: { "x-incassi-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ dal: data.dal, al: data.al }),
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) return { ok: false, message: ddtImportHttpError(response.status) };
      payload = await response.json();
    } catch {
      return { ok: false, message: "Impossibile contattare Trevi Incassi: riprova tra poco" };
    }

    const parsed = PulledDdtResponse.safeParse(payload);
    if (!parsed.success) return { ok: false, message: "Risposta di Trevi Incassi non valida: riprova tra poco" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const codes = [...new Set(parsed.data.documenti.map((document) => document.customer_code.trim().toLowerCase()))];
    const linkedCodes = new Set<string>();
    for (const code of codes) {
      const { data: relation, error } = await supabaseAdmin.rpc("_incassi_doc_relation", { _seller: seller, _customer_code: code });
      if (error) return { ok: false, message: RETRY_MESSAGE };
      if (relation) linkedCodes.add(code);
    }

    const { linked, unlinked } = partitionLinkedDdtDocuments(parsed.data.documenti, linkedCodes);
    const { saveIncassiDocument } = await import("@/lib/incassi/documents.server");
    let created = 0;
    let already = 0;
    let skippedUnlinked = unlinked;

    for (const document of linked) {
      const result = await saveIncassiDocument(seller, document, { insertOnly: true, requireLinkedCustomer: true });
      if (result.status === "gia_presente") already += 1;
      else if (result.status === "cliente_non_collegato") skippedUnlinked += 1;
      else if (result.status === "collegato" || result.status === "da_controllare") created += 1;
      else return { ok: false, message: "Importazione interrotta: riprova, i documenti già presenti non verranno duplicati" };
    }

    return { ok: true, summary: { found: parsed.data.documenti.length, created, already, unlinked: skippedUnlinked } };
  });
