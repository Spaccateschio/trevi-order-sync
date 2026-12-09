import { describe, expect, it } from "vitest";

import { barHeight, openTasks, PLATFORM_HOME_DEMO } from "./platform-home-demo-data";

describe("anteprima Pannello piattaforma", () => {
  it("mostra in «Da fare ora» solo le righe con qualcosa da fare", () => {
    const tasks = PLATFORM_HOME_DEMO.tasks.map((task) => (task.key === "avvisi" ? { ...task, count: 0 } : task));
    expect(openTasks(tasks).map((task) => task.key)).toEqual(["vendo", "assistenza", "sincronizzazione"]);
  });

  it("senza nulla da fare l'elenco è vuoto, così compare «Tutto a posto»", () => {
    expect(openTasks(PLATFORM_HOME_DEMO.tasks.map((task) => ({ ...task, count: 0 })))).toEqual([]);
  });

  it("le barre sono proporzionali al giorno più alto e un giorno con pochi ordini resta visibile", () => {
    const days = [{ label: "a", orders: 200 }, { label: "b", orders: 100 }, { label: "c", orders: 1 }, { label: "d", orders: 0 }];
    expect(days.map((day) => barHeight(day.orders, days))).toEqual([100, 50, 6, 0]);
  });
});
