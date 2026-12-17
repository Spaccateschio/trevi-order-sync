import { describe, expect, it } from "vitest";

import { groupColorsByEmail, groupedLinkLabel, groupsByRecord } from "./customer-link-groups";

const groups = [
  { id: "g1", owner_email: "titolare@esempio.it", color: "p06" },
  { id: "g2", owner_email: "solo@esempio.it", color: "p03" },
];
const members = [
  { customer_record_id: "a", group_id: "g1" },
  { customer_record_id: "b", group_id: "g1" },
  { customer_record_id: "c", group_id: "g2" },
];

describe("gruppi reali di Associa aziende", () => {
  it("ogni cliente del gruppo vede email, colore e gli altri membri", () => {
    const byRecord = groupsByRecord(groups, members);
    expect(byRecord["a"]).toEqual({ id: "g1", ownerEmail: "titolare@esempio.it", color: "p06", members: ["a", "b"] });
    expect(byRecord["b"]).toBe(byRecord["a"]);
  });

  it("un gruppo con un solo cliente non colora la riga", () => {
    expect(groupsByRecord(groups, members)["c"]).toBeUndefined();
  });

  it("il colore si legge per email del titolare", () => {
    expect(groupColorsByEmail(groupsByRecord(groups, members))).toEqual({ "titolare@esempio.it": "p06" });
  });

  it("il gruppo non cambia lo stato vero del collegamento", () => {
    expect(groupedLinkLabel("Non collegato", 3)).toBe("Non collegato · 3");
    expect(groupedLinkLabel("Collegato", 0)).toBe("Collegato");
  });
});
