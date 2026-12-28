import { describe, expect, it } from "vitest";
import {
  DEFAULT_BOX_LABEL_SETTINGS,
  boxLabelCount,
  boxLabelLines,
  boxLabelPackages,
  boxLabelsHtml,
  sanitizeBoxLabelSettings,
} from "./preparation-labels";

const order = {
  id: "ordine-prova",
  number: "PREP-1",
  customer: "Trattoria <Da Lino>",
  deliveryDate: "2026-12-28",
  timeFrom: "07:30:00",
  timeTo: null,
  address: "Via Roma 1",
};
const all = {
  ...DEFAULT_BOX_LABEL_SETTINGS,
  fields: { customer: true, packages: true, deliveryDate: true, deliveryTime: true, address: true, orderNumber: true },
};

describe("etichette box", () => {
  it("tre casse: tre etichette numerate «Collo 1 di 3» … «Collo 3 di 3»", () => {
    expect(boxLabelCount(3, all)).toBe(3);
    expect(boxLabelLines(order, all, 1, 3)[1]?.text).toBe("Collo 1 di 3");
    expect(boxLabelLines(order, all, 3, 3)[1]?.text).toBe("Collo 3 di 3");
    expect(boxLabelsHtml(order, 3, all).match(/class="label"/g)).toHaveLength(3);
  });
  it("etichetta unica: una sola con il totale dei colli", () => {
    const single = { ...all, perBox: false };
    expect(boxLabelCount(3, single)).toBe(1);
    expect(boxLabelLines(order, single, 1, 3)[1]?.text).toBe("3 colli");
    expect(boxLabelLines(order, single, 1, 1)[1]?.text).toBe("1 collo");
  });
  it("stampa solo ciò che l'utente ha scelto", () => {
    const only = { ...all, fields: { ...all.fields, packages: false, deliveryTime: false, address: false, orderNumber: false } };
    expect(boxLabelLines(order, only, 1, 3).map((l) => l.text)).toEqual(["Trattoria <Da Lino>", "Consegna 28/12/2026"]);
  });
  it("la pagina ha la misura dell'etichetta e non lascia passare HTML", () => {
    const html = boxLabelsHtml(order, 1, { ...all, widthMm: 62, heightMm: 29 });
    expect(html).toContain("@page{size:62mm 29mm;margin:0}");
    expect(html).toContain("Trattoria &lt;Da Lino&gt;");
  });
  it("misure e colli fuori scala tornano nei limiti", () => {
    expect(sanitizeBoxLabelSettings({ widthMm: 5, heightMm: "9999" })).toMatchObject({ widthMm: 20, heightMm: 300 });
    expect(sanitizeBoxLabelSettings("x")).toEqual(DEFAULT_BOX_LABEL_SETTINGS);
    expect(boxLabelPackages(0)).toBe(1);
    expect(boxLabelPackages(500)).toBe(99);
  });
});
