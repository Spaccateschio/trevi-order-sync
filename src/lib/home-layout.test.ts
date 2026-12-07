import { expect, it } from "vitest";
import { defaultActivities, defaultSectionOrder, moveSection, parseHomeBlocks, parseHomeLayout, resolveHome, sectionAllowed, toggleItem, type HomeBlock } from "./home-layout";

const ADMIN: HomeBlock[] = ["operations", "deliveries", "economy", "topProduct", "alerts", "hoppers", "shopping", "cash"];
const OPERATOR: HomeBlock[] = ["operations", "economy", "topProduct", "alerts", "hoppers", "shopping"];
const CARRIER: HomeBlock[] = ["deliveries"];
const BOTH = { sells: true, buys: true };

it("amministratore: tutte le sezioni, nell'ordine predefinito", () => {
  expect(resolveHome(null, ADMIN, BOTH).visible).toEqual(["operativa", "attenzione", "economico", "venduto", "attivita", "aree"]);
});
it("solo trasportatore: consegne sì; andamento economico, più venduto e attenzione mai", () => {
  const home = resolveHome(null, CARRIER, BOTH);
  expect(home.visible).toEqual(["operativa", "attivita", "aree"]);
  expect(home.indicators).toEqual(["deliveries"]);
  expect(sectionAllowed("economico", CARRIER)).toBe(false);
});
it("operatore: ordini sì, indicatore delle consegne no", () => {
  expect(resolveHome(null, OPERATOR, BOTH).indicators).toEqual(["toPrepare", "inProgress", "ready"]);
});
it("le preferenze non possono aggiungere blocchi non permessi dal ruolo", () => {
  const layout = parseHomeLayout({ order: ["economico", "venduto", "aree", "operativa"], hidden: ["economico"], hiddenIndicators: ["toPrepare"], activities: ["vendite.consegne"] });
  const home = resolveHome(layout, CARRIER, BOTH);
  expect(home.order).toEqual(["aree", "operativa", "attivita"]);
  expect(home.hidden).toEqual([]);
  expect(home.hiddenIndicators).toEqual([]);
});
it("preferenze salvate: ordine scelto, sezioni e indicatori nascosti; le sezioni nuove finiscono in coda", () => {
  const layout = parseHomeLayout({ order: ["aree", "operativa"], hidden: ["venduto"], hiddenIndicators: ["ready", "inesistente"] })!;
  const home = resolveHome(layout, ADMIN, BOTH);
  expect(home.order.slice(0, 2)).toEqual(["aree", "operativa"]);
  expect(home.order).toHaveLength(6);
  expect(home.visible).not.toContain("venduto");
  expect(home.hiddenIndicators).toEqual(["ready"]);
  expect(layout.activities).toBeNull();
});
it("predefiniti diversi per chi compra, chi vende ed entrambi", () => {
  expect(defaultSectionOrder({ sells: false, buys: true })).toEqual(["attivita", "aree"]);
  expect(defaultSectionOrder({ sells: true, buys: false })[0]).toBe("operativa");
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
