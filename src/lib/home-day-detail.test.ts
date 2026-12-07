import { expect, it } from "vitest";
import { defaultDeliveryTab, deliveryStateLabel, groupDeliveries, formatDetailAmount, HOME_PANELS, parseHomeDayDetail, parseHomePeriodDetail } from "./home-day-detail";

it("solo trasportatore: nomi e conteggi sì, importi «—» in tutti i pannelli", () => {
  const paid = parseHomeDayDetail("collectedToday", { canSeeAmounts: false, rows: [{ amount: null, customer: "Bar Roma", method: "contanti", at: "2026-12-04T09:15:00Z" }] })!;
  expect(paid.rows).toHaveLength(1);
  expect(paid.rows[0]?.title).toBe("Bar Roma");
  expect(paid.rows[0]?.trailing).toBe("—");
  const invoiced = parseHomeDayDetail("invoicedToday", { canSeeAmounts: false, rows: [{ number: "17069", customer: "Bar Roma", total: null }] })!;
  expect(invoiced.rows[0]?.subtitle).toBe("DDT 17069");
  expect(invoiced.rows[0]?.trailing).toBe("—");
  const top = parseHomeDayDetail("topProducts", { canSeeAmounts: false, rows: [{ name: "MELE", value: null, quantities: [{ qty: 12, um: "kg" }] }] })!;
  expect(top.rows[0]?.trailing).toBe("—");
  expect(top.rows[0]?.subtitle).toBe("12 kg");
});
it("un importo non mostrabile non compare nemmeno se arrivasse per errore", () => {
  const paid = parseHomeDayDetail("collectedToday", { canSeeAmounts: false, rows: [{ amount: 40.25, customer: "Bar Roma" }] })!;
  expect(paid.rows[0]?.trailing).toBe("—");
  expect(parseHomeDayDetail("invoicedToday", { rows: [{ number: "1", total: 100.5 }] })!.rows[0]?.trailing).toBe("—");
});
it("amministratore o operatore: importi visibili", () => {
  const paid = parseHomeDayDetail("collectedToday", { canSeeAmounts: true, rows: [{ amount: 40.25, customer: "Bar Roma", method: "bonifico" }] })!;
  expect(paid.rows[0]?.trailing).toBe(formatDetailAmount(40.25));
  expect(paid.rows[0]?.trailing).toContain("40,25");
  expect(paid.rows[0]?.subtitle).toBe("Bonifico");
});
it("stato consegna: senza comunicazione di Trevi Incassi è «Stato non comunicato da Incassi», mai uno stato dedotto", () => {
  expect(deliveryStateLabel(null, null)).toBe("Stato non comunicato da Incassi");
  expect(deliveryStateLabel("non_comunicato", null)).toBe("Stato non comunicato da Incassi");
  expect(deliveryStateLabel("da_prendere_in_carico", null)).toBe("Da prendere in carico");
  expect(deliveryStateLabel("non_consegnato", null)).toBe("Non consegnato");
  expect(deliveryStateLabel("consegnato", "2026-12-04T09:15:00Z")).toBe("Consegnato · 10:15");
  expect(deliveryStateLabel("in_carico", null)).toBe("In carico");
});
it("più venduti: unità di misura diverse restano separate", () => {
  const top = parseHomeDayDetail("topProducts", { canSeeAmounts: true, rows: [{ name: "MELE", value: 80, quantities: [{ qty: 12.5, um: "kg" }, { qty: 3, um: "cassetta" }] }] })!;
  expect(top.rows[0]?.subtitle).toBe("12,5 kg · 3 cassetta");
});
it("le righe ordine aprono l'ordine; Incassato, Fatturato e Più venduti non hanno «Apri pagina»", () => {
  const id = "0c168700-f013-4493-987b-c7844b9b38c3";
  expect(parseHomeDayDetail("toPrepare", { canSeeAmounts: true, rows: [{ orderId: id, number: "ORD-2026-00028", customer: "3 EMME", deliveryDate: "2026-12-05", deliveryFrom: "08:00:00" }] })!.rows[0]).toMatchObject({ orderId: id, trailing: "Consegna 05/12 08:00" });
  expect(HOME_PANELS.toPrepare.page).toBe("/operativo");
  expect(HOME_PANELS.collectedToday.page).toBeNull();
  expect(HOME_PANELS.invoicedToday.page).toBeNull();
  expect(HOME_PANELS.pendingDdt.page).toBe("/vendite/ordini-clienti");
});

it("primi 10: classifica separata per unità di misura, valore solo se il database lo consegna", () => {
  const rows = [{ um: "kg", pos: 1, name: "Pomodoro ciliegino di Pachino IGP — cassetta da 3 kg", qty: 184.5, value: 512.4 }, { um: "pz", pos: 1, name: "Insalata", qty: 40, value: 36 }];
  const admin = parseHomePeriodDetail("topProducts", { canSeeAmounts: true, rows })!;
  expect(admin.rows.map((r) => r.group)).toEqual(["Venduti a kg", "Venduti a pz"]);
  expect(admin.rows[0]).toMatchObject({ title: "1. Pomodoro ciliegino di Pachino IGP — cassetta da 3 kg", subtitle: "184,5 kg" });
  expect(admin.rows[0]?.trailing).toContain("512,40");
  const operator = parseHomePeriodDetail("topProducts", { canSeeAmounts: false, rows })!;
  expect(operator.rows[0]?.trailing).toBeNull();
  expect(operator.rows[0]?.subtitle).toBe("184,5 kg");
});
it("fatturato e incassato su più giorni: una riga per giorno; senza permesso nessun importo", () => {
  const month = parseHomePeriodDetail("invoiced", { canSeeAmounts: true, byDay: true, rows: [{ day: "2026-12-07", count: 12, total: 11500.5 }] })!;
  expect(month.rows[0]?.subtitle).toBe("12 DDT");
  expect(month.rows[0]?.title).toContain("07/12");
  expect(month.rows[0]?.trailing).toContain("11.500,50");
  expect(parseHomePeriodDetail("collected", { canSeeAmounts: false, byDay: true, rows: [{ day: "2026-12-07", count: 1, total: 40 }] })!.rows[0]).toMatchObject({ subtitle: "1 pagamento", trailing: "—" });
  expect(parseHomePeriodDetail("invoiced", null)).toBeNull();
});
it("nuovi elenchi: consegne rimaste e DDT divisi tra clienti collegati e non", () => {
  expect(parseHomeDayDetail("deliveriesRemaining", { rows: [{ number: "17069", customer: "Bar Roma", category: "da_consegnare", state: "in_carico" }] })!.rows[0]).toMatchObject({ trailing: "In carico", category: "da_consegnare", muted: false });
  expect(HOME_PANELS.deliveriesRemaining.page).toBe("/consegne");
  expect(HOME_PANELS.pendingDdtOther.page).toBe("/vendite/ordini-clienti");
});

it("consegne di oggi: tre categorie distinte (consegnato, in carico, senza riga di stato)", () => {
  const detail = parseHomeDayDetail("deliveriesToday", { canSeeAmounts: false, rows: [
    { number: "17164", customer: "Bar Roma", category: "consegnato", state: "consegnato", at: "2026-12-07T09:15:00Z" },
    { number: "17165", customer: "Zia Betta", category: "da_consegnare", state: "in_carico", at: "2026-12-07T07:00:00Z" },
    { number: "17158", customerCode: "0039", category: "non_comunicato", state: "non_comunicato", at: null },
    { number: "17159", customer: "Senza categoria" },
  ] })!;
  const groups = groupDeliveries(detail.rows);
  expect(groups.consegnato.map((row) => row.trailing)).toEqual(["Consegnato · 10:15"]);
  expect(groups.da_consegnare.map((row) => row.trailing)).toEqual(["In carico · 08:00"]);
  // Senza riga di stato (o senza categoria riconosciuta): mai tra i «da consegnare», testo grigio e senza importi.
  expect(groups.non_comunicato.map((row) => row.subtitle)).toEqual(["DDT 17158", "DDT 17159"]);
  expect(groups.non_comunicato.every((row) => row.muted && row.trailing === "Stato non comunicato da Incassi")).toBe(true);
  expect(groups.non_comunicato[0]?.title).toBe("Cliente 0039");
  expect(defaultDeliveryTab(groups)).toBe("da_consegnare");
  expect(defaultDeliveryTab({ da_consegnare: [], consegnato: [], non_comunicato: groups.non_comunicato })).toBe("non_comunicato");
});
