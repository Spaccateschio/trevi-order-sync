import type { QueryClient } from "@tanstack/react-query";

/** Dopo una scrittura immagine aggiorna foto grande, miniature e dati prodotto. */
export async function refreshProductImageQueries(queryClient: QueryClient, productId: string) {
  await queryClient.invalidateQueries({ queryKey: ["product-image-url", productId] });
  await queryClient.invalidateQueries({ queryKey: ["prodotti"] });
  await queryClient.invalidateQueries({ predicate: query => query.queryKey.some(key => typeof key === "string" && key.includes("image")) });
}
