/** Segnaposto neutro delle card senza foto: tipo di icona dalla categoria del prodotto (sola presentazione). */
export type PlaceholderKind = "frutta" | "verdura" | "erbe" | "latticini" | "bevande" | "altro";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// L'ordine conta: «Erbe aromatiche» e «Frutta secca» si riconoscono prima delle voci generiche.
const RULES: readonly (readonly [PlaceholderKind, readonly string[]])[] = [
  ["verdura", ["ortofrutta"]],
  ["erbe", ["erbe", "aromatic", "spezie", "odori"]],
  ["latticini", ["lattic", "formagg", "latte", "uova"]],
  ["bevande", ["bevand", "vino", "vini", "birr", "acqua", "succh"]],
  ["frutta", ["frutt", "agrum", "esotic"]],
  ["verdura", ["verdur", "ortagg", "ortofrutta", "insalat", "legum", "funghi", "tuber", "patat"]],
];

export function placeholderKind(category: string | null | undefined): PlaceholderKind {
  const text = normalize(category ?? "");
  if (!text.trim()) return "altro";
  return RULES.find(([, words]) => words.some((word) => text.includes(word)))?.[0] ?? "altro";
}
