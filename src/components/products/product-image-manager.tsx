import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Images, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { getProductImageUrls, removeProductImage } from "@/lib/product-images.functions";
import { canDetachLibraryPhoto } from "@/lib/product-image-picker";
import { refreshProductImageQueries } from "@/lib/product-image-cache";
import { ProductImagePicker } from "./product-image-picker";
import { ProductImageTrigger } from "./product-image-trigger";
import { useProductLibraryImageSelection } from "./product-image-gallery-dialog";
type ImageMeta = { id: string } | null;
export function ProductImageManager({ productId, image, editable, canRemove, top = false, productName = "" }: { productId: string; image: ImageMeta; editable: boolean; canRemove: boolean; top?: boolean; productName?: string }) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const queryClient = useQueryClient();
  const getUrls = useServerFn(getProductImageUrls);
  const remove = useServerFn(removeProductImage);
  const queryKey = ["product-image-url", productId, image?.id ?? null];
  const imageQuery = useQuery({
    queryKey,
    enabled: Boolean(productId),
    queryFn: async () => (await getUrls({ data: { productIds: [productId], thumbnail: false } }))[0] ?? null,
    staleTime: 8 * 60 * 1000,
  });
  const refresh = () => refreshProductImageQueries(queryClient, productId);
  const removeMutation = useMutation({
    mutationFn: async () => remove({ data: { productId } }),
    onSuccess: async () => { toast.success("Immagine rimossa"); await refresh(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const selectMutation = useProductLibraryImageSelection(productId);
  const busy = removeMutation.isPending || selectMutation.isPending;

  return <section aria-labelledby="product-image-heading" className={top ? "" : "border-t border-border pt-3"}>
    <div className="flex items-center justify-between gap-3">
      <h3 id="product-image-heading" className="text-sm font-semibold">Immagine prodotto</h3>
      {busy ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Elaborazione…</span> : null}
    </div>
    <div className="mt-2 flex min-h-20 items-center gap-3 border border-border bg-muted/30 p-2">
      <ProductImageTrigger productId={productId} productName={productName} url={imageQuery.data?.url ?? null} editable={editable} showLabel className="h-24 w-24" onOpen={() => setGalleryOpen(true)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{imageQuery.isLoading ? "Caricamento immagine…" : imageQuery.isError ? "Impossibile visualizzare l’immagine" : imageQuery.data ? imageQuery.data.source === "libreria" ? "Immagine della galleria" : "Immagine Trevi Fruit" : "Nessuna immagine"}</p>
        {editable ? <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setGalleryOpen(true)}><Images />Guarda la galleria</Button>
          {imageQuery.data?.source === "libreria" && canDetachLibraryPhoto(image?.id ?? null, canRemove) ? <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => selectMutation.mutate(null)}>{image ? "Usa la foto propria" : "Scollega dalla galleria"}</Button> : null}
          {image && canRemove ? <AlertDialog><Button type="button" variant="destructive" size="sm" disabled={busy} asChild><AlertDialogTrigger><span><Trash2 />Rimuovi</span></AlertDialogTrigger></Button><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Rimuovere l’immagine?</AlertDialogTitle><AlertDialogDescription>L’immagine Trevi Fruit verrà rimossa da questo prodotto. I riferimenti immagine Danea resteranno invariati.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Annulla</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => removeMutation.mutate()}>Rimuovi immagine</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog> : null}
        </div> : null}
      </div>
    </div>
    <ProductImagePicker productId={productId} productName={productName} open={galleryOpen} onOpenChange={setGalleryOpen} />
  </section>;
}