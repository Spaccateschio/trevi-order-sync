/** Both assigned sources are readable through the authorized seller image command. */
export function hasAssignedCatalogImage(product: { product_images?: { id: string } | null; library_image_id?: string | null } | null | undefined): boolean {
  return Boolean(product?.product_images || product?.library_image_id);
}