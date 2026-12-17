import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_PERIOD_DAYS, parseAdminSummary, romeToday, type AdminSummary } from "@/lib/admin-companies-summary";
import { parseFreshness, type DocumentsFreshness, type RefreshResult } from "@/lib/documents-freshness";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const companyIds = z.array(z.string().uuid()).max(20);

/**
 * Riepilogo di sola lettura con la sessione dell'utente: il database restringe sempre alle aziende di cui è amministratore
 * (admin_companies_summary). Solo dati già salvati nell'Hub: nessuna chiamata a Trevi Incassi.
 */
export const getAdminCompaniesSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ from: dateOnly, to: dateOnly, companyId: z.string().uuid().optional() }).strict().parse(input))
  .handler(async ({ data, context }): Promise<AdminSummary> => {
    const days = (Date.parse(`${data.to}T00:00:00Z`) - Date.parse(`${data.from}T00:00:00Z`)) / 86_400_000;
    if (!(days >= 0) || days > MAX_PERIOD_DAYS) throw new Error("Periodo non valido");
    const { data: raw, error } = await context.supabase.rpc("admin_companies_summary", {
      _from: data.from,
      _to: data.to,
      ...(data.companyId ? { _company_ids: [data.companyId] } : {}),
    });
    if (error) throw new Error("Riepilogo non disponibile: riprova tra poco");
    const summary = parseAdminSummary(raw);
    if (!summary) throw new Error("Riepilogo non disponibile: riprova tra poco");
    return summary;
  });

/** Ora dell'ultimo documento o sincronizzazione ricevuti per le aziende dell'utente (tutte, o quelle indicate). */
export const getDocumentsFreshness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyIds: companyIds.optional() }).strict().parse(input))
  .handler(async ({ data, context }): Promise<DocumentsFreshness> => {
    const { data: raw, error } = await context.supabase.rpc("documents_freshness", data.companyIds ? { _company_ids: data.companyIds } : {});
    if (error) throw new Error("Stato dell'aggiornamento non disponibile");
    return parseFreshness(raw);
  });

/**
 * Rotella di aggiornamento: al massimo una richiesta ogni 5 minuti per azienda (claim_documents_refresh, deciso dal database
 * sull'utente entrato). Se riuscita salva solo i documenti nuovi; se fallisce i dati salvati restano quelli di prima.
 */
export const refreshCompanyDocuments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyIds: companyIds.min(1) }).strict().parse(input))
  .handler(async ({ data, context }): Promise<RefreshResult> => {
    const freshness = async () => {
      const { data: raw } = await context.supabase.rpc("documents_freshness", { _company_ids: data.companyIds });
      return parseFreshness(raw);
    };
    const key = process.env["TREVI_INCASSI_KEY"];
    const seller = process.env["TREVI_INCASSI_SELLER_COMPANY_ID"];
    if (process.env["TREVI_INCASSI_ENABLED"] !== "true" || !key || !seller) {
      return { status: "gia_aggiornato", newDocuments: 0, freshness: await freshness() };
    }

    const { data: claim, error } = await context.supabase.rpc("claim_documents_refresh", { _company_ids: data.companyIds, _seller: seller });
    if (error) return { status: "non_riuscito", newDocuments: 0, freshness: await freshness() };
    const row = (typeof claim === "object" && claim !== null && !Array.isArray(claim) ? claim : {}) as Record<string, unknown>;
    const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
    const claimed = strings(row["claimed"]);
    const codes = strings(row["codes"]);
    if (!claimed.length) return { status: "recente", newDocuments: 0, freshness: await freshness() };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const record = (outcome: "aggiornato" | "gia_aggiornato" | "non_riuscito", created: number) =>
      supabaseAdmin.rpc("record_documents_refresh", { _company_ids: claimed, _outcome: outcome, _new_count: created });

    // Nessun codice cliente presso il fornitore collegato: non c'è nulla da chiedere, restano i dati già salvati.
    if (!codes.length) {
      await record("gia_aggiornato", 0);
      return { status: "gia_aggiornato", newDocuments: 0, freshness: await freshness() };
    }

    const { pullNewDocuments } = await import("@/lib/documents-refresh.server");
    const since = typeof row["since"] === "string" ? row["since"].slice(0, 10) : null;
    const pulled = await pullNewDocuments({ seller, key, codes, since, today: romeToday() });
    if (!pulled.ok) {
      await record("non_riuscito", 0);
      return { status: "non_riuscito", newDocuments: 0, freshness: await freshness() };
    }
    await record(pulled.created > 0 ? "aggiornato" : "gia_aggiornato", pulled.created);
    return { status: pulled.created > 0 ? "aggiornato" : "gia_aggiornato", newDocuments: pulled.created, freshness: await freshness() };
  });
