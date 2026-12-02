import { supabase } from "@/integrations/supabase/client";
import { groupSupplierNotes, type ProductNotePreference, type SupplierNote } from "@/lib/product-notes";

/** Note ricordate dall'azienda per articolo: il database verifica l'appartenenza dell'utente. */
export async function fetchNotePreferences(companyId: string): Promise<Map<string, ProductNotePreference>> {
  const { data, error } = await supabase.rpc("company_product_notes_list", { _company_id: companyId });
  if (error) throw new Error(error.message);
  return new Map(
    (data ?? []).map((row) => [
      row.product_id,
      { note: row.note, updatedAt: row.updated_at ?? null, updatedByName: row.updated_by_name ?? null },
    ]),
  );
}

/**
 * Note dei fornitori sui loro prodotti, per articolo del cliente: il database le restituisce solo
 * con rapporto attivo e prodotto pubblicato e in vetrina (stesse condizioni del catalogo).
 */
export async function fetchSupplierNotes(companyId: string): Promise<Map<string, SupplierNote[]>> {
  const { data, error } = await supabase.rpc("supplier_product_notes", { _company_id: companyId });
  if (error) throw new Error(error.message);
  return groupSupplierNotes(data ?? []);
}
