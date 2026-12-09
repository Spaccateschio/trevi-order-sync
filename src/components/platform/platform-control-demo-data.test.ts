import { describe, expect, it } from "vitest";

import { DEMO_TASKS, pendingTasks } from "./platform-control-demo-data";

describe("Da fare adesso", () => {
  it("mostra solo le voci con qualcosa da fare", () => {
    const tasks = DEMO_TASKS.map((t) => (t.key === "avvisi" ? { ...t, count: 0 } : t));
    expect(pendingTasks(tasks).map((t) => t.key)).toEqual(["vendita", "assistenza", "sincronizzazione"]);
  });
  it("con tutto a zero l'elenco è vuoto: «Tutto in ordine»", () => {
    expect(pendingTasks(DEMO_TASKS.map((t) => ({ ...t, count: 0 })))).toEqual([]);
  });
});
