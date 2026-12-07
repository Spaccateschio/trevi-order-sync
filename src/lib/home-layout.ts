/** Home personalizzabile: regole pure su blocchi, sezioni e preferenze. Chi vede cosa lo decide solo il database (home_visible_blocks). */
import type { ModuleKey } from "./navigation";

export const HOME_BLOCKS = ["operations", "deliveries", "economy", "topProduct", "alerts", "hoppers", "shopping", "cash", "salesChart", "deliveriesChart"] as const;
export type HomeBlock = (typeof HOME_BLOCKS)[number];

export type HomeIndicatorKey = "toPrepare" | "inProgress" | "ready" | "deliveries";
/** I quattro riquadri operativi sono blocchi a sé (richiesta del 7/12): si spostano come le altre sezioni, si accendono come indicatori. */
export type HomeSectionKey = HomeIndicatorKey | "economico" | "venduto" | "attenzione" | "attivita" | "aree" | "graficoVenduto" | "graficoConsegne";
export type HomeCapabilities = { sells: boolean; buys: boolean };

/** blocks: basta uno dei blocchi elencati; null = sezione di sola navigazione, sempre disponibile. */
export const HOME_SECTIONS: Record<HomeSectionKey, { label: string; blocks: HomeBlock[] | null }> = {
  toPrepare: { label: "Da preparare", blocks: ["operations"] },
  inProgress: { label: "In lavorazione", blocks: ["operations"] },
  ready: { label: "Pronti", blocks: ["operations"] },
  deliveries: { label: "Consegne di oggi", blocks: ["deliveries"] },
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

/** Riquadri in alto che partono spenti (richiesta del 7/12): in cima ci sono le card colorate di «Le tue attività»; chi li vuole li accende da «Personalizza Home». */
export const DEFAULT_HIDDEN_INDICATORS: readonly HomeIndicatorKey[] = ["toPrepare", "inProgress", "ready"];

/** shown / shownIndicators: sezioni e riquadri che partono nascosti e che l'utente ha acceso. */
export type HomeLayout = { order: HomeSectionKey[]; hidden: HomeSectionKey[]; shown: HomeSectionKey[]; hiddenIndicators: HomeIndicatorKey[]; shownIndicators: HomeIndicatorKey[]; activities: ModuleKey[] | null };
export const EMPTY_HOME_LAYOUT: HomeLayout = { order: [], hidden: [], shown: [], hiddenIndicators: [], shownIndicators: [], activities: null };

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const isSection = (key: string): key is HomeSectionKey => key in HOME_SECTIONS;
export const isIndicator = (key: string): key is HomeIndicatorKey => key in HOME_INDICATORS;
const INDICATOR_KEYS = Object.keys(HOME_INDICATORS) as HomeIndicatorKey[];
/** Preferenze salvate prima del 7/12: la sezione unica «operativa» vale come i quattro riquadri, nello stesso punto. */
const LEGACY_OPERATIVA = "operativa";

export function parseHomeBlocks(raw: unknown): HomeBlock[] {
  return strings(raw).filter((key): key is HomeBlock => (HOME_BLOCKS as readonly string[]).includes(key));
}

/** null quando non ci sono preferenze salvate: valgono i predefiniti. */
export function parseHomeLayout(raw: unknown): HomeLayout | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  // Se la vecchia sezione unica era nascosta, restano nascosti tutti e quattro i riquadri.
  const legacyHidden = strings(row["hidden"]).includes(LEGACY_OPERATIVA);
  return {
    order: [...new Set(strings(row["order"]).flatMap((key) => (key === LEGACY_OPERATIVA ? INDICATOR_KEYS : [key])).filter(isSection))],
    hidden: strings(row["hidden"]).filter((key): key is HomeSectionKey => isSection(key) && !isIndicator(key)),
    shown: strings(row["shown"]).filter(isSection),
    hiddenIndicators: legacyHidden ? INDICATOR_KEYS : strings(row["hiddenIndicators"]).filter(isIndicator),
    shownIndicators: legacyHidden ? [] : strings(row["shownIndicators"]).filter(isIndicator),
    activities: Array.isArray(row["activities"]) ? (strings(row["activities"]) as ModuleKey[]) : null,
  };
}

/** Ordine predefinito, diverso per chi vende, chi compra o entrambi. */
export function defaultSectionOrder({ sells, buys }: HomeCapabilities): HomeSectionKey[] {
  if (sells && buys) return ["attivita", ...INDICATOR_KEYS, "attenzione", "economico", "venduto", "graficoVenduto", "graficoConsegne", "aree"];
  if (sells) return ["attivita", ...INDICATOR_KEYS, "attenzione", "economico", "venduto", "aree", "graficoVenduto", "graficoConsegne"];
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
  /** I blocchi da mostrare: permessi e non nascosti (per i riquadri decide l'interruttore dell'indicatore). */
  visible: HomeSectionKey[];
  hidden: HomeSectionKey[];
  /** Sezioni che partono nascoste e sono accese. */
  shown: HomeSectionKey[];
  indicators: HomeIndicatorKey[];
  hiddenIndicators: HomeIndicatorKey[];
  /** Riquadri che partono spenti e sono accesi. */
  shownIndicators: HomeIndicatorKey[];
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
  const hidden = [...new Set([...(layout?.hidden ?? []).filter((key) => order.includes(key) && !isIndicator(key)), ...startHidden.filter((key) => !shown.includes(key))])];
  const indicators = (Object.keys(HOME_INDICATORS) as HomeIndicatorKey[]).filter((key) => blocks.includes(HOME_INDICATORS[key].block));
  const shownIndicators = (layout?.shownIndicators ?? []).filter((key) => indicators.includes(key) && DEFAULT_HIDDEN_INDICATORS.includes(key));
  const hiddenIndicators = indicators.filter((key) => DEFAULT_HIDDEN_INDICATORS.includes(key) ? !shownIndicators.includes(key) : (layout?.hiddenIndicators ?? []).includes(key));
  return { order, visible: order.filter((key) => (isIndicator(key) ? !hiddenIndicators.includes(key) : !hidden.includes(key))), hidden, shown, indicators, hiddenIndicators, shownIndicators };
}

/** Mostra o nasconde una sezione: per quelle che partono nascoste la scelta di accenderle si salva in «shown». */
export function toggleSection(resolved: ResolvedHome, key: HomeSectionKey, blocks: readonly HomeBlock[]): Pick<HomeLayout, "hidden" | "shown"> {
  const hidden = toggleItem(resolved.hidden, key);
  return { hidden, shown: defaultHiddenSections(blocks).filter((item) => resolved.order.includes(item) && !hidden.includes(item)) };
}

/** Accende o spegne un riquadro: per quelli che partono spenti la scelta di accenderli si salva in «shownIndicators». */
export function toggleIndicator(resolved: ResolvedHome, key: HomeIndicatorKey): Pick<HomeLayout, "hiddenIndicators" | "shownIndicators"> {
  const hidden = toggleItem(resolved.hiddenIndicators, key);
  return {
    hiddenIndicators: hidden.filter((item) => !DEFAULT_HIDDEN_INDICATORS.includes(item)),
    shownIndicators: resolved.indicators.filter((item) => DEFAULT_HIDDEN_INDICATORS.includes(item) && !hidden.includes(item)),
  };
}

/** Sposta di un posto una voce dentro il proprio elenco (sezioni o attività scelte). */
export function moveSection<T>(order: T[], key: T, delta: -1 | 1) {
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
