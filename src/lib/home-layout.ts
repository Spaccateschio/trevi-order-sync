/** Home personalizzabile: regole pure su blocchi, sezioni e preferenze. Chi vede cosa lo decide solo il database (home_visible_blocks). */
import type { ModuleKey } from "./navigation";

export const HOME_BLOCKS = ["operations", "deliveries", "economy", "topProduct", "alerts", "hoppers", "shopping", "cash", "salesChart", "deliveriesChart"] as const;
export type HomeBlock = (typeof HOME_BLOCKS)[number];

export type HomeSectionKey = "operativa" | "economico" | "venduto" | "attenzione" | "attivita" | "aree" | "graficoVenduto" | "graficoConsegne";
export type HomeIndicatorKey = "toPrepare" | "inProgress" | "ready" | "deliveries";
export type HomeCapabilities = { sells: boolean; buys: boolean };

/** blocks: basta uno dei blocchi elencati; null = sezione di sola navigazione, sempre disponibile. */
export const HOME_SECTIONS: Record<HomeSectionKey, { label: string; blocks: HomeBlock[] | null }> = {
  operativa: { label: "Situazione operativa", blocks: ["operations", "deliveries"] },
  attenzione: { label: "Attenzione", blocks: ["alerts"] },
  economico: { label: "Andamento economico", blocks: ["economy", "cash"] },
  venduto: { label: "Prodotto più venduto", blocks: ["topProduct"] },
  attivita: { label: "Le tue attività", blocks: null },
  aree: { label: "Vai a", blocks: null },
  graficoVenduto: { label: "Importi venduti", blocks: ["salesChart"] },
  graficoConsegne: { label: "Consegne fatte", blocks: ["deliveriesChart"] },
};

export const HOME_INDICATORS: Record<HomeIndicatorKey, { label: string; block: HomeBlock }> = {
  toPrepare: { label: "Da preparare", block: "operations" },
  inProgress: { label: "In lavorazione", block: "operations" },
  ready: { label: "Pronti", block: "operations" },
  deliveries: { label: "Consegne di oggi", block: "deliveries" },
};

/** Riquadri in alto tolti dalla Home (richiesta del 7/12): al loro posto ci sono le card colorate di «Le tue attività». Le chiavi restano valide nelle preferenze già salvate. */
export const RETIRED_INDICATORS: readonly HomeIndicatorKey[] = ["toPrepare", "inProgress", "ready"];

/** shown: sezioni che partono nascoste e che l'utente ha acceso. */
export type HomeLayout = { order: HomeSectionKey[]; hidden: HomeSectionKey[]; shown: HomeSectionKey[]; hiddenIndicators: HomeIndicatorKey[]; activities: ModuleKey[] | null };
export const EMPTY_HOME_LAYOUT: HomeLayout = { order: [], hidden: [], shown: [], hiddenIndicators: [], activities: null };

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const isSection = (key: string): key is HomeSectionKey => key in HOME_SECTIONS;
const isIndicator = (key: string): key is HomeIndicatorKey => key in HOME_INDICATORS;

export function parseHomeBlocks(raw: unknown): HomeBlock[] {
  return strings(raw).filter((key): key is HomeBlock => (HOME_BLOCKS as readonly string[]).includes(key));
}

/** null quando non ci sono preferenze salvate: valgono i predefiniti. */
export function parseHomeLayout(raw: unknown): HomeLayout | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  return {
    order: strings(row["order"]).filter(isSection),
    hidden: strings(row["hidden"]).filter(isSection),
    shown: strings(row["shown"]).filter(isSection),
    hiddenIndicators: strings(row["hiddenIndicators"]).filter(isIndicator),
    activities: Array.isArray(row["activities"]) ? (strings(row["activities"]) as ModuleKey[]) : null,
  };
}

/** Ordine predefinito, diverso per chi vende, chi compra o entrambi. */
export function defaultSectionOrder({ sells, buys }: HomeCapabilities): HomeSectionKey[] {
  if (sells && buys) return ["attivita", "operativa", "attenzione", "economico", "venduto", "graficoVenduto", "graficoConsegne", "aree"];
  if (sells) return ["attivita", "operativa", "attenzione", "economico", "venduto", "aree", "graficoVenduto", "graficoConsegne"];
  return ["attivita", "aree"];
}

/** Attività proposte se l'utente non ne ha scelte; poi si tengono solo quelle a cui ha accesso. */
export function defaultActivities({ sells, buys }: HomeCapabilities): ModuleKey[] {
  const selling: ModuleKey[] = ["vendite.preparazione", "vendite.consegne", "impostazioni.tramogge", "vendite.ordini-clienti", "vendite.clienti", "vendite.prodotti"];
  const buying: ModuleKey[] = ["acquisti.lista-spesa", "acquisti.ordini", "acquisti.inventario", "acquisti.fornitori", "acquisti.prodotti", "acquisti.catalogo"];
  if (sells && buys) return ["vendite.preparazione", "acquisti.lista-spesa", "vendite.consegne", "impostazioni.tramogge", ...buying.slice(1), ...selling.slice(3)];
  return sells ? selling : buying;
}

export function sectionAllowed(key: HomeSectionKey, blocks: readonly HomeBlock[]) {
  const needed = HOME_SECTIONS[key].blocks;
  return needed === null || needed.some((block) => blocks.includes(block));
}

/** Sezioni che partono nascoste: il grafico delle consegne per chi non vede gli importi (solo trasportatore); le accende da «Personalizza Home». */
export function defaultHiddenSections(blocks: readonly HomeBlock[]): HomeSectionKey[] {
  return blocks.includes("deliveriesChart") && !blocks.includes("salesChart") ? ["graficoConsegne"] : [];
}

export type ResolvedHome = {
  /** Tutte le sezioni permesse, nell'ordine scelto: è l'elenco di «Personalizza Home». */
  order: HomeSectionKey[];
  /** Le sezioni da mostrare: permesse e non nascoste. */
  visible: HomeSectionKey[];
  hidden: HomeSectionKey[];
  /** Sezioni che partono nascoste e sono accese. */
  shown: HomeSectionKey[];
  indicators: HomeIndicatorKey[];
  hiddenIndicators: HomeIndicatorKey[];
};

/** Un blocco non permesso dal ruolo non entra mai nella home, nemmeno se le preferenze lo citano. */
export function resolveHome(layout: HomeLayout | null, blocks: readonly HomeBlock[], capabilities: HomeCapabilities): ResolvedHome {
  const defaults = defaultSectionOrder(capabilities);
  const all = (Object.keys(HOME_SECTIONS) as HomeSectionKey[]).filter((key) => sectionAllowed(key, blocks));
  const chosen = (layout?.order ?? []).filter((key) => all.includes(key));
  const rest = [...defaults, ...all].filter((key) => all.includes(key) && !chosen.includes(key));
  const order = [...new Set([...chosen, ...rest])];
  const startHidden = defaultHiddenSections(blocks).filter((key) => order.includes(key));
  const shown = (layout?.shown ?? []).filter((key) => startHidden.includes(key));
  const hidden = [...new Set([...(layout?.hidden ?? []).filter((key) => order.includes(key)), ...startHidden.filter((key) => !shown.includes(key))])];
  const indicators = (Object.keys(HOME_INDICATORS) as HomeIndicatorKey[]).filter((key) => blocks.includes(HOME_INDICATORS[key].block) && !RETIRED_INDICATORS.includes(key));
  const hiddenIndicators = (layout?.hiddenIndicators ?? []).filter((key) => indicators.includes(key));
  return { order, visible: order.filter((key) => !hidden.includes(key)), hidden, shown, indicators, hiddenIndicators };
}

/** Mostra o nasconde una sezione: per quelle che partono nascoste la scelta di accenderle si salva in «shown». */
export function toggleSection(resolved: ResolvedHome, key: HomeSectionKey, blocks: readonly HomeBlock[]): Pick<HomeLayout, "hidden" | "shown"> {
  const hidden = toggleItem(resolved.hidden, key);
  return { hidden, shown: defaultHiddenSections(blocks).filter((item) => resolved.order.includes(item) && !hidden.includes(item)) };
}

export function moveSection(order: HomeSectionKey[], key: HomeSectionKey, delta: -1 | 1) {
  const from = order.indexOf(key);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= order.length) return order;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, key);
  return next;
}

export function toggleItem<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
}
