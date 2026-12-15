import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { CARD_IMAGE_QUERY_KEYS } from "@/lib/proposed-image";
import { selectProductLibraryImage } from "@/lib/shared-images.functions";
import { cn } from "@/lib/utils";

/**
 * Foto della galleria proposta per un prodotto senza foto: un tocco la salva sul prodotto
 * con il comando esistente (i permessi li decide il database). Senza tocco non si salva nulla.
 */
export function ProposedPhotoButton({ productId, imageId, url, productName, className }: { productId: string; imageId: string; url: string; productName: string; className?: string }) {
  const queryClient = useQueryClient();
  const select = useServerFn(selectProductLibraryImage);
  const save = useMutation({
    mutationFn: () => select({ data: { productId, imageId, prefer: true } }),
    onSuccess: async () => {
      toast.success("Foto salvata sul prodotto");
      await Promise.all(CARD_IMAGE_QUERY_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Foto non salvata, riprova"),
  });
  return (
    <button
      type="button"
      className={cn("relative shrink-0 rounded-sm border border-dashed border-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60", className)}
      disabled={save.isPending}
      onClick={(event) => { event.stopPropagation(); save.mutate(); }}
      aria-label={`Salva questa foto per ${productName}`}
      title="Foto proposta: tocca per salvarla sul prodotto"
    >
      <img src={url} alt="" loading="lazy" className="size-full rounded-sm object-cover opacity-80" />
      <span className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-accent text-cart-action-foreground" aria-hidden="true"><Plus className="size-3" /></span>
    </button>
  );
}
