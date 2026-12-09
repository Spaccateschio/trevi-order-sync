import { describe, expect, it } from "vitest";

import { barHeight, failedSyncCompanies, markAlertsRead, openTasks, openTickets, PLATFORM_HOME_DEMO, unreadAlerts, type DaneaRun } from "./platform-home-demo-data";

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

  it("segnare letto un avviso toglie solo quello dai non letti", () => {
    const alerts = PLATFORM_HOME_DEMO.alerts;
    expect(unreadAlerts(alerts)).toHaveLength(5);
    const after = markAlertsRead(alerts, ["n1"]);
    expect(unreadAlerts(after).map((alert) => alert.id)).toEqual(["n2", "n3", "n4", "n5"]);
    expect(after).toHaveLength(alerts.length);
  });

  it("le richieste di assistenza da fare sono tutte quelle non chiuse", () => {
    expect(openTickets(PLATFORM_HOME_DEMO.tickets).map((ticket) => ticket.status)).toEqual(["aperta", "in_lavorazione"]);
  });

  it("conta un problema Danea solo se l'ultimo invio dell'azienda è fallito", () => {
    const run = (company: string, at: string, outcome: DaneaRun["outcome"]): DaneaRun => ({ id: company + at, company, at, when: at, outcome, source: "postazione", error: null, issues: 0 });
    const runs = [run("A", "2026-12-08T10:00", "fallito"), run("A", "2026-12-09T10:00", "completato"), run("B", "2026-12-09T09:00", "fallito"), run("B", "2026-12-08T09:00", "completato")];
    expect(failedSyncCompanies(runs)).toEqual(["B"]);
    expect(failedSyncCompanies(PLATFORM_HOME_DEMO.sync.daneaRuns)).toEqual(["Frutta Sud Srl"]);
  });
});
