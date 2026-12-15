export type EntryCartLine = {
  id: string;
  productId?: string;
  label: string;
  detail?: string;
  quantity: string;
  unitCode: string | null;
  supplierNames?: string[];
  supplierDetails?: string[];
  /** Motivo esatto quando non esiste nessuna destinazione (solo presentazione). */
  noSupplierReason?: string | null;
  /** Prodotto già in un ordine (salvato o inviato): non torna nel passaggio verso gli ordini. */
  ordered?: boolean;
  /** Momento in cui il prodotto ha ricevuto la quantità (millisecondi); null = prima che il dato esistesse. */
  addedAt?: number | null;
  error?: string | null;
};

export type EntryCartMissing = {
  id: string;
  label: string;
  detail?: string;
  /** Chiave della riga nel carrello: scrivere qui una quantità porta il prodotto tra quelli da inviare. */
  cartId?: string;
  unitCode?: string | null;
  /** Prodotto preferito dell'azienda (stessa stella dell'Inventario). */
  favorite?: boolean;
};

/**
 * Carrello della Lista: conta solo ciò che è ancora da inviare. Una riga con quantità salvata,
 * non esclusa e non interamente in ordini già inviati; le righe inviate restano solo in lista.
 */
export function cartKeepsSavedRow(row: { decidedQuantity: number | string | null | undefined; excluded: boolean; orderSent: boolean }) {
  const quantity = row.decidedQuantity === null || row.decidedQuantity === undefined ? NaN : Number(row.decidedQuantity);
  return Number.isFinite(quantity) && quantity > 0 && !row.excluded && !row.orderSent;
}

/**
 * Momento di aggiunta delle bozze sul dispositivo: chi è già presente conserva il suo, chi entra ora si accoda
 * nell'ordine ricevuto, chi non ha più quantità esce. Cambiare solo il numero non sposta la riga.
 */
export function syncCartAddedAt(previous: Readonly<Record<string, number>>, activeIds: readonly string[], now: number): Record<string, number> {
  const next: Record<string, number> = {};
  let last = Math.max(now - 1, ...Object.values(previous));
  let changed = false;
  for (const id of activeIds) {
    const known = previous[id];
    if (known !== undefined) { next[id] = known; continue; }
    last += 1;
    next[id] = last;
    changed = true;
  }
  if (!changed && Object.keys(previous).length === Object.keys(next).length) return previous as Record<string, number>;
  return next;
}

/** Carrello nell'ordine di aggiunta: il primo aggiunto in alto; senza momento noto resta prima, nell'ordine di lista. */
export function sortCartByAdded<T extends Pick<EntryCartLine, "addedAt">>(lines: readonly T[]): T[] {
  return lines
    .map((line, index) => ({ line, index }))
    .sort((a, b) => (a.line.addedAt ?? -Infinity) - (b.line.addedAt ?? -Infinity) || a.index - b.index)
    .map((entry) => entry.line);
}

export type CartSortMode = "aggiunta" | "alfabetico";

const CART_SORT_KEY = "entry-cart-sort";

/** Ordine scelto per il carrello: ordine di aggiunta (predefinito) oppure alfabetico per nome. Solo presentazione. */
export function sortCartLines<T extends Pick<EntryCartLine, "addedAt" | "label">>(lines: readonly T[], mode: CartSortMode): T[] {
  if (mode === "alfabetico") return sortCartByLabel(lines);
  return sortCartByAdded(lines);
}

/** Ordine alfabetico per nome, senza distinguere maiuscole e accenti; a parità resta l'ordine ricevuto. */
export function sortCartByLabel<T extends { label: string }>(lines: readonly T[]): T[] {
  return lines
    .map((line, index) => ({ line, index }))
    .sort((a, b) => a.line.label.localeCompare(b.line.label, "it", { sensitivity: "base", numeric: true }) || a.index - b.index)
    .map((entry) => entry.line);
}

/** Scelta dell'ordine ricordata sul dispositivo (mai condivisa né salvata nel database). */
export function readCartSortMode(): CartSortMode {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(CART_SORT_KEY) === "alfabetico" ? "alfabetico" : "aggiunta";
  } catch {
    return "aggiunta";
  }
}

export function writeCartSortMode(mode: CartSortMode): void {
  try {
    window.localStorage.setItem(CART_SORT_KEY, mode);
  } catch {
    // Dispositivo senza memoria locale: la scelta vale solo per questa apertura.
  }
}

/** Passo dei tasti − / + del carrello: una unità, mai sotto zero e senza code decimali. */
export function stepCartQuantity(current: number | null, step: number): number {
  return Math.max(0, Math.round(((current ?? 0) + step) * 1000) / 1000);
}

export type EntryCartProgress = { done: number; total: number } | null;

type DraftEnvelope<T> = { version: 1; updatedAt: string; value: T };

/** Avvisa il carrello in alto che la bozza sul dispositivo è cambiata (sola presentazione). */
function notifyEntryCartChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("efficio-entry-cart-changed"));
}

/** La bozza appartiene a una persona, a un'azienda e a una specifica lista o sessione. */
export function entryCartStorageKey(args: {
  userId: string;
  companyId: string;
  area: "lista" | "inventario";
  referenceId: string;
}) {
  return ["efficio-entry-cart", "v1", args.userId, args.companyId, args.area, args.referenceId].join(":");
}

export function readEntryCartDraft<T>(
  storage: Pick<Storage, "getItem"> | null,
  key: string,
  validate: (value: unknown) => T | null,
): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftEnvelope<unknown>>;
    return parsed.version === 1 ? validate(parsed.value) : null;
  } catch {
    return null;
  }
}

export function writeEntryCartDraft<T>(storage: Pick<Storage, "setItem"> | null, key: string, value: T) {
  if (!storage) return false;
  try {
    const envelope: DraftEnvelope<T> = { version: 1, updatedAt: new Date().toISOString(), value };
    storage.setItem(key, JSON.stringify(envelope));
    notifyEntryCartChanged();
    return true;
  } catch {
    return false;
  }
}

export function clearEntryCartDraft(storage: Pick<Storage, "removeItem"> | null, key: string) {
  if (!storage) return;
  try { storage.removeItem(key); notifyEntryCartChanged(); } catch { /* Lo storage non disponibile non blocca il lavoro. */ }
}

export function entryCartMetrics(lines: Pick<EntryCartLine, "id" | "productId" | "supplierNames">[]) {
  return {
    products: new Set(lines.map((line) => line.productId ?? line.id)).size,
    suppliers: new Set(lines.flatMap((line) => line.supplierNames ?? [])).size,
  };
}

/** Nel riepilogo una riga con più fornitori compare sotto ciascuno, sempre con la sua quantità totale. */
export function entryCartLinesBySupplier<T extends Pick<EntryCartLine, "supplierNames" | "noSupplierReason">>(lines: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const line of lines) {
    const names = [...new Set((line.supplierNames ?? []).map((name) => name.trim()).filter(Boolean))];
    for (const supplier of names.length ? names : [`Senza fornitore — ${line.noSupplierReason ?? "da scegliere sulla card"}`]) {
      groups.set(supplier, [...(groups.get(supplier) ?? []), line]);
    }
  }
  return [...groups.entries()]
    .map(([supplier, supplierLines]) => ({ supplier, lines: supplierLines }))
    .sort((left, right) => left.supplier.localeCompare(right.supplier, "it"));
}

/** Nell'anteprima l'invio multiplo comprende esclusivamente i fornitori B2B. */
export function bulkB2bSupplierNames(groups: readonly { supplier: string }[], b2bSuppliers: ReadonlySet<string>) {
  return groups.map((group) => group.supplier).filter((supplier) => b2bSuppliers.has(supplier));
}

/** Nell'invio multiplo reale entrano solo ordini B2B non ancora inviati: nessun doppio invio. */
export function bulkUnsentB2bSupplierIds(groups: readonly { supplierId: string; isB2b: boolean; sentAt: string | null }[]) {
  return groups.filter((group) => group.isB2b && !group.sentAt).map((group) => group.supplierId);
}

/**
 * La card resta modificabile anche dopo il Conferma: si blocca solo quando il prodotto
 * è in un ordine (salvato o inviato), come già fa il database sulle quote in ordine.
 */
export function shoppingCardQuantityLocked(args: { lockedAt: string | null | undefined; orderState: "ordinato" | "in_parte" | "da_ordinare" | null | undefined; unlocked: boolean }) {
  return Boolean(args.lockedAt) && Boolean(args.orderState) && args.orderState !== "da_ordinare" && !args.unlocked;
}

/** «Cosa confermi»: nuove quantità + quantità già salvate non ancora in un ordine, senza doppioni. */
export function entryCartReviewLines<T extends Pick<EntryCartLine, "id" | "ordered">>(drafts: readonly T[], confirmed: readonly T[]): T[] {
  return [...drafts, ...confirmedLinesWithoutDrafts(confirmed, drafts).filter((line) => !line.ordered)];
}

/** Una riga confermata che viene modificata passa nelle bozze, senza comparire due volte. */
export function confirmedLinesWithoutDrafts<T extends Pick<EntryCartLine, "id">>(confirmed: readonly T[], drafts: readonly Pick<EntryCartLine, "id">[]): T[] {
  const draftIds = new Set(drafts.map((line) => line.id));
  return confirmed.filter((line) => !draftIds.has(line.id));
}

/**
 * Un gruppo alla volta, richieste indipendenti in parallelo. Un rifiuto non ferma le altre righe:
 * il risultato contiene solo gli errori, associati alla loro chiave.
 */
export async function saveEntryCartInGroups<T>(args: {
  lines: T[];
  keyOf: (line: T) => string;
  worker: (line: T) => Promise<void>;
  groupSize?: number;
  onProgress?: (done: number, total: number) => void;
}) {
  const errors: Record<string, string> = {};
  const groupSize = Math.max(1, args.groupSize ?? 4);
  let done = 0;
  args.onProgress?.(0, args.lines.length);
  for (let offset = 0; offset < args.lines.length; offset += groupSize) {
    const group = args.lines.slice(offset, offset + groupSize);
    const results = await Promise.allSettled(group.map((line) => args.worker(line)));
    results.forEach((result, index) => {
      const key = args.keyOf(group[index]!);
      if (result.status === "rejected") {
        errors[key] = result.reason instanceof Error ? result.reason.message : "Salvataggio non riuscito";
      }
      done += 1;
      args.onProgress?.(done, args.lines.length);
    });
  }
  return errors;
}
