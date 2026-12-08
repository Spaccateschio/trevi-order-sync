import { expect, it } from "vitest";
import { activityKey, isActivityKey, toggleIndicator, defaultActivities, defaultSectionOrder, moveSection, parseHomeBlocks, toggleSection, parseHomeLayout, resolveHome, sectionAllowed, toggleItem, EMPTY_HOME_LAYOUT, type HomeBlock, type HomeCapabilities, type HomeLayout } from "./home-layout";
import type { ModuleKey } from "./navigation";

const ADMIN: HomeBlock[] = ["operations", "deliveries", "economy", "topProduct", "alerts", "hoppers", "shopping", "cash"];
const OPERATOR: HomeBlock[] = ["operations", "economy", "topProduct", "alerts", "hoppers", "shopping"];
const CARRIER: HomeBlock[] = ["deliveries"];
const BOTH = { sells: true, buys: true };
const ACTIVITIES = defaultActivities(BOTH);
const MAIN = ACTIVITIES.slice(0, 4).map(activityKey);
const resolve = (layout: HomeLayout | null, blocks: readonly HomeBlock[], capabilities: HomeCapabilities = BOTH, activities: readonly ModuleKey[] = ACTIVITIES) => resolveHome(layout, blocks, capabilities, activities);

it("amministratore: tutte le sezioni, con le quattro attività predefinite separate", () => {
  expect(resolve(null, ADMIN).visible).toEqual([...MAIN, "deliveries", "attenzione", "economico", "venduto", "aree"]);
});
it("solo trasportatore: consegne sì; andamento economico, più venduto e attenzione mai", () => {
  const home = resolve(null, CARRIER, BOTH, ["vendite.consegne"]);
  expect(home.visible).toEqual(["activity:vendite.consegne", "deliveries", "aree"]);
  expect(home.indicators).toEqual(["deliveries"]);
  expect(sectionAllowed("economico", CARRIER)).toBe(false);
});
it("operatore: nessun indicatore delle consegne; i tre riquadri in alto partono spenti e si accendono da Personalizza", () => {
  expect(resolve(null, OPERATOR).indicators).toEqual(["toPrepare", "inProgress", "ready"]);
  const admin = resolve(null, ADMIN);
  expect(admin.hiddenIndicators).toEqual(["toPrepare", "inProgress", "ready"]);
  const on = toggleIndicator(admin, "ready");
  expect(on).toEqual({ hiddenIndicators: [], shownIndicators: ["ready"] });
  const withReady = resolve({ ...parseHomeLayout({})!, ...on }, ADMIN);
  expect(withReady.hiddenIndicators).toEqual(["toPrepare", "inProgress"]);
  expect(toggleIndicator(withReady, "ready")).toEqual({ hiddenIndicators: [], shownIndicators: [] });
  expect(toggleIndicator(withReady, "deliveries")).toEqual({ hiddenIndicators: ["deliveries"], shownIndicators: ["ready"] });
  expect(moveSection(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
});
it("le preferenze non possono aggiungere blocchi o attività non permessi dal ruolo", () => {
  const layout = parseHomeLayout({ order: ["economico", "venduto", "aree", "operativa", "activity:vendite.preparazione"], hidden: ["economico"], hiddenIndicators: ["toPrepare"], activities: ["vendite.preparazione", "vendite.consegne"] });
  const home = resolve(layout, CARRIER, BOTH, ["vendite.consegne"]);
  expect(home.order).toEqual(["aree", "deliveries", "activity:vendite.consegne"]);
  expect(home.order).not.toContain("activity:vendite.preparazione");
  expect(home.hidden).toEqual([]);
  expect(home.hiddenIndicators).toEqual([]);
});
it("preferenze salvate: ordine scelto, sezioni e indicatori nascosti; le attività nuove finiscono nel punto del vecchio gruppo", () => {
  const layout = parseHomeLayout({ order: ["aree", "operativa"], hidden: ["venduto"], hiddenIndicators: ["deliveries", "ready", "inesistente"] })!;
  const home = resolve(layout, ADMIN);
  // La vecchia sezione unica diventa i quattro riquadri, nello stesso punto.
  expect(home.order.slice(0, 5)).toEqual(["aree", "toPrepare", "inProgress", "ready", "deliveries"]);
  expect(home.order).toHaveLength(20);
  expect(home.visible).not.toContain("venduto");
  expect(home.hiddenIndicators).toEqual(["toPrepare", "inProgress", "ready", "deliveries"]);
  expect(layout.activities).toBeNull();
});
it("predefiniti diversi per chi compra, chi vende ed entrambi", () => {
  expect(defaultSectionOrder({ sells: false, buys: true })).toEqual(["attivita", "aree"]);
  expect(defaultSectionOrder({ sells: true, buys: false }).slice(0, 2)).toEqual(["attivita", "toPrepare"]);
  expect(defaultSectionOrder(BOTH).slice(0, 2)).toEqual(["attivita", "toPrepare"]);
  expect(defaultActivities({ sells: false, buys: true })[0]).toBe("acquisti.lista-spesa");
  expect(defaultActivities({ sells: true, buys: false })).not.toContain("acquisti.lista-spesa");
  expect(defaultActivities(BOTH).slice(0, 4)).toEqual(["vendite.preparazione", "acquisti.lista-spesa", "vendite.consegne", "impostazioni.tramogge"]);
  const buying = defaultActivities({ sells: false, buys: true });
  expect(resolve(null, ["shopping"], { sells: false, buys: true }, buying).visible).toEqual([...buying.slice(0, 4).map(activityKey), "aree"]);
});
it("ripristino, spostamenti e blocchi sconosciuti", () => {
  expect(parseHomeLayout(null)).toBeNull();
  expect(parseHomeBlocks(["cash", "altro", 3])).toEqual(["cash"]);
  expect(moveSection(["operativa", "aree"], "aree", -1)).toEqual(["aree", "operativa"]);
  expect(moveSection(["operativa", "aree"], "operativa", -1)).toEqual(["operativa", "aree"]);
  expect(toggleItem(["a"], "a")).toEqual([]);
  expect(toggleItem(["a"], "b")).toEqual(["a", "b"]);
});

it("grafici: di serie visibili ad amministratore e operatore; per il solo trasportatore niente importi e consegne da accendere", () => {
  const admin = resolve(null, [...ADMIN, "salesChart", "deliveriesChart"]);
  expect(admin.visible).toEqual([...MAIN, "deliveries", "attenzione", "economico", "venduto", "graficoVenduto", "graficoConsegne", "aree"]);
  expect(resolve(null, [...OPERATOR, "salesChart", "deliveriesChart"]).visible).toEqual(expect.arrayContaining(["graficoVenduto", "graficoConsegne"]));
  const blocks: HomeBlock[] = ["deliveries", "deliveriesChart"];
  const carrier = resolve(null, blocks, BOTH, ["vendite.consegne"]);
  expect(sectionAllowed("graficoVenduto", blocks)).toBe(false);
  expect(carrier.order).toContain("graficoConsegne");
  expect(carrier.order).not.toContain("graficoVenduto");
  expect(carrier.visible).not.toContain("graficoConsegne");
  // Lo accende da «Personalizza Home»: la scelta resta anche dopo altre modifiche, e si può rispegnere.
  const on = toggleSection(carrier, "graficoConsegne", blocks);
  expect(on).toEqual({ hidden: [], shown: ["graficoConsegne"] });
  const layout = parseHomeLayout({ ...on, order: carrier.order, shown: ["graficoConsegne", "graficoVenduto"] })!;
  const shown = resolve(layout, blocks, BOTH, ["vendite.consegne"]);
  expect(shown.visible).toContain("graficoConsegne");
  expect(shown.shown).toEqual(["graficoConsegne"]);
  expect(toggleSection(shown, "graficoConsegne", blocks)).toEqual({ hidden: ["graficoConsegne"], shown: [] });
  // Chi vede gli importi nasconde una sezione come sempre.
  const off = toggleSection(admin, "graficoVenduto", [...ADMIN, "salesChart", "deliveriesChart"]);
  expect(off.hidden).toContain("graficoVenduto");
  expect(off.shown).toEqual([]);
});

it("ogni riquadro operativo è un blocco a sé: si sposta dove si vuole e si vede solo se acceso", () => {
  const layout = parseHomeLayout({ order: ["ready", "attivita", "economico", "deliveries", "toPrepare"], shownIndicators: ["ready", "toPrepare"] })!;
  const home = resolve(layout, ADMIN);
  expect(home.order.slice(0, 5)).toEqual(["ready", ...MAIN]);
  expect(home.visible.slice(0, 5)).toEqual(["ready", ...MAIN]);
  expect(home.visible).not.toContain("inProgress");
  expect(home.hidden).toEqual(ACTIVITIES.slice(4).map(activityKey));
  // Il solo trasportatore non può portare nella Home i riquadri degli ordini, nemmeno se le preferenze li citano.
  expect(resolve(layout, CARRIER, BOTH, ["vendite.consegne"]).order).toEqual(["activity:vendite.consegne", "deliveries", "aree"]);
  // Preferenze vecchie con la sezione unica nascosta: restano nascosti tutti e quattro.
  const old = resolve(parseHomeLayout({ order: ["operativa", "aree"], hidden: ["operativa"], shownIndicators: ["ready"] }), ADMIN);
  expect(old.visible).toEqual(["aree", ...MAIN, "attenzione", "economico", "venduto"]);
});

it("ogni attività si sposta ovunque e si nasconde senza cambiare le altre", () => {
  const initial = resolve(null, ADMIN);
  const delivery = activityKey("vendite.consegne");
  const preparation = activityKey("vendite.preparazione");
  const order = ["venduto", delivery, "attenzione", ...initial.order.filter((key) => key !== delivery)] as HomeLayout["order"];
  const custom = resolve({ ...EMPTY_HOME_LAYOUT, order, hidden: [preparation] }, ADMIN);
  expect(custom.order.slice(0, 3)).toEqual(["venduto", delivery, "attenzione"]);
  expect(custom.visible.slice(0, 3)).toEqual(["venduto", delivery, "attenzione"]);
  expect(custom.visible).not.toContain(preparation);
  expect(custom.visible).toContain(activityKey("acquisti.lista-spesa"));
  const off = toggleSection(custom, delivery, ADMIN);
  const withoutDelivery = resolve({ ...EMPTY_HOME_LAYOUT, order: custom.order, ...off }, ADMIN);
  expect(withoutDelivery.visible).not.toContain(delivery);
  expect(withoutDelivery.visible).toContain(activityKey("acquisti.lista-spesa"));
});

it("il vecchio gruppo nascosto e le attività scelte restano rispettati durante la separazione", () => {
  const selected = parseHomeLayout({ order: ["attivita", "aree"], activities: ["vendite.consegne", "acquisti.lista-spesa"] })!;
  const home = resolve(selected, ADMIN);
  expect(home.visible.slice(0, 2)).toEqual(["activity:vendite.consegne", "activity:acquisti.lista-spesa"]);
  expect(home.visible).not.toContain("activity:vendite.preparazione");
  const hidden = resolve(parseHomeLayout({ order: ["attivita", "aree"], hidden: ["attivita"] }), ADMIN);
  expect(hidden.visible.some(isActivityKey)).toBe(false);
});
