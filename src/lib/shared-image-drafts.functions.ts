import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { decodeBase64 } from "@/lib/image-upload";
import { parseKeywords } from "@/lib/image-library";
import { checkLibraryPhoto, libraryRpc, requireSuperAdmin, SHARED_BUCKET, writeGalleryImage } from "@/lib/shared-images.server";

/**
 * Bozze di «Carica più immagini»: file in bozze/<utente>/ del deposito privato e una riga per foto, visibili solo al super amministratore che le ha create.
 * Le righe si scrivono solo con manage_shared_image_draft (sessione dell'utente); il client privilegiato tocca soltanto i file, dopo il controllo del chiamante.
 */
const text = (max: number) => z.string().max(max);
const draftFields = z.object({ name: text(60), tags: text(700), sector: text(60), category: text(60), subcategory: text(60) });
const status = z.enum(["da_sistemare", "confermata"]);

export const listSharedImageDrafts = createServerFn({ method: "GET" })
 .middleware([requireSupabaseAuth])
 .handler(async ({ context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  // La lettura passa dalla sessione dell'utente: il database restituisce solo le sue bozze.
  const { data: rows, error } = await context.supabase.from("shared_image_drafts").select("id,file_name,name,tags,sector,category,subcategory,status,checksum_sha256,image_path,updated_at").order("created_at").order("id").limit(100);
  if (error) throw new Error(error.message);
  if (!rows?.length) return { drafts: [] };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: signed } = await supabaseAdmin.storage.from(SHARED_BUCKET).createSignedUrls(rows.map((row) => row.image_path), 3600);
  const urls = new Map((signed ?? []).map((item) => [item.path, item.signedUrl]));
  return { drafts: rows.map((row) => ({ id: row.id, fileName: row.file_name, name: row.name, tags: row.tags, sector: row.sector, category: row.category, subcategory: row.subcategory, status: row.status === "confermata" ? "confermata" as const : "da_sistemare" as const, checksum: row.checksum_sha256, updatedAt: row.updated_at, url: urls.get(row.image_path) ?? null })) };
 });

export const createSharedImageDraft = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => draftFields.extend({ fileName: z.string().trim().min(1).max(200), imageBase64: z.string().min(1).max(2800000) }).parse(value))
 .handler(async ({ data, context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  const bytes = decodeBase64(data.imageBase64);
  const checksum = await checkLibraryPhoto(bytes);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const path = `bozze/${context.userId}/${crypto.randomUUID()}.webp`;
  const { error: uploadError } = await supabaseAdmin.storage.from(SHARED_BUCKET).upload(path, bytes, { contentType: "image/webp", upsert: false });
  if (uploadError) throw new Error("Impossibile salvare la bozza");
  const { data: id, error } = await libraryRpc(context.supabase).rpc("manage_shared_image_draft", { _action: "crea", _file_name: data.fileName, _name: data.name, _tags: data.tags, _sector: data.sector, _category: data.category, _subcategory: data.subcategory, _path: path, _checksum: checksum, _bytes: bytes.length });
  if (error || !id) {
   await supabaseAdmin.storage.from(SHARED_BUCKET).remove([path]);
   throw new Error(error?.message ?? "Impossibile salvare la bozza");
  }
  return { id };
 });

export const updateSharedImageDraft = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => draftFields.extend({ id: z.string().uuid(), status }).parse(value))
 .handler(async ({ data, context }) => {
  const { error } = await libraryRpc(context.supabase).rpc("manage_shared_image_draft", { _action: "aggiorna", _id: data.id, _name: data.name, _tags: data.tags, _sector: data.sector, _category: data.category, _subcategory: data.subcategory, _status: data.status });
  if (error) throw new Error(error.message);
  return { saved: true };
 });

/** Toglie la riga della bozza (solo la propria) e poi il suo file in bozze/: mai un'immagine della galleria. */
async function removeDraft(supabase: Parameters<typeof libraryRpc>[0], id: string) {
  const { data: path, error } = await libraryRpc(supabase).rpc("manage_shared_image_draft", { _action: "scarta", _id: id });
  if (error || !path) throw new Error(error?.message ?? "Bozza non trovata");
  if (!path.startsWith("bozze/")) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.storage.from(SHARED_BUCKET).remove([path]);
}

export const discardSharedImageDraft = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ id: z.string().uuid() }).parse(value))
 .handler(async ({ data, context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  await removeDraft(context.supabase, data.id);
  return { discarded: true };
 });

/** Porta una bozza in galleria con lo stesso salvataggio di «Aggiungi immagine» (solo aggiunta); la bozza sparisce soltanto dopo il successo. */
export const saveSharedImageDraft = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ id: z.string().uuid() }).parse(value))
 .handler(async ({ data, context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  const { data: draft, error } = await context.supabase.from("shared_image_drafts").select("name,tags,sector,category,subcategory,image_path").eq("id", data.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!draft) throw new Error("Bozza non trovata");
  if (!draft.name.trim() || !draft.sector || !draft.category) throw new Error("Completa nome, settore e categoria");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: file, error: fileError } = await supabaseAdmin.storage.from(SHARED_BUCKET).download(draft.image_path);
  if (fileError || !file) throw new Error("File della bozza non disponibile");
  const id = await writeGalleryImage(context.supabase, { id: null, fields: { name: draft.name.trim(), sector: draft.sector, category: draft.category, subcategory: draft.subcategory, keywords: parseKeywords(draft.tags) }, bytes: new Uint8Array(await file.arrayBuffer()) });
  // L'immagine è già in galleria: se la bozza non si toglie resta visibile come «Stessa foto» e si scarta a mano.
  let draftRemoved = true;
  try { await removeDraft(context.supabase, data.id); } catch { draftRemoved = false; }
  return { id, draftRemoved };
 });
