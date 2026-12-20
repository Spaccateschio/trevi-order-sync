import { describe, expect, it } from "vitest";

import { DEMO_PEOPLE, DEMO_ZONES, addZone, toggleZoneMember, zoneTabs, zonesForPerson } from "./internal-zones-mockup";

const person = (id: string) => DEMO_PEOPLE.find((item) => item.id === id)!;

describe("zone interne", () => {
  it("una zona può avere più collaboratori e un collaboratore più zone", () => {
    expect(DEMO_ZONES.find((zone) => zone.id === "ristorante")?.memberIds).toEqual(["luca", "sara"]);
    expect(zonesForPerson(person("sara"), DEMO_ZONES).map((zone) => zone.name)).toEqual(["Ristorante", "Sala colazione"]);
  });

  it("fatta insieme mostra una sola scheda a tutti", () => {
    expect(zoneTabs("insieme", person("marta"), DEMO_ZONES)).toEqual(["Tutta l’azienda"]);
    expect(zoneTabs("insieme", person("andrea"), DEMO_ZONES)).toEqual(["Tutta l’azienda"]);
  });

  it("divisa mostra a ognuno solo le proprie zone e al titolare tutte", () => {
    expect(zoneTabs("divisa", person("marta"), DEMO_ZONES)).toEqual(["Bar"]);
    expect(zoneTabs("divisa", person("paolo"), DEMO_ZONES)).toEqual([]);
    expect(zoneTabs("divisa", person("andrea"), DEMO_ZONES)).toEqual(["Tutte le zone", "Bar", "Ristorante", "Sala colazione"]);
  });

  it("una zona spenta sparisce dalle schede ma resta nell'elenco", () => {
    const zones = DEMO_ZONES.map((zone) => (zone.id === "bar" ? { ...zone, active: false } : zone));
    expect(zones).toHaveLength(3);
    expect(zoneTabs("divisa", person("marta"), zones)).toEqual([]);
  });

  it("aggiunta e assegnazione non duplicano", () => {
    expect(addZone(DEMO_ZONES, " bar ")).toHaveLength(3);
    const added = addZone(DEMO_ZONES, "Piscina");
    expect(added[3]).toMatchObject({ name: "Piscina", active: true, memberIds: [] });
    const twice = toggleZoneMember(toggleZoneMember(added, added[3]!.id, "paolo", true), added[3]!.id, "paolo", true);
    expect(twice[3]?.memberIds).toEqual(["paolo"]);
  });
});
