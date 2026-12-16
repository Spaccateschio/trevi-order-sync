/** Sezioni dell'anteprima /piattaforma-anteprima: una pagina con indirizzo proprio per ogni dettaglio. Solo presentazione. */
export const PREVIEW_SECTIONS = {
  ordini: { title: "Ordini nel tempo", group: "mercato", market: true },
  aziende: { title: "Aziende e utenti", group: "mercato", market: true },
  articoli: { title: "Articoli più venduti", group: "mercato", market: true },
  prezzi: { title: "Prezzi medi", group: "mercato", market: true },
  zone: { title: "Zone", group: "mercato", market: true },
  fornitori: { title: "Fornitori attivi", group: "mercato", market: true },
  uso: { title: "Uso dell'app", group: "mercato", market: true },
  avvisi: { title: "Avvisi", group: "controllo", market: false },
  assistenza: { title: "Assistenza", group: "controllo", market: false },
  sincronizzazione: { title: "Sincronizzazione Danea", group: "controllo", market: false },
  consenso: { title: "Consenso e informativa", group: "controllo", market: false },
} as const;

export type PreviewSection = keyof typeof PREVIEW_SECTIONS;

export function toPreviewSection(value: string): PreviewSection | null {
  return value in PREVIEW_SECTIONS ? (value as PreviewSection) : null;
}

/** Aree del piano non ancora costruite: visibili nel menu come «in arrivo», senza pagina. */
export const UPCOMING_GROUPS = [
  { label: "Agenda", items: ["Calendario", "Post-it"] },
  { label: "Incassi", items: ["Andamento, saldo e stato"] },
  { label: "Marketing", items: ["Instagram", "Facebook", "Offerte e coupon", "Assistenti"] },
] as const;
