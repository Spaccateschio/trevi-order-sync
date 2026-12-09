// Regole per l'immagine dell'icona dell'app (nome e icona gestiti dalla piattaforma). Funzioni pure.
export const APP_ICON_MIN_SIDE = 180;
export const APP_ICON_GOOD_SIDE = 512;
export const APP_ICON_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const APP_NAME_MAX = 12;

export type AppIconCheck =
  | { outcome: "rifiutata"; message: string }
  | { outcome: "adattata"; message: string }
  | { outcome: "avviso"; message: string }
  | { outcome: "ok"; message: string };

export function checkAppIcon(file: { type: string; width: number; height: number }): AppIconCheck {
  if (!(APP_ICON_TYPES as readonly string[]).includes(file.type)) {
    return { outcome: "rifiutata", message: "Formato non adatto: usa un’immagine PNG, JPG o WebP." };
  }
  const side = Math.min(file.width, file.height);
  if (side < APP_ICON_MIN_SIDE) {
    return { outcome: "rifiutata", message: `Immagine troppo piccola (${file.width}×${file.height}): servono almeno ${APP_ICON_MIN_SIDE}×${APP_ICON_MIN_SIDE} punti.` };
  }
  if (file.width !== file.height) {
    return { outcome: "adattata", message: `L’immagine non è quadrata (${file.width}×${file.height}): l’ho centrata su fondo blu notte senza tagliarla.` };
  }
  if (side < APP_ICON_GOOD_SIDE) {
    return { outcome: "avviso", message: `Va bene, ma è piccola (${file.width}×${file.height}): per un’icona nitida meglio ${APP_ICON_GOOD_SIDE}×${APP_ICON_GOOD_SIDE} o più.` };
  }
  return { outcome: "ok", message: `Immagine adatta (${file.width}×${file.height}).` };
}

export function checkAppName(name: string): string | null {
  const value = name.trim();
  if (!value) return "Scrivi il nome dell’app.";
  if (value.length > APP_NAME_MAX) return `Massimo ${APP_NAME_MAX} caratteri: sotto l’icona un nome più lungo viene tagliato.`;
  return null;
}
