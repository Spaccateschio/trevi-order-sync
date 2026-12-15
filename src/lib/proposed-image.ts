/** Foto solo proposta a schermo: l'identificativo restituito è «<immagine di galleria>:proposta:<prodotto>». */
export function proposedLibraryImageId(image: { id: string; source?: string | null }): string | null {
  if (image.source !== "proposta") return null;
  const [imageId] = image.id.split(":proposta:");
  return imageId ? imageId : null;
}

/** Chiavi delle letture che mostrano le foto dei prodotti nelle card (da ricaricare dopo un salvataggio). */
export const CARD_IMAGE_QUERY_KEYS = ["shopping-extras-images", "inventory-count-images", "inventario-prodotti-immagini", "product-image-url", "shopping-catalog-images"] as const;
