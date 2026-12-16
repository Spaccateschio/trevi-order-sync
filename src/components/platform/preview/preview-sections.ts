/** Sezioni del nuovo Pannello /piattaforma-anteprima: una pagina con indirizzo proprio per ogni dettaglio. Solo presentazione. */
export const PREVIEW_SECTIONS = {
  ordini: { title: "Ordini nel tempo", group: "mercato", market: true },
  aziende: { title: "Aziende e utenti", group: "mercato", market: true },
  articoli: { title: "Articoli più venduti", group: "mercato", market: true },
  prezzi: { title: "Prezzi medi", group: "mercato", market: true },
  zone: { title: "Zone", group: "mercato", market: true },
  fornitori: { title: "Fornitori attivi", group: "mercato", market: true },
  uso: { title: "Uso dell'app", group: "mercato", market: true },
  "ordini-nuovi": { title: "Ordini nuovi", group: "controllo", market: false },
  registro: { title: "Registro", group: "controllo", market: false },
  avvisi: { title: "Avvisi", group: "controllo", market: false },
  assistenza: { title: "Assistenza", group: "controllo", market: false },
  sincronizzazione: { title: "Sincronizzazione Danea", group: "controllo", market: false },
  consenso: { title: "Consenso e informativa", group: "controllo", market: false },
  calendario: { title: "Calendario", group: "agenda", market: false },
  "post-it": { title: "Post-it", group: "agenda", market: false },
} as const;

export type PreviewSection = keyof typeof PREVIEW_SECTIONS;

export function toPreviewSection(value: string): PreviewSection | null {
  return value in PREVIEW_SECTIONS ? (value as PreviewSection) : null;
}

/** Aree dei blocchi 2 (denaro) e 3 (marketing), non ancora costruite: visibili nel menu come «in arrivo», senza pagina. */
export const UPCOMING_GROUPS = [
  { label: "Incassi e offerte", items: ["Incassi", "Abbonamenti", "Coupon e buoni", "Offerte"] },
  { label: "Marketing", items: ["Instagram", "Facebook", "Assistenti"] },
] as const;
