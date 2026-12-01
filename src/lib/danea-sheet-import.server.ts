import {
  parseDaneaSheet,
  planSheetImport,
  type ExistingSheetProduct,
  type SheetFormat,
  type SheetPlan,
  type SheetRow,
} from "./danea-sheet";

export type SheetAnalysis = {
  received: number;
  toCreate: number;
  toUpdate: number;
  unchanged: number;
  notInEcommerce: number;
  unpublishInFile: { code: string; description: string | null }[];
  missing: { code: string; description: string | null }[];
  publishedNow: number;
  publishedInFile: number;
  partial: boolean;
  removalsDefault: boolean;
  newCodes: { code: string; description: string }[];
  errors: { reason: string }[];
  errorCount: number;
};

async function buildPlan(companyId: string, archiveId: string, matrix: string[][]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const parsed = parseDaneaSheet(matrix);
  // Tutti i prodotti dell'archivio, di qualsiasi origine: la chiave è archivio + codice.
  const { data, error } = await supabaseAdmin
    .from("products")
    .select(
      "id, code, origin, publish_status, description, category, subcategory, danea_um, created_from_document_id, last_sync_run_id",
    )
    .eq("company_id", companyId)
    .eq("archive_id", archiveId);
  if (error) throw new Error(error.message);
  const plan = planSheetImport(parsed.rows, (data ?? []) as ExistingSheetProduct[]);
  return { supabaseAdmin, parsed, plan, errors: [...parsed.errors, ...plan.errors] };
}

/** Anteprima in sola lettura: nessuna scrittura e nessun invio registrato. */
export async function analyzeDaneaSheet(
  companyId: string,
  archiveId: string,
  matrix: string[][],
): Promise<SheetAnalysis> {
  const { parsed, plan, errors } = await buildPlan(companyId, archiveId, matrix);
  const brief = (items: SheetPlan["missing"]) =>
    items.slice(0, 300).map((item) => ({ code: item.code, description: item.description }));
  return {
    received: parsed.rows.length,
    toCreate: plan.create.length,
    toUpdate: plan.update.length,
    unchanged: plan.unchanged,
    notInEcommerce: plan.notInEcommerce,
    unpublishInFile: brief(plan.unpublishInFile),
    missing: brief(plan.missing),
    publishedNow: plan.publishedNow,
    publishedInFile: plan.publishedInFile,
    partial: plan.partial,
    removalsDefault: plan.removalsDefault,
    newCodes: plan.create.slice(0, 300).map((row) => ({ code: row.code, description: row.description })),
    errors: errors.slice(0, 50).map((issue) => ({ reason: issue.reason })),
    errorCount: errors.length,
  };
}

const toPayload = (row: SheetRow) => {
  const payload: Record<string, string | boolean | null> = {
    code: row.code,
    description: row.description,
    publish: row.ecommerce,
  };
  if (row.um !== undefined) payload["um"] = row.um;
  if (row.vatCode !== undefined) payload["vat_code"] = row.vatCode;
  if (row.category !== undefined) payload["category"] = row.category;
  if (row.subcategory !== undefined) payload["subcategory"] = row.subcategory;
  return payload;
};

export type SheetImportResult = {
  runId: string;
  received: number;
  created: number;
  updated: number;
  unchanged: number;
  unpublished: number;
};

/**
 * Applica il foglio in UNA transazione (danea_apply_product_sheet): con un solo
 * errore di riga non viene salvato nulla. Le rimozioni per assenza avvengono
 * soltanto se l'utente le ha scelte.
 */
export async function importDaneaSheet(input: {
  companyId: string;
  archiveId: string;
  userId: string;
  matrix: string[][];
  format: SheetFormat;
  applyRemovals: boolean;
}): Promise<SheetImportResult> {
  const { supabaseAdmin, parsed, plan, errors } = await buildPlan(input.companyId, input.archiveId, input.matrix);
  if (errors.length) {
    throw new Error(
      `Importazione non eseguita: ${errors.length === 1 ? "una riga da correggere" : `${errors.length} righe da correggere`}. ${errors[0]?.reason ?? ""}`,
    );
  }
  const rows = [...plan.create, ...plan.update.map((item) => item.row)].map(toPayload);
  const { data, error } = await supabaseAdmin.rpc("danea_apply_product_sheet", {
    _company_id: input.companyId,
    _archive_id: input.archiveId,
    _user_id: input.userId,
    _label: `Elenco prodotti Danea (.${input.format})`,
    _received: parsed.rows.length,
    _rows: rows,
    _unpublish_ids: input.applyRemovals ? plan.missing.map((item) => item.id) : [],
    _full: input.applyRemovals,
  });
  if (error) throw new Error(`Importazione non eseguita: ${error.message}`);
  const result = (data ?? {}) as { run_id?: string; created?: number; updated?: number; unpublished?: number };
  return {
    runId: result.run_id ?? "",
    received: parsed.rows.length,
    created: result.created ?? 0,
    updated: result.updated ?? 0,
    unchanged: plan.unchanged,
    unpublished: result.unpublished ?? 0,
  };
}
