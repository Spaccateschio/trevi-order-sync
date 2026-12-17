import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { SharedImageGallery } from "@/components/images/shared-image-gallery";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { selectProductLibraryImage } from "@/lib/shared-images.functions";
import { refreshProductImageQueries } from "@/lib/product-image-cache";

/** Unico comando di scelta dalla galleria: il database verifica il ruolo con la sessione utente. */
export function useProductLibraryImageSelection(productId: string, onSaved?: () => void) {
  const queryClient = useQueryClient();
  const selectLibrary = useServerFn(selectProductLibraryImage);
  return useMutation({
    mutationFn: (imageId: string | null) => selectLibrary({ data: { productId, imageId, prefer: true } }),
    onSuccess: async () => {
      await refreshProductImageQueries(queryClient, productId);
      onSaved?.();
      toast.success("Immagine prodotto aggiornata");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

/** La stessa galleria si apre dalla scheda prodotto o dalla miniatura di una card. */
export function ProductImageGalleryDialog({ productId, productName, open, onOpenChange }: {
  productId: string;
  productName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const selectMutation = useProductLibraryImageSelection(productId, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={next => { if (!selectMutation.isPending) onOpenChange(next); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>Galleria immagini{productName ? ` · ${productName}` : ""}</DialogTitle></DialogHeader>
        <SharedImageGallery productName={productName} disabled={selectMutation.isPending} onChoose={chosen => selectMutation.mutate(chosen.id)} />
      </DialogContent>
    </Dialog>
  );
}
