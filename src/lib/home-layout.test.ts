import { expect, it } from "vitest";
import { toggleIndicator, defaultActivities, defaultSectionOrder, moveSection, parseHomeBlocks, toggleSection, parseHomeLayout, resolveHome, sectionAllowed, toggleItem, type HomeBlock } from "./home-layout";

const ADMIN: HomeBlock[] = ["operations", "deliveries", "economy", "topProduct", "alerts", "hoppers", "shopping", "cash"];
const OPERATOR: HomeBlock[] = ["operations", "economy", "topProduct", "alerts", "hoppers", "shopping"];
const CARRIER: HomeBlock[] = ["deliveries"];
const BOTH = { sells: true, buys: true };

it("amministratore: tutte le sezioni, nell'ordine predefinito", () => {
  expect(resolveHome(null, ADMIN, BOTH).visible).toEqual(["attivita", "deliveries", "attenzione", "economico", "venduto", "aree"]);
});
it("solo trasportatore: consegne sì; andamento economico, più venduto e attenzione mai", () => {
  const home = resolveHome(null, CARRIER, BOTH);
  expect(home.visible).toEqual(["attivita", "deliveries", "aree"]);
  expect(home.indicators).toEqual(["deliveries"]);
  expect(sectionAllowed("economico", CARRIER)).toBe(false);
});
it("operatore: nessun indicatore delle consegne; i tre riquadri in alto partono spenti e si accendono da Personalizza", () => {
  expect(resolveHome(null, OPERATOR, BOTH).indicators).toEqual(["toPrepare", "inProgress", "ready"]);
  const admin = resolveHome(null, ADMIN, BOTH);
  expect(admin.hiddenIndicators).toEqual(["toPrepare", "inProgress", "ready"]);
  const on = toggleIndicator(admin, "ready");
  expect(on).toEqual({ hiddenIndicators: [], shownIndicators: ["ready"] });
  const withReady = resolveHome({ ...parseHomeLayout({})!, ...on }, ADMIN, BOTH);
  expect(withReady.hiddenIndicators).toEqual(["toPrepare", "inProgress"]);
  expect(toggleIndicator(withReady, "ready")).toEqual({ hiddenIndicators: [], shownIndicators: [] });
  expect(toggleIndicator(withReady, "deliveries")).toEqual({ hiddenIndicators: ["deliveries"], shownIndicators: ["ready"] });
  expect(moveSection(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
});
it("le preferenze non possono aggiungere blocchi non permessi dal ruolo", () => {
  const layout = parseHomeLayout({ order: ["economico", "venduto", "aree", "operativa"], hidden: ["economico"], hiddenIndicators: ["toPrepare"], activities: ["vendite.consegne"] });
  const home = resolveHome(layout, CARRIER, BOTH);
  expect(home.order).toEqual(["aree", "deliveries", "attivita"]);
  expect(home.hidden).toEqual([]);
  expect(home.hiddenIndicators).toEqual([]);
});
it("preferenze salvate: ordine scelto, sezioni e indicatori nascosti; le sezioni nuove finiscono in coda", () => {
  const layout = parseHomeLayout({ order: ["aree", "operativa"], hidden: ["venduto"], hiddenIndicators: ["deliveries", "ready", "inesistente"] })!;
  const home = resolveHome(layout, ADMIN, BOTH);
  // La vecchia sezione unica diventa i quattro riquadri, nello stesso punto.
  expect(home.order.slice(0, 5)).toEqual(["aree", "toPrepare", "inProgress", "ready", "deliveries"]);
  expect(home.order).toHaveLength(9);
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
  expect(resolveHome(null, ["shopping"], { sells: false, buys: true }).visible).toEqual(["attivita", "aree"]);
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
  const admin = resolveHome(null, [...ADMIN, "salesChart", "deliveriesChart"], BOTH);
  expect(admin.visible).toEqual(["attivita", "deliveries", "attenzione", "economico", "venduto", "graficoVenduto", "graficoConsegne", "aree"]);
  expect(resolveHome(null, [...OPERATOR, "salesChart", "deliveriesChart"], BOTH).visible).toEqual(expect.arrayContaining(["graficoVenduto", "graficoConsegne"]));
  const blocks: HomeBlock[] = ["deliveries", "deliveriesChart"];
  const carrier = resolveHome(null, blocks, BOTH);
  expect(sectionAllowed("graficoVenduto", blocks)).toBe(false);
  expect(carrier.order).toContain("graficoConsegne");
  expect(carrier.order).not.toContain("graficoVenduto");
  expect(carrier.visible).not.toContain("graficoConsegne");
  // Lo accende da «Personalizza Home»: la scelta resta anche dopo altre modifiche, e si può rispegnere.
  const on = toggleSection(carrier, "graficoConsegne", blocks);
  expect(on).toEqual({ hidden: [], shown: ["graficoConsegne"] });
  const layout = parseHomeLayout({ ...on, order: carrier.order, shown: ["graficoConsegne", "graficoVenduto"] })!;
  const shown = resolveHome(layout, blocks, BOTH);
  expect(shown.visible).toContain("graficoConsegne");
  expect(shown.shown).toEqual(["graficoConsegne"]);
  expect(toggleSection(shown, "graficoConsegne", blocks)).toEqual({ hidden: ["graficoConsegne"], shown: [] });
  // Chi vede gli importi nasconde una sezione come sempre.
  expect(toggleSection(admin, "graficoVenduto", [...ADMIN, "salesChart", "deliveriesChart"])).toEqual({ hidden: ["graficoVenduto"], shown: [] });
});

it("ogni riquadro operativo è un blocco a sé: si sposta dove si vuole e si vede solo se acceso", () => {
  const layout = parseHomeLayout({ order: ["ready", "attivita", "economico", "deliveries", "toPrepare"], shownIndicators: ["ready", "toPrepare"] })!;
  const home = resolveHome(layout, ADMIN, BOTH);
  expect(home.order.slice(0, 5)).toEqual(["ready", "attivita", "economico", "deliveries", "toPrepare"]);
  expect(home.visible.slice(0, 5)).toEqual(["ready", "attivita", "economico", "deliveries", "toPrepare"]);
  expect(home.visible).not.toContain("inProgress");
  expect(home.hidden).toEqual([]);
  // Il solo trasportatore non può portare nella Home i riquadri degli ordini, nemmeno se le preferenze li citano.
  expect(resolveHome(layout, CARRIER, BOTH).order).toEqual(["attivita", "deliveries", "aree"]);
  // Preferenze vecchie con la sezione unica nascosta: restano nascosti tutti e quattro.
  const old = resolveHome(parseHomeLayout({ order: ["operativa", "aree"], hidden: ["operativa"], shownIndicators: ["ready"] }), ADMIN, BOTH);
  expect(old.visible).toEqual(["aree", "attivita", "attenzione", "economico", "venduto"]);
});
