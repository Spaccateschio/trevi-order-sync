/**
 * «Esporta file Danea»: anteprima e file per gli ordini scelti in Preparazione.
 * Sempre con la sessione dell'utente: è il database a decidere azienda e permessi (auth.uid()).
 * Stesso tracciato e stessi controlli dello scarico automatico; il numero Danea non viene mai rigenerato.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  buildDaneaOrdersXml,
  daneaDeliveryWarnings,
  daneaTruncatedNoteWarnings,
  type DaneaExportPrice,
  type DaneaOrderCandidate,
} from "@/lib/danea-orders-xml";
import { attachPrices } from "@/lib/danea-orders-export.server";
import { daneaFileName, planDaneaFile, type DaneaFileRow } from "@/lib/danea-manual-export";
import { preparationError } from "@/lib/preparation";

type Client = SupabaseClient<Database>;
type Preview = { company_name: string | null; candidates: DaneaOrderCandidate[] };

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function readPreview(supabase: Client, orderIds: string[]): Promise<Preview> {
  const { data, error } = await supabase.rpc("danea_manual_export_preview", { _order_ids: orderIds });
  if (error) throw new Error(preparationError(error.message));
  const value = (data ?? {}) as unknown as Partial<Preview>;
  return { company_name: value.company_name ?? null, candidates: value.candidates ?? [] };
}

/** Riepilogo prima dell'esportazione: nessun prezzo esce dal server. */
export async function previewDaneaFile(supabase: Client, orderIds: string[]): Promise<DaneaFileRow[]> {
  return planDaneaFile((await readPreview(supabase, orderIds)).candidates).rows;
}

export type DaneaFileResult = {
  fileName: string | null;
  xml: string | null;
  rows: DaneaFileRow[];
  exportedIds: string[];
};

export async function exportDaneaFile(supabase: Client, orderIds: string[]): Promise<DaneaFileResult> {
  const preview = await readPreview(supabase, orderIds);
  const plan = planDaneaFile(preview.candidates);
  if (!plan.validIds.length) return { fileName: null, xml: null, rows: plan.rows, exportedIds: [] };
  const excluded = plan.rows
    .filter((r) => r.reasons.length)
    .map((r) => ({ order_id: r.orderId, number: r.number, reasons: r.reasons }));
  const { data, error } = await supabase.rpc("danea_manual_export_orders", {
    _order_ids: plan.validIds,
    _excluded: excluded,
    _warnings: [
      ...daneaTruncatedNoteWarnings(preview.candidates, plan.validIds),
      ...daneaDeliveryWarnings(preview.candidates, plan.validIds),
    ],
  });
  if (error) throw new Error(preparationError(error.message));
  const result = data as unknown as {
    export_id: string;
    exported_at: string;
    company_name: string | null;
    candidates: DaneaOrderCandidate[];
    lines: DaneaExportPrice[];
  };
  // Il file nasce da ciò che il database ha appena registrato: stesso contenuto dell'impronta salvata.
  const built = buildDaneaOrdersXml(result.company_name, attachPrices(result.candidates, result.lines));
  await supabase.rpc("danea_manual_export_set_payload", {
    _export_id: result.export_id,
    _payload_bytes: new TextEncoder().encode(built.xml).byteLength,
    _payload_hash: await sha256Hex(built.xml),
  });
  return {
    fileName: daneaFileName(new Date(result.exported_at)),
    xml: built.xml,
    rows: plan.rows,
    exportedIds: built.exportedIds,
  };
}
