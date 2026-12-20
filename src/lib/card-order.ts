/** Ordine delle card di Inventario e Lista della Spesa: sola presentazione, non tocca quantità, fornitori o ordini. */
export type CardOrderMode = "personalizzata" | "alfabetico" | "categoria" | "settore" | "fornitore";

export type OrderableCard = { id: string; name: string; category: string; sector: string; supplier: string };

export const CARD_ORDER_MODES: readonly { value: CardOrderMode; label: string; hint: string }[] = [
  { value: "personalizzata", label: "Posizione personalizzata", hint: "Decidi tu, prodotto per prodotto." },
  { value: "alfabetico", label: "Alfabetico", hint: "Dalla A alla Z." },
  { value: "categoria", label: "Per categoria", hint: "Frutta, verdura, ecc." },
  { value: "settore", label: "Per settore", hint: "Cucina, bar, ecc." },
  { value: "fornitore", label: "Per fornitore", hint: "Un fornitore dopo l'altro." },
];

const byName = (a: OrderableCard, b: OrderableCard) => a.name.localeCompare(b.name, "it");

/** Gruppo mostrato come intestazione; null quando l'ordine non ha gruppi. */
export function cardGroup(card: OrderableCard, mode: CardOrderMode): string | null {
  if (mode === "categoria") return card.category;
  if (mode === "settore") return card.sector;
  if (mode === "fornitore") return card.supplier;
  return null;
}

/** Con la posizione personalizzata i prodotti non ancora sistemati restano in fondo, nell'ordine in cui arrivano. */
export function sortCards<T extends OrderableCard>(cards: readonly T[], mode: CardOrderMode, custom: readonly string[]): T[] {
  if (mode === "personalizzata") {
    const position = new Map(custom.map((id, index) => [id, index]));
    return cards
      .map((card, index) => ({ card, index }))
      .sort((a, b) => {
        const pa = position.get(a.card.id);
        const pb = position.get(b.card.id);
        if (pa !== undefined && pb !== undefined) return pa - pb;
        if (pa !== undefined) return -1;
        if (pb !== undefined) return 1;
        return a.index - b.index;
      })
      .map((entry) => entry.card);
  }
  if (mode === "alfabetico") return [...cards].sort(byName);
  return [...cards].sort((a, b) => (cardGroup(a, mode) ?? "").localeCompare(cardGroup(b, mode) ?? "", "it") || byName(a, b));
}

/** Sposta una card di un posto (delta ±1) oppure in cima ("top"); fuori dai limiti l'ordine resta com'è. */
export function moveCard(order: readonly string[], id: string, step: -1 | 1 | "top"): string[] {
  const from = order.indexOf(id);
  if (from < 0) return [...order];
  const to = step === "top" ? 0 : from + step;
  if (to < 0 || to >= order.length || to === from) return [...order];
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** Reorders only visible products, preserving hidden products and their slots. */
export function mergeCardMove(saved: readonly string[], visible: readonly string[], id: string, step: -1 | 1 | "top"): string[] {
  const ids = [...new Set(visible)];
  const full = [...new Set([...saved, ...ids])];
  const moved = moveCard(ids, id, step);
  const shown = new Set(ids);
  let index = 0;
  return full.map((value) => shown.has(value) ? moved[index++]! : value);
}
