/** Photo permissions only: never reuse this for other product edits. */
export function canChangeProductPhoto(roles: readonly string[]) {
  return roles.includes("amministratore") || roles.includes("operatore");
}
export function canRemoveProductPhoto(roles: readonly string[]) {
  return roles.includes("amministratore");
}
export const PRODUCT_PHOTO_CHOICES = ["galleria", "carica", "scatta"] as const;
export function needsPhotoReplacementConfirmation(ownImageId: string | null) {
  return ownImageId !== null;
}

export function canDetachLibraryPhoto(ownImageId: string | null, canRemove: boolean) {
  return ownImageId !== null || canRemove;
}
