import { describe, expect, it } from "vitest";

import { defaultAdminLayout, groupBlocks, moveAdminBlock, newerAdminLayout, packAdminRows, resolveAdminLayout, toggleAdminBlock, visibleBlocks } from "./admin-dashboard-layout";

const keys = (layout: ReturnType<typeof defaultAdminLayout>, group: "numeri" | "sezioni") => groupBlocks(layout, group).map((block) => block.key);

describe("personalizzazione della Dashboard amministratore", () => {
  it("predefinito: tutto visibile nell'ordine di oggi", () => {
    const layout = resolveAdminLayout(null);
    expect(layout.hidden).toEqual([]);
    expect(keys(layout, "numeri")).toEqual(["spese", "documenti", "daPagare", "liste", "inventari"]);
    expect(keys(layout, "sezioni")).toEqual(["grafico", "perAzienda", "prodotti", "attivita", "movimenti"]);
  });

  it("una scelta salvata viene ripulita e i riquadri nuovi finiscono in fondo, visibili", () => {
    const layout = resolveAdminLayout({ order: ["movimenti", "sconosciuto", "movimenti", "grafico"], hidden: ["liste", "altro"] });
    expect(keys(layout, "sezioni")).toEqual(["movimenti", "grafico", "perAzienda", "prodotti", "attivita"]);
    expect(layout.hidden).toEqual(["liste"]);
    expect(visibleBlocks(layout, "numeri").map((block) => block.key)).toEqual(["spese", "documenti", "daPagare", "inventari"]);
  });

  it("le frecce spostano di un posto solo dentro il proprio gruppo", () => {
    const start = defaultAdminLayout();
    expect(keys(moveAdminBlock(start, "movimenti", -1), "sezioni")).toEqual(["grafico", "perAzienda", "prodotti", "movimenti", "attivita"]);
    expect(moveAdminBlock(start, "grafico", -1)).toBe(start);
    expect(moveAdminBlock(start, "inventari", 1)).toBe(start);
    expect(keys(moveAdminBlock(start, "inventari", -1), "numeri")).toEqual(["spese", "documenti", "daPagare", "inventari", "liste"]);
  });

  it("mostra/nascondi e ripristina", () => {
    const hidden = toggleAdminBlock(defaultAdminLayout(), "grafico", false);
    expect(hidden.hidden).toEqual(["grafico"]);
    expect(toggleAdminBlock(hidden, "grafico", true).hidden).toEqual([]);
    expect(defaultAdminLayout()).toEqual(resolveAdminLayout({}));
  });

  it("su computer nessuna riga resta con un buco", () => {
    expect(packAdminRows([{ key: "grafico", width: 4 }, { key: "perAzienda", width: 2 }, { key: "movimenti", width: 6 }])).toEqual([{ key: "grafico", span: 4 }, { key: "perAzienda", span: 2 }, { key: "movimenti", span: 6 }]);
    expect(packAdminRows([{ key: "grafico", width: 4 }, { key: "prodotti", width: 3 }, { key: "attivita", width: 3 }])).toEqual([{ key: "grafico", span: 6 }, { key: "prodotti", span: 3 }, { key: "attivita", span: 3 }]);
    expect(packAdminRows([{ key: "perAzienda", width: 2 }])).toEqual([{ key: "perAzienda", span: 6 }]);
  });

  it("vince la scelta più recente tra dispositivo e salvataggio", () => {
    expect(newerAdminLayout({ layout: "locale", at: 10 }, { order: [], at: 20 })).toEqual({ order: [], at: 20 });
    expect(newerAdminLayout({ layout: "locale", at: 30 }, { order: [], at: 20 })).toBe("locale");
    expect(newerAdminLayout({ layout: "locale", at: 0 }, null)).toBe("locale");
  });
});
