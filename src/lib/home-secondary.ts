/** Blocchi secondari della home (home_secondary): andamento del periodo, più venduto, lista della spesa, tramogge e preferenze. Solo mappatura e testi. */
import { parseHomeBlocks, parseHomeLayout, type HomeBlock, type HomeLayout } from "./home-layout";
import { parseShoppingCurrent, shoppingCardText, type ShoppingCurrent } from "./shopping-current";

export const HOME_PERIODS = { oggi: "Oggi", ieri: "Ieri", settimana: "Settimana", mese: "Mese" } as const;
export type HomePeriod = keyof typeof HOME_PERIODS;
/** Come si legge il periodo dentro una frase. */
export const HOME_PERIOD_TEXT: Record<HomePeriod, string> = { oggi: "di oggi", ieri: "di ieri", settimana: "da lunedì", mese: "dal giorno 1 del mese" };

export type HomeTopProduct = { name: string; qty: number; um: string | null; value: number | null };
export type HomeHoppers = { total: number; occupied: number; free: number; online: number; offline: number };
export type HomeSecondary = {
  blocks: HomeBlock[];
  canSeeAmounts: boolean;
  sells: boolean;
  buys: boolean;
  /** null = non consegnato dal database (ruolo senza permesso). */
  invoiced: number | null;
  collected: number | null;
  topProduct: HomeTopProduct | null;
  /** null = nessuna lista aperta o blocco non visibile. */
  shoppingItems: number | null;
  /** Lista corrente con la stessa regola della pagina; null = blocco non visibile o dato assente. */
  shopping: ShoppingCurrent | null;
  hoppers: HomeHoppers | null;
  layout: HomeLayout | null;
};

const numberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

export function parseHomeSecondary(raw: unknown): HomeSecondary | null {
  const row = record(raw);
  if (!row) return null;
  const canSeeAmounts = row["canSeeAmounts"] === true;
  const blocks = parseHomeBlocks(row["blocks"]);
  // Senza un sì esplicito del database gli importi restano nascosti.
  const amount = (value: unknown) => (canSeeAmounts && blocks.includes("economy") ? numberOrNull(value) : null);
  const top = record(row["topProduct"]);
  const topName = top && typeof top["name"] === "string" ? top["name"].trim() : "";
  const topQty = top ? numberOrNull(top["qty"]) : null;
  const hop = record(row["hoppers"]);
  const shop = record(row["shopping"]);
  return {
    blocks,
    canSeeAmounts,
    sells: row["sells"] === true,
    buys: row["buys"] === true,
    invoiced: amount(row["invoiced"]),
    collected: amount(row["collected"]),
    topProduct: top && topName && topQty !== null
      ? { name: topName, qty: topQty, um: typeof top["um"] === "string" && top["um"].trim() ? top["um"].trim() : null, value: canSeeAmounts ? numberOrNull(top["value"]) : null }
      : null,
    shoppingItems: shop ? numberOrNull(shop["items"]) : null,
    shopping: parseShoppingCurrent(shop),
    hoppers: hop ? { total: numberOrNull(hop["total"]) ?? 0, occupied: numberOrNull(hop["occupied"]) ?? 0, free: numberOrNull(hop["free"]) ?? 0, online: numberOrNull(hop["online"]) ?? 0, offline: numberOrNull(hop["offline"]) ?? 0 } : null,
    layout: parseHomeLayout(row["layout"]),
  };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Testi reali delle attività: null quando il dato non c'è, così resta la descrizione di sempre. */
export function preparationInfo(toPrepare: number | null) {
  return toPrepare === null ? null : toPrepare === 0 ? "Nessun ordine da preparare" : plural(toPrepare, "ordine da preparare", "ordini da preparare");
}
export function shoppingInfo(items: number | null) {
  return items === null ? null : items === 0 ? "Nessun articolo da acquistare" : plural(items, "articolo da acquistare", "articoli da acquistare");
}
/** Card Consegne: «da consegnare» conta solo i DDT con stato comunicato e non consegnati; i DDT senza stato non sono mai «da fare». */
export function deliveriesInfo(pending: number | null, unreported: number | null = null) {
  if (pending === null) return null;
  if (pending > 0) return `${pending} da consegnare`;
  if (unreported !== null && unreported > 0) return `Stato non comunicato per ${unreported} DDT`;
  return "Nessuna consegna da fare";
}
/** Barra delle consegne: «4 consegnate · 77 DDT di oggi». */
export function deliveriesBarText(delivered: number, total: number) {
  return `${plural(delivered, "consegnata", "consegnate")} · ${total} DDT di oggi`;
}
/** Riga grigia sotto la barra: null quando Incassi ha comunicato lo stato di tutti i DDT. */
export function deliveriesUnreportedText(unreported: number | null) {
  return unreported !== null && unreported > 0 ? `${unreported} senza stato da Incassi` : null;
}
export function hoppersInfo(hoppers: HomeHoppers | null) {
  if (!hoppers || hoppers.total === 0) return null;
  return [
    plural(hoppers.total, "postazione", "postazioni"),
    plural(hoppers.online, "collegata", "collegate"),
    `${plural(hoppers.free, "libera", "libere")}, ${plural(hoppers.occupied, "occupata", "occupate")}`,
    hoppers.offline > 0 ? `${hoppers.offline} offline` : null,
  ].filter(Boolean).join(" · ");
}

const quantity = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });
export function topProductQuantity(top: HomeTopProduct) {
  return [quantity.format(top.qty), top.um].filter(Boolean).join(" ");
}
/** Criterio dichiarato accanto al prodotto: per quantità, dentro una sola unità di misura. */
export function topProductCriterion(top: HomeTopProduct, period: HomePeriod) {
  return `Primo per quantità tra i prodotti venduti ${top.um ? `a ${top.um}` : "senza unità"} nei DDT ${HOME_PERIOD_TEXT[period]} arrivati in app`;
}

/** Numero grande di una card di «Le tue attività». value null = nessun numero (parla la riga); «—» = dato assente, mai «0» al suo posto.
 *  description = riga sempre visibile sotto il titolo; alert = avviso al posto del numero. */
export type ActivityStat = { value: string | null; caption: string | null; line: string | null; description?: string | null; alert?: string | null };
export type ActivityData = { toPrepare: number | null; shoppingItems: number | null; shopping?: ShoppingCurrent | null; /** Numero del carrello in testata (salvati da inviare + bozze sul dispositivo). */ cartCount?: number | null; pending: number | null; unreported: number | null; hoppers: HomeHoppers | null };

/** null per le attività senza un dato proprio: restano con lo stile di sempre. */
export function activityStat(key: string, data: ActivityData): ActivityStat | null {
  const count = (value: number | null) => (value === null ? "—" : String(value));
  switch (key) {
    case "vendite.preparazione":
      return { value: count(data.toPrepare), caption: "Da preparare", line: null, description: preparationInfo(data.toPrepare) };
    case "acquisti.lista-spesa": {
      // Stessa lista e stessa regola della pagina: mai un numero per una lista già ordinata o passata.
      const card = shoppingCardText(data.shopping ?? null);
      if (card) {
        // Stesso numero del carrello in testata; con zero nessun numero, solo la riga.
        const cart = data.cartCount ?? null;
        const value = card.alert ? null : cart === null ? card.value : cart > 0 ? String(cart) : null;
        const sameAsList = data.shopping?.state === "corrente" && cart === data.shopping.toOrder;
        const description = cart !== null && cart > 0 && !card.alert && !sameAsList ? `${cart} ${cart === 1 ? "prodotto" : "prodotti"} con quantità da inviare` : card.description;
        return { value, caption: value === null ? null : "Da ordinare", line: null, description, alert: card.alert };
      }
      return { value: count(data.shoppingItems), caption: "Da acquistare", line: null, description: shoppingInfo(data.shoppingItems) };
    }
    case "vendite.consegne":
      // I DDT senza stato da Incassi non sono «da consegnare»: se non c'è altro, lo dice la riga.
      if (data.pending === 0 && data.unreported !== null && data.unreported > 0) return { value: null, caption: null, line: `Stato non comunicato per ${data.unreported} DDT`, description: `Stato non comunicato per ${data.unreported} DDT` };
      return { value: count(data.pending), caption: "Da consegnare", line: null, description: deliveriesInfo(data.pending, data.unreported) };
    case "impostazioni.tramogge": {
      const h = data.hoppers;
      if (!h || h.total === 0) return { value: "—", caption: "Linea", line: null, description: "Nessuna postazione attiva" };
      const line = `${plural(h.online, "collegata", "collegate")} · ${plural(h.free, "libera", "libere")}, ${plural(h.occupied, "occupata", "occupate")}`;
      return { value: h.online > 0 ? "Online" : "Offline", caption: "Linea", line, description: line };
    }
    default:
      return null;
  }
}
