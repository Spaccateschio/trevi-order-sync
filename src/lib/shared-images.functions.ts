import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { decodeBase64 } from "@/lib/image-upload";
import { libraryRpc, requireSuperAdmin, writeGalleryImage } from "@/lib/shared-images.server";
import { similarGalleryName } from "@/components/platform/bulk-image-review";

// PostgreSQL accepts NULL for these arguments; generated RPC types omit SQL nullability.
type LibraryRpcClient = { rpc: (name: "select_product_library_image" | "manage_shared_image_category", args: Record<string, unknown>) => Promise<{ data: string | null; error: { code: string; message: string } | null }> };
const BUCKET = "shared-product-images";
const fields = z.object({ name: z.string().trim().min(1).max(60), sector: z.string().trim().min(1).max(60), category: z.string().trim().min(1).max(60), subcategory: z.string().trim().max(60), keywords: z.array(z.string().trim().min(1).max(60)).max(10) });
export const listSharedImages = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ search: z.string().max(100), category: z.string().max(60), page: z.number().int().min(0).max(10000) }).parse(value))
 .handler(async ({ data, context }) => {
  let query = context.supabase.from("shared_product_images").select("id,name,sector,category,subcategory,keywords,image_path,byte_size", { count: "exact" }).is("archived_at", null).order("name").order("id");
  const clean = data.search.replace(/[%_(),]/g, " ").trim();
  if (clean) query = query.ilike("name", `%${clean}%`);
  const group = data.category.replace(/[%_(),."\\]/g, " ").trim();
  if (group) query = query.or(`category.ilike.%${group}%,subcategory.ilike.%${group}%,sector.ilike.%${group}%`);
  const { data: rows, error, count } = await query.range(data.page * 24, data.page * 24 + 23);
  if (error) throw new Error(error.message);
  // Le versioni precedenti sono leggibili solo dal super amministratore: per gli altri l'elenco è vuoto.
  const { data: versions } = rows?.length ? await context.supabase.from("shared_product_image_versions").select("image_id").in("image_id", rows.map((row) => row.id)) : { data: [] };
  const previous = new Set((versions ?? []).map((version) => version.image_id));
  const items = await Promise.all((rows ?? []).map(async (row) => {
   const { data: signed, error: signingError } = await context.supabase.storage.from(BUCKET).createSignedUrl(row.image_path, 600);
   if (signingError || !signed) throw new Error("Impossibile aprire la galleria immagini");
   return { hasPrevious: previous.has(row.id), id: row.id, name: row.name, sector: row.sector, category: row.category, subcategory: row.subcategory, keywords: row.keywords, byteSize: row.byte_size, url: signed.signedUrl };
  }));
  return { items, total: count ?? 0 };
 });

export const saveSharedImage = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => fields.extend({ id: z.string().uuid().nullable(), imageBase64: z.string().max(2800000).nullable() }).parse(value))
 .handler(async ({ data, context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  if (data.id === null && !data.imageBase64) throw new Error("Scegli un’immagine");
  // Con un identificativo e una foto nuova cambia la foto della stessa immagine: quella di prima resta come versione precedente.
  const id = await writeGalleryImage(context.supabase, { id: data.id, fields: { name: data.name, sector: data.sector, category: data.category, subcategory: data.subcategory, keywords: data.keywords }, bytes: data.imageBase64 ? decodeBase64(data.imageBase64) : null });
  return { id };
 });

/** Rimette la foto precedente sulla stessa immagine; quella attuale diventa a sua volta la precedente. Nessun file viene rimosso. */
export const restoreSharedImagePhoto = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ id: z.string().uuid() }).parse(value))
 .handler(async ({ data, context }) => {
  const { error } = await libraryRpc(context.supabase).rpc("restore_shared_product_image_version", { _id: data.id });
  if (error) throw new Error(error.code === "23505" ? "Stessa foto: la foto precedente è identica a un’altra immagine della galleria" : error.message);
  return { restored: true };
 });

/** Archivia (toglie dalla galleria senza cancellare) o ripristina: il database verifica il super amministratore e scrive il registro. */
export const archiveSharedImage = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ id: z.string().uuid(), archive: z.boolean() }).parse(value))
 .handler(async ({ data, context }) => {
  const { error } = await libraryRpc(context.supabase).rpc("archive_shared_product_image", { _id: data.id, _archive: data.archive });
  if (error) throw new Error(error.message);
  return { archived: data.archive };
 });

/** Immagini tolte dalla galleria: elenco per il ripristino, solo super amministratore. */
export const listArchivedSharedImages = createServerFn({ method: "GET" })
 .middleware([requireSupabaseAuth])
 .handler(async ({ context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  const { data: rows, error, count } = await context.supabase.from("shared_product_images").select("id,name,sector,category,subcategory,image_path,archived_at", { count: "exact" }).not("archived_at", "is", null).order("archived_at", { ascending: false }).order("id").limit(60);
  if (error) throw new Error(error.message);
  const items = await Promise.all((rows ?? []).map(async (row) => {
   const { data: signed } = await context.supabase.storage.from(BUCKET).createSignedUrl(row.image_path, 600);
   return { id: row.id, name: row.name, path: [row.sector, row.category, row.subcategory].filter(Boolean).join(" › "), url: signed?.signedUrl ?? null };
  }));
  return { items, total: count ?? 0 };
 });

/** Caricamento di più immagini: confronto di sola lettura con la galleria (stesso contenuto o nome simile). Non scrive nulla e non blocca: l'esito è solo un avviso. */
export const findSharedImageMatches = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ items: z.array(z.object({ id: z.string().min(1).max(40), checksum: z.string().regex(/^[0-9a-f]{64}$/), name: z.string().max(60) })).max(20) }).parse(value))
 .handler(async ({ data, context }) => {
  await requireSuperAdmin(context.supabase, context.userId);
  if (!data.items.length) return { matches: [] };
  const { data: same, error } = await context.supabase.from("shared_product_images").select("name,checksum_sha256,archived_at").in("checksum_sha256", [...new Set(data.items.map((item) => item.checksum))]);
  if (error) throw new Error(error.message);
  // Due nomi «simili» hanno sempre almeno una parola in comune: bastano le immagini che ne contengono una.
  const words = [...new Set(data.items.flatMap((item) => item.name.replace(/[^\p{L}\p{N}]+/gu, " ").toLowerCase().split(" ").filter((word) => word.length >= 2)))].slice(0, 80);
  let names: string[] = [];
  if (words.length) {
   const { data: rows, error: namesError } = await context.supabase.from("shared_product_images").select("name").is("archived_at", null).or(words.map((word) => `name.ilike.%${word}%`).join(",")).order("name").order("id").limit(1000);
   if (namesError) throw new Error(namesError.message);
   names = (rows ?? []).map((row) => row.name);
  }
  // La foto identica a un'immagine archiviata resta segnalata; il nome simile guarda solo la galleria visibile.
  return { matches: data.items.map((item) => { const found = (same ?? []).find((row) => row.checksum_sha256 === item.checksum); return { id: item.id, same: found?.name ?? null, archived: Boolean(found?.archived_at), similar: similarGalleryName(item.name, names) }; }) };
 });

/** Elenco gestito di settori, categorie e sottocategorie: lettura per chi vede la galleria. */
export const listSharedImageCategories = createServerFn({ method: "GET" })
 .middleware([requireSupabaseAuth])
 .handler(async ({ context }) => {
  const { data: rows, error } = await context.supabase.from("shared_image_categories").select("id,name,parent_id").order("name").order("id").limit(1000);
  if (error) throw new Error(error.message);
  return (rows ?? []).map((row) => ({ id: row.id, name: row.name, parentId: row.parent_id }));
 });

/** Aggiunta di una voce: il database verifica il super amministratore, i tre livelli e i doppioni. */
export const addSharedImageCategory = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ name: z.string().trim().min(1).max(60), parentId: z.string().uuid().nullable() }).parse(value))
 .handler(async ({ data, context }) => {
  const { data: id, error } = await (context.supabase as unknown as LibraryRpcClient).rpc("manage_shared_image_category", { _name: data.name, _parent_id: data.parentId });
  if (error || !id) throw new Error(error?.code === "23505" ? "Questa voce esiste già" : error?.message ?? "Impossibile aggiungere la voce");
  return { id };
 });

export const selectProductLibraryImage = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ productId: z.string().uuid(), imageId: z.string().uuid().nullable(), prefer: z.boolean() }).parse(value))
 .handler(async ({ data, context }) => {
  const { error } = await (context.supabase as unknown as LibraryRpcClient).rpc("select_product_library_image", { _product_id: data.productId, _image_id: data.imageId, _prefer: data.prefer });
  if (error) throw new Error(error.message);
  return { saved: true };
 });
