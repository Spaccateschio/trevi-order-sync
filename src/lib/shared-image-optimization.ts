export async function optimizeSharedImage(file: File): Promise<string> {
 if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 12 * 1024 * 1024) throw new Error("Usa JPG, PNG o WEBP inferiore a 12 MB");
 const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
 try {
  const side = Math.min(bitmap.width, bitmap.height);
  if (side < 256 || Math.max(bitmap.width, bitmap.height) > 8000) throw new Error("L’immagine deve avere almeno 256 punti per lato e non superare 8.000 punti");
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impossibile elaborare l’immagine");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 512, 512);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.8));
  if (!blob || blob.type !== "image/webp") throw new Error("Impossibile elaborare l’immagine");
  const bytes = new Uint8Array(await blob.arrayBuffer()); let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
 } finally { bitmap.close(); }
}
