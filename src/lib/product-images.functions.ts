import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { productImageSource, proposedLibraryImage } from "@/lib/image-library";
import { decodeBase64, parseWebp, sha256 } from "@/lib/image-upload";

const BUCKET = "product-images";
const MAX_MAIN_BYTES = 2 * 1024 * 1024;
const MAX_THUMB_BYTES = 150 * 1024;

const uploadSchema = z.object({
  productId: z.string().uuid(),
  expectedImageId: z.string().uuid().nullable(),
  imageBase64: z.string().min(1),
  thumbnailBase64: z.string().min(1),
});

const productSchema = z.object({ productId: z.string().uuid() });
/** `suggest`: per i prodotti senza alcuna foto propone a schermo un'immagine di galleria adatta al nome (nessuna scrittura). */
const urlsSchema = z.object({ productIds: z.array(z.string().uuid()).min(1).max(50), thumbnail: z.boolean(), suggest: z.boolean().optional() });

async function getAuthorizedProduct(
  context: { supabase: any; userId: string },
  productId: string,
  permission: "foto" | "amministratore",
) {
  const { data: product, error } = await context.supabase
    .from("products")
    .select("id, company_id, archive_id")
    .eq("id", productId)
    .maybeSingle();
  if (error || !product) throw new Error("Prodotto non trovato o non accessibile");
  {
    const { data: isAdmin } = await context.supabase.rpc(permission === "foto" ? "can_change_product_photo" : "is_company_admin", { _company_id: product.company_id });
    if (isAdmin !== true) throw new Error(permission === "foto" ? "Operazione riservata ad amministratori e operatori dell’azienda" : "Operazione riservata agli amministratori dell’azienda");
  }
  return product as { id: string; company_id: string; archive_id: string };
}

async function logCleanupFailure(
  supabaseAdmin: any,
  companyId: string,
  userId: string,
  productId: string,
  paths: string[],
  message: string,
) {
  await supabaseAdmin.from("audit_events").insert({
    company_id: companyId,
    actor_user_id: userId,
    action: "product_image.file_cleanup_failed",
    entity_type: "product",
    entity_id: productId,
    detail: { paths, error: message },
  });
}

export const getProductImageUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => urlsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowedProducts, error: productError } = await context.supabase
      .from("products")
      .select("id,description,library_image_id,prefer_library_image")
      .in("id", data.productIds);
    if (productError) throw new Error(productError.message);
    const allowedIds = (allowedProducts ?? []).map((row: { id: string }) => row.id);
    if (!allowedIds.length) return [];

    const { data: images, error } = await context.supabase
      .from("product_images")
      .select("id, product_id, image_path, thumbnail_path")
      .in("product_id", allowedIds);
    if (error) throw new Error(error.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    type ImageRow = { id: string; product_id: string; image_path: string; thumbnail_path: string; bucket?: string };
    const rows: ImageRow[] = [...((images ?? []) as ImageRow[])];

    const libraryIds = [...new Set((allowedProducts ?? []).flatMap((p) => p.library_image_id ? [p.library_image_id] : []))];
    if (libraryIds.length) {
      const { data: library, error: libraryError } = await context.supabase.from("shared_product_images").select("id,image_path").in("id", libraryIds);
      if (libraryError) throw new Error(libraryError.message);
      const libraryById = new Map((library ?? []).map(item => [item.id, item]));
      for (const product of allowedProducts ?? []) {
        const ownIndex = rows.findIndex(row => row.product_id === product.id);
        const source = productImageSource({ ownPhoto: ownIndex >= 0, libraryImageId: product.library_image_id, preferLibrary: product.prefer_library_image }, new Set(libraryById.keys()));
        const chosen = product.library_image_id ? libraryById.get(product.library_image_id) : undefined;
        if (source === "libreria" && chosen) {
          if (ownIndex >= 0) rows.splice(ownIndex, 1);
          rows.push({ id: chosen.id, product_id: product.id, image_path: chosen.image_path, thumbnail_path: chosen.image_path, bucket: "shared-product-images" });
        }
      }
    }

    // Fallback: per i prodotti senza foto propria, mostra la foto dell'articolo del fornitore collegato.
    const withImage = new Set(rows.map((row) => row.product_id));
    const missing = allowedIds.filter((id) => !withImage.has(id));
    if (missing.length) {
      const { data: links } = await context.supabase
        .from("product_supplier_links")
        .select("product_id, supplier_record_id, supplier_product_code")
        .in("product_id", missing)
        .eq("is_active", true);

      const supplierRecordIds = [...new Set((links ?? []).map((link) => link.supplier_record_id))];
      if (supplierRecordIds.length) {
        const { data: relations } = await context.supabase
          .from("supplier_customer_relations")
          .select("supplier_record_id, seller_company_id, status")
          .in("supplier_record_id", supplierRecordIds)
          .eq("status", "attivo");

        const sellerByRecord = new Map<string, string>();
        for (const relation of relations ?? []) {
          if (relation.supplier_record_id) sellerByRecord.set(relation.supplier_record_id, relation.seller_company_id);
        }

        const wanted = (links ?? [])
          .map((link) => ({
            productId: link.product_id,
            code: link.supplier_product_code,
            sellerId: sellerByRecord.get(link.supplier_record_id) ?? null,
          }))
          .filter((entry): entry is { productId: string; code: string; sellerId: string } => Boolean(entry.code && entry.sellerId));

        const sellerIds = [...new Set(wanted.map((entry) => entry.sellerId))];
        const codes = [...new Set(wanted.map((entry) => entry.code))];
        if (sellerIds.length && codes.length) {
          const { data: sellerProducts } = await supabaseAdmin
            .from("products")
            .select("id, company_id, code, library_image_id, prefer_library_image")
            .in("company_id", sellerIds)
            .in("code", codes);

          const sellerProductByKey = new Map<string, string>();
          for (const product of sellerProducts ?? []) {
            if (product.code) sellerProductByKey.set(`${product.company_id}|${product.code}`, product.id);
          }

          const sellerProductIds = [...new Set([...sellerProductByKey.values()])];
          if (sellerProductIds.length) {
            const { data: sellerImages } = await supabaseAdmin
              .from("product_images")
              .select("id, product_id, image_path, thumbnail_path")
              .in("product_id", sellerProductIds);

            const imageBySellerProduct = new Map<string, ImageRow>();
            for (const image of (sellerImages ?? []) as ImageRow[]) imageBySellerProduct.set(image.product_id, image);

            const sellerLibraryIds = [...new Set((sellerProducts ?? []).flatMap(p => p.library_image_id ? [p.library_image_id] : []))];
            if (sellerLibraryIds.length) {
              const { data: sellerLibrary, error: sellerLibraryError } = await context.supabase.from("shared_product_images").select("id,image_path").in("id", sellerLibraryIds);
              if (sellerLibraryError) throw new Error(sellerLibraryError.message);
              const byId = new Map((sellerLibrary ?? []).map(item => [item.id, item]));
              for (const product of sellerProducts ?? []) {
                const chosen = product.library_image_id ? byId.get(product.library_image_id) : undefined;
                if (chosen && productImageSource({ ownPhoto: imageBySellerProduct.has(product.id), libraryImageId: product.library_image_id, preferLibrary: product.prefer_library_image }, new Set(byId.keys())) === "libreria") {
                  imageBySellerProduct.set(product.id, { id: chosen.id, product_id: product.id, image_path: chosen.image_path, thumbnail_path: chosen.image_path, bucket: "shared-product-images" });
                }
              }
            }

            const used = new Set<string>();
            for (const entry of wanted) {
              if (used.has(entry.productId) || withImage.has(entry.productId)) continue;
              const sellerProductId = sellerProductByKey.get(`${entry.sellerId}|${entry.code}`);
              const image = sellerProductId ? imageBySellerProduct.get(sellerProductId) : undefined;
              if (!image) continue;
              used.add(entry.productId);
              rows.push({ ...image, id: `${image.id}:${entry.productId}`, product_id: entry.productId });
            }
          }
        }
      }
    }

    // Ultima fonte, solo a schermo: immagine di galleria adatta al nome. Non viene salvato nulla sul prodotto.
    const proposed = new Set<string>();
    if (data.suggest) {
      const covered = new Set(rows.map((row) => row.product_id));
      const uncovered = (allowedProducts ?? []).filter((product) => !covered.has(product.id));
      if (uncovered.length) {
        const { data: gallery } = await context.supabase.from("shared_product_images").select("id,name,category,keywords,image_path").is("archived_at", null).order("name").order("id").limit(1000);
        const items = (gallery ?? []).map((item) => ({ ...item, keywords: item.keywords ?? [] }));
        for (const product of uncovered) {
          const match = proposedLibraryImage(items, product.description);
          if (!match) continue;
          const id = `${match.id}:proposta:${product.id}`;
          proposed.add(id);
          rows.push({ id, product_id: product.id, image_path: match.image_path, thumbnail_path: match.image_path, bucket: "shared-product-images" });
        }
      }
    }

    return Promise.all(rows.map(async (image) => {
      const path = data.thumbnail ? image.thumbnail_path : image.image_path;
      const { data: signed, error: signError } = await supabaseAdmin.storage.from(image.bucket ?? BUCKET).createSignedUrl(path, 600);
      if (signError) throw new Error("Impossibile visualizzare l’immagine");
      return { id: image.id, productId: image.product_id, url: signed.signedUrl, source: proposed.has(image.id) ? "proposta" : image.bucket === "shared-product-images" ? "libreria" : "propria" };
    }));
  });

export const saveProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => uploadSchema.parse(input))
  .handler(async ({ data, context }) => {
    const product = await getAuthorizedProduct(context, data.productId, "foto");
    const imageBytes = decodeBase64(data.imageBase64);
    const thumbnailBytes = decodeBase64(data.thumbnailBase64);
    if (imageBytes.byteLength > MAX_MAIN_BYTES || thumbnailBytes.byteLength > MAX_THUMB_BYTES) {
      throw new Error("L’immagine ottimizzata supera i limiti consentiti");
    }
    const imageSize = parseWebp(imageBytes);
    const thumbnailSize = parseWebp(thumbnailBytes);
    if (imageSize.width > 1600 || imageSize.height > 1600 || thumbnailSize.width > 160 || thumbnailSize.height > 160) {
      throw new Error("Le dimensioni dell’immagine non rispettano i limiti consentiti");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: current } = await supabaseAdmin.from("product_images").select("id").eq("product_id", product.id).maybeSingle();
    if ((current?.id ?? null) !== data.expectedImageId) throw new Error("L’immagine è cambiata: ricarica il prodotto e riprova");

    const versionId = crypto.randomUUID();
    const prefix = `${product.company_id}/${product.archive_id}/${product.id}/${versionId}`;
    const imagePath = `${prefix}/image.webp`;
    const thumbnailPath = `${prefix}/thumb.webp`;
    const uploaded: string[] = [];
    try {
      const mainUpload = await supabaseAdmin.storage.from(BUCKET).upload(imagePath, imageBytes, { contentType: "image/webp", upsert: false });
      if (mainUpload.error) throw new Error(mainUpload.error.message);
      uploaded.push(imagePath);
      const thumbUpload = await supabaseAdmin.storage.from(BUCKET).upload(thumbnailPath, thumbnailBytes, { contentType: "image/webp", upsert: false });
      if (thumbUpload.error) throw new Error(thumbUpload.error.message);
      uploaded.push(thumbnailPath);

      const checksum = await sha256(imageBytes);
      const { data: replaced, error: rpcError } = await supabaseAdmin.rpc("set_product_image", {
        _company_id: product.company_id,
        _archive_id: product.archive_id,
        _product_id: product.id,
        _image_path: imagePath,
        _thumbnail_path: thumbnailPath,
        _content_type: "image/webp",
        _width: imageSize.width,
        _height: imageSize.height,
        _byte_size: imageBytes.byteLength,
        _thumbnail_width: thumbnailSize.width,
        _thumbnail_height: thumbnailSize.height,
        _thumbnail_byte_size: thumbnailBytes.byteLength,
        _checksum_sha256: checksum,
        _actor_user_id: context.userId,
      });
      if (rpcError) throw new Error(rpcError.message);

      const old = replaced?.[0];
      const oldPaths = [old?.old_image_path, old?.old_thumbnail_path].filter((path): path is string => Boolean(path));
      if (oldPaths.length) {
        const removal = await supabaseAdmin.storage.from(BUCKET).remove(oldPaths);
        if (removal.error) await logCleanupFailure(supabaseAdmin, product.company_id, context.userId, product.id, oldPaths, removal.error.message);
      }
      return { id: current?.id ?? versionId };
    } catch (error) {
      if (uploaded.length) await supabaseAdmin.storage.from(BUCKET).remove(uploaded);
      throw error;
    }
  });

export const removeProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => productSchema.parse(input))
  .handler(async ({ data, context }) => {
    const product = await getAuthorizedProduct(context, data.productId, "amministratore");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: removed, error } = await supabaseAdmin.rpc("remove_product_image", {
      _company_id: product.company_id,
      _product_id: product.id,
      _actor_user_id: context.userId,
    });
    if (error) throw new Error(error.message);
    const row = removed?.[0];
    const paths = [row?.old_image_path, row?.old_thumbnail_path].filter((path): path is string => Boolean(path));
    if (paths.length) {
      const removal = await supabaseAdmin.storage.from(BUCKET).remove(paths);
      if (removal.error) await logCleanupFailure(supabaseAdmin, product.company_id, context.userId, product.id, paths, removal.error.message);
    }
    return { removed: true };
  });