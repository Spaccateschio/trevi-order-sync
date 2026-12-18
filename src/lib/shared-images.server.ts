import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { parseWebp, sha256 } from "@/lib/image-upload";

/** Parte condivisa dei salvataggi in galleria: stessi controlli per «Aggiungi immagine», cambio foto e bozze del caricamento multiplo. */
export const SHARED_BUCKET = "shared-product-images";
type Client = SupabaseClient<Database>;
// PostgreSQL accepts NULL for these arguments; generated RPC types omit SQL nullability.
type Rpc = { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: string | null; error: { code: string; message: string } | null }> };
export const libraryRpc = (supabase: Client) => supabase as unknown as Rpc;
export type GalleryFields = { name: string; sector: string; category: string; subcategory: string; keywords: string[] };

export async function requireSuperAdmin(supabase: Client, userId: string) {
  const { data: member, error } = await supabase.from("platform_team_members").select("is_super").eq("user_id", userId).eq("status", "attivo").maybeSingle();
  if (error || member?.is_super !== true) throw new Error("Operazione riservata al super amministratore");
}

/** Formato, misura e peso uguali per ogni foto che entra in galleria o tra le bozze. */
export async function checkLibraryPhoto(bytes: Uint8Array) {
  const size = parseWebp(bytes);
  if (!bytes.length || bytes.length > 2097152 || size.width !== 512 || size.height !== 512) throw new Error("Usa un’immagine ottimizzata di 512 × 512 punti, inferiore a 2 MB");
  return sha256(bytes);
}

/** Testo per la foto identica a un'altra immagine: le archiviate contano, con il suggerimento di ripristinarle. */
export function samePhotoMessage(name: string, archived: boolean) {
  return archived ? `Stessa foto: è identica a «${name}», archiviata. Ripristinala dalla Galleria` : `Stessa foto: è identica a «${name}», già in galleria. Usa quella esistente`;
}

/**
 * Aggiunge un'immagine (id nullo) o aggiorna quella indicata; con `bytes` su un'immagine esistente ne cambia la foto.
 * Il file precedente non viene mai rimosso: lo conserva il database come versione precedente. In caso di rifiuto si toglie solo il file appena caricato.
 */
export async function writeGalleryImage(supabase: Client, input: { id: string | null; fields: GalleryFields; bytes: Uint8Array | null }) {
  let path: string | null = null; let checksum: string | null = null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (input.bytes) {
    checksum = await checkLibraryPhoto(input.bytes);
    const { data: duplicate, error } = await supabase.from("shared_product_images").select("id,name,archived_at").eq("checksum_sha256", checksum).maybeSingle();
    if (error) throw new Error(error.message);
    if (duplicate) throw new Error(duplicate.id === input.id ? "È la stessa foto già in uso" : samePhotoMessage(duplicate.name, Boolean(duplicate.archived_at)));
    path = `${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await supabaseAdmin.storage.from(SHARED_BUCKET).upload(path, input.bytes, { contentType: "image/webp", upsert: false });
    if (uploadError) throw new Error("Impossibile caricare l’immagine");
  } else if (input.id === null) throw new Error("Scegli un’immagine");
  const { fields } = input;
  const { data: id, error } = await libraryRpc(supabase).rpc("manage_shared_product_image", { _id: input.id, _name: fields.name, _category: fields.category, _keywords: fields.keywords, _path: path, _checksum: checksum, _bytes: input.bytes ? input.bytes.length : null, _sector: fields.sector, _subcategory: fields.subcategory || null });
  if (error) {
    if (path) await supabaseAdmin.storage.from(SHARED_BUCKET).remove([path]);
    throw new Error(error.code === "23505" ? "Stessa foto: questa immagine è già nella galleria" : error.message);
  }
  return id;
}
