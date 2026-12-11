/** Aspetto della scheda in base alla quantità: sola presentazione, nessun dato letto o scritto. */
export type QuantityLook = "vuota" | "bozza" | "salvata";

/** Una scheda è «in lista» solo con una quantità maggiore di zero; «Non acquistare», zero e righe già inviate restano neutre. */
export function quantityLook(args: { quantity: number | null | undefined; saved: boolean; excluded?: boolean; sentOrder?: boolean }): QuantityLook {
  if (args.excluded || args.sentOrder) return "vuota";
  const q = args.quantity;
  if (q === null || q === undefined || !Number.isFinite(q) || q <= 0) return "vuota";
  return args.saved ? "salvata" : "bozza";
}

/** Solo bordo e fascia (verde del tema): la tinta del fornitore resta lo sfondo della scheda. */
export const QUANTITY_LOOK_CLASS: Record<QuantityLook, string> = {
  vuota: "",
  bozza: "border-success border-dashed border-t-[5px] bg-card",
  salvata: "border-success border-t-[5px] bg-card",
};

/** «Assegnazione da verificare» ha senso solo con una quantità indicata e fuori da un ordine: senza quantità non c'è nulla da verificare. */
export function showAssignmentWarning(args: { status: string; decidedQuantity: number | null; inOrder: boolean }): boolean {
  return args.status === "da_verificare" && args.decidedQuantity !== null && !args.inOrder;
}

/** Riga con tutte le quote in ordini inviati e nessuna nuova bozza: la quantità torna vuota e resta la nota «Già ordinato». */
export function sentOrderNote(args: { quantity: number | null; unit: string; numbers: readonly string[]; format: (n: number) => string }): string | null {
  if (args.quantity === null || args.quantity <= 0) return null;
  const numbers = [...new Set(args.numbers.filter(Boolean))];
  return `Già ordinato ${args.format(args.quantity)} ${args.unit}`.trim() + (numbers.length ? ` · ${numbers.join(", ")}` : "");
}
