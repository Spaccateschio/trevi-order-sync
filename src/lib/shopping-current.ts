/** Lista della Spesa corrente dell'azienda (shopping_current_list): una sola regola per Home e pagina. Solo mappatura e testi, nessuna lettura. */
export type ShoppingCurrentState = "corrente" | "vuota" | "ordine_inviato" | "da_chiudere" | "nessuna";
export type ShoppingCurrent = {
  state: ShoppingCurrentState;
  listId: string | null;
  /** Date AAAA-MM-GG, giorno di Roma calcolato dal database. */
  deliveryDate: string | null;
  today: string | null;
  total: number;
  withQuantity: number;
  /** Righe con quantità non ancora in un ordine inviato. */
  toOrder: number;
  suppliers: string[];
  sentAt: string | null;
};

const STATES: readonly ShoppingCurrentState[] = ["corrente", "vuota", "ordine_inviato", "da_chiudere", "nessuna"];
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : 0);
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

export function parseShoppingCurrent(raw: unknown): ShoppingCurrent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const state = STATES.find((s) => s === row["state"]);
  if (!state) return null;
  const suppliers = Array.isArray(row["suppliers"]) ? row["suppliers"].filter((n): n is string => typeof n === "string" && n.trim() !== "") : [];
  return {
    state, listId: text(row["listId"]), deliveryDate: text(row["deliveryDate"]), today: text(row["today"]),
    total: count(row["total"]), withQuantity: count(row["withQuantity"]), toOrder: count(row["toOrder"]), suppliers, sentAt: text(row["sentAt"]),
  };
}

/** La pagina apre la lista solo quando c'è ancora lavoro; dopo l'invio riparte dal prossimo acquisto vuoto. */
export function shoppingCurrentOpensList(current: ShoppingCurrent | null): string | null {
  if (!current || !current.listId) return null;
  return current.state === "corrente" || current.state === "vuota" || current.state === "da_chiudere" ? current.listId : null;
}

export type ShoppingCardText = {
  /** Numero grande; null quando parla l'avviso o la descrizione. */
  value: string | null;
  /** Avviso al posto del numero. */
  alert: string | null;
  /** Riga sempre visibile sotto il titolo. */
  description: string;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
function previousDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
/** Giorno di Roma di un istante, AAAA-MM-GG. */
function romeDay(instant: string) {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(date);
}

/** «Ordine inviato a Rossi» / «Ordini inviati a Rossi e altri 2». */
export function sentOrderText(suppliers: readonly string[]) {
  const [first, ...others] = suppliers;
  if (!first) return "Ordine inviato";
  if (others.length === 0) return `Ordine inviato a ${first}`;
  return `Ordini inviati a ${first} e ${others.length === 1 ? "un altro" : `altri ${others.length}`}`;
}

/** Testi della card Home: null = dato non arrivato (resta «—», mai uno zero inventato). */
export function shoppingCardText(current: ShoppingCurrent | null): ShoppingCardText | null {
  if (!current) return null;
  switch (current.state) {
    case "nessuna":
      return { value: null, alert: null, description: "Nessuna lista aperta" };
    case "ordine_inviato": {
      const day = current.sentAt ? romeDay(current.sentAt) : null;
      return { value: null, alert: null, description: [sentOrderText(current.suppliers), day ? `il ${shortDate(day)}` : null].filter(Boolean).join(" ") };
    }
    case "da_chiudere": {
      const day = current.deliveryDate;
      const when = day && current.today && day === previousDay(current.today) ? "di ieri" : day ? `del ${shortDate(day)}` : "passata";
      return { value: null, alert: `Lista ${when} da chiudere`, description: day ? `Consegna del ${shortDate(day)} già passata` : "Consegna già passata" };
    }
    case "vuota":
      // Con zero non si mostra alcun numero: parla la riga.
      return { value: null, alert: null, description: "Nessuna quantità inserita" };
    case "corrente":
      return { value: String(current.toOrder), alert: null, description: `${current.toOrder} da ordinare su ${plural(current.total, "prodotto", "prodotti")}` };
  }
}
