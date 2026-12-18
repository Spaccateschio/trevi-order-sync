import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { decodeBase64, parseWebp, sha256 } from "@/lib/image-upload";
import { similarGalleryName } from "@/components/platform/bulk-image-review";

// PostgreSQL accepts NULL for these arguments; generated RPC types omit SQL nullability.
type LibraryRpcClient = { rpc: (name: "manage_shared_product_image" | "select_product_library_image" | "manage_shared_image_category", args: Record<string, unknown>) => Promise<{ data: string | null; error: { code: string; message: string } | null }> };
const BUCKET = "shared-product-images";
const fields = z.object({ name: z.string().trim().min(1).max(60), sector: z.string().trim().min(1).max(60), category: z.string().trim().min(1).max(60), subcategory: z.string().trim().max(60), keywords: z.array(z.string().trim().min(1).max(60)).max(10) });
export const listSharedImages = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ search: z.string().max(100), category: z.string().max(60), page: z.number().int().min(0).max(10000) }).parse(value))
 .handler(async ({ data, context }) => {
  let query = context.supabase.from("shared_product_images").select("id,name,sector,category,subcategory,keywords,image_path,byte_size", { count: "exact" }).order("name").order("id");
  const clean = data.search.replace(/[%_(),]/g, " ").trim();
  if (clean) query = query.ilike("name", `%${clean}%`);
  const group = data.category.replace(/[%_(),."\\]/g, " ").trim();
  if (group) query = query.or(`category.ilike.%${group}%,subcategory.ilike.%${group}%,sector.ilike.%${group}%`);
  const { data: rows, error, count } = await query.range(data.page * 24, data.page * 24 + 23);
  if (error) throw new Error(error.message);
  const items = await Promise.all((rows ?? []).map(async (row) => {
   const { data: signed, error: signingError } = await context.supabase.storage.from(BUCKET).createSignedUrl(row.image_path, 600);
   if (signingError || !signed) throw new Error("Impossibile aprire la galleria immagini");
   return { id: row.id, name: row.name, sector: row.sector, category: row.category, subcategory: row.subcategory, keywords: row.keywords, byteSize: row.byte_size, url: signed.signedUrl };
  }));
  return { items, total: count ?? 0 };
 });

export const saveSharedImage = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => fields.extend({ id: z.string().uuid().nullable(), imageBase64: z.string().max(2800000).nullable() }).parse(value))
 .handler(async ({ data, context }) => {
  const { data: member, error: memberError } = await context.supabase.from("platform_team_members").select("is_super").eq("user_id", context.userId).eq("status", "attivo").maybeSingle();
  if (memberError || member?.is_super !== true) throw new Error("Operazione riservata al super amministratore");
  let path: string | null = null;
  let checksum: string | null = null;
  let byteSize: number | null = null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (data.id === null) {
   if (!data.imageBase64) throw new Error("Scegli un’immagine");
   const bytes = decodeBase64(data.imageBase64);
   const size = parseWebp(bytes);
   if (!bytes.length || bytes.length > 2097152 || size.width !== 512 || size.height !== 512) throw new Error("Usa un’immagine ottimizzata di 512 × 512 punti, inferiore a 2 MB");
   checksum = await sha256(bytes);
   const { data: duplicate, error } = await context.supabase.from("shared_product_images").select("id").eq("checksum_sha256", checksum).maybeSingle();
   if (error) throw new Error(error.message);
   if (duplicate) throw new Error("Questa immagine è già nella galleria: usa quella esistente");
   path = `${crypto.randomUUID()}.webp`;
   byteSize = bytes.length;
   const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(path, bytes, { contentType: "image/webp", upsert: false });
   if (uploadError) throw new Error("Impossibile caricare l’immagine");
  }
  const { data: id, error } = await (context.supabase as unknown as LibraryRpcClient).rpc("manage_shared_product_image", { _id: data.id, _name: data.name, _category: data.category, _keywords: data.keywords, _path: path, _checksum: checksum, _bytes: byteSize, _sector: data.sector, _subcategory: data.subcategory || null });
  if (error) {
   if (path) await supabaseAdmin.storage.from(BUCKET).remove([path]);
   throw new Error(error.code === "23505" ? "Questa immagine è già nella galleria" : error.message);
  }
  return { id };
 });

/** Caricamento di più immagini: confronto di sola lettura con la galleria (stesso contenuto o nome simile). Non scrive nulla e non blocca: l'esito è solo un avviso. */
export const findSharedImageMatches = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((value: unknown) => z.object({ items: z.array(z.object({ id: z.string().min(1).max(40), checksum: z.string().regex(/^[0-9a-f]{64}$/), name: z.string().max(60) })).max(20) }).parse(value))
 .handler(async ({ data, context }) => {
  const { data: member, error: memberError } = await context.supabase.from("platform_team_members").select("is_super").eq("user_id", context.userId).eq("status", "attivo").maybeSingle();
  if (memberError || member?.is_super !== true) throw new Error("Operazione riservata al super amministratore");
  if (!data.items.length) return { matches: [] };
  const { data: same, error } = await context.supabase.from("shared_product_images").select("name,checksum_sha256").in("checksum_sha256", [...new Set(data.items.map((item) => item.checksum))]);
  if (error) throw new Error(error.message);
  // Due nomi «simili» hanno sempre almeno una parola in comune: bastano le immagini che ne contengono una.
  const words = [...new Set(data.items.flatMap((item) => item.name.replace(/[^\p{L}\p{N}]+/gu, " ").toLowerCase().split(" ").filter((word) => word.length >= 2)))].slice(0, 80);
  let names: string[] = [];
  if (words.length) {
   const { data: rows, error: namesError } = await context.supabase.from("shared_product_images").select("name").or(words.map((word) => `name.ilike.%${word}%`).join(",")).order("name").order("id").limit(1000);
   if (namesError) throw new Error(namesError.message);
   names = (rows ?? []).map((row) => row.name);
  }
  return { matches: data.items.map((item) => ({ id: item.id, same: (same ?? []).find((row) => row.checksum_sha256 === item.checksum)?.name ?? null, similar: similarGalleryName(item.name, names) })) };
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
