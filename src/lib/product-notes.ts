/**
 * Note per prodotto: regole pure condivise da card della Lista, scheda prodotto e scarico Danea.
 * Due note distinte e mai sincronizzate tra loro:
 *  - nota del cliente (riga della Lista + preferenza per articolo dell'azienda);
 *  - nota del fornitore sul proprio prodotto (products.customer_note), letta dal cliente collegato.
 */
export const PRODUCT_NOTE_MAX = 120;
export const PRODUCT_NOTE_HINT = "es. maturo, calibro grande, verde";

/** Testo pronto da salvare: spazi esterni tolti, vuoto = nessuna nota. */
export function cleanNote(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text ? text : null;
}

/**
 * Una nota nuova o modificata non supera 120 caratteri. Una nota già salvata più lunga
 * resta valida finché non viene cambiata: in Hub non si taglia mai nulla.
 */
export function noteTooLong(draft: string | null | undefined, saved: string | null | undefined): boolean {
  const next = cleanNote(draft);
  if (next === null || [...next].length <= PRODUCT_NOTE_MAX) return false;
  return next !== cleanNote(saved);
}

export type ProductNotePreference = {
  note: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

/** «modificata da Mario Rossi alle 12/01/2027, 09:30». Senza nome o data, solo ciò che si conosce. */
export function noteModifiedText(pref: Pick<ProductNotePreference, "updatedAt" | "updatedByName"> | null): string | null {
  if (!pref) return null;
  const when = pref.updatedAt ? new Date(pref.updatedAt) : null;
  const at =
    when && !Number.isNaN(when.getTime())
      ? when.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" })
      : null;
  const who = pref.updatedByName?.trim() || null;
  if (!who && !at) return null;
  return `modificata${who ? ` da ${who}` : ""}${at ? ` alle ${at}` : ""}`;
}

/**
 * Nota del cliente nello scarico verso Danea: al massimo 120 caratteri, con «…» finale quando viene accorciata.
 * La nota intera resta in Hub; `truncated` serve a segnalarlo nello storico degli scarichi.
 */
export function daneaCustomerNote(note: string | null | undefined): { text: string | null; truncated: boolean } {
  const clean = cleanNote(note);
  if (clean === null) return { text: null, truncated: false };
  const chars = [...clean];
  if (chars.length <= PRODUCT_NOTE_MAX) return { text: clean, truncated: false };
  return { text: `${chars.slice(0, PRODUCT_NOTE_MAX - 1).join("").trimEnd()}…`, truncated: true };
}

export type SupplierNote = { supplierName: string | null; note: string };

/** Note del fornitore per articolo del cliente (una per fornitore collegato), senza doppioni. */
export function groupSupplierNotes(
  rows: { product_id: string; supplier_name: string | null; note: string | null }[],
): Map<string, SupplierNote[]> {
  const map = new Map<string, SupplierNote[]>();
  for (const row of rows) {
    const note = cleanNote(row.note);
    if (!note) continue;
    const list = map.get(row.product_id) ?? [];
    if (!list.some((n) => n.note === note && n.supplierName === (row.supplier_name ?? null))) {
      list.push({ supplierName: row.supplier_name ?? null, note });
    }
    map.set(row.product_id, list);
  }
  return map;
}
