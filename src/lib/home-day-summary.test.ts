import { expect, it } from "vitest";
import { formatHomeAmount, formatHomeEuro, homeAlerts, homeAllClear, parseHomeDaySummary } from "./home-day-summary";

const base = { toPrepare: 5, inProgress: 1, readyToday: 18, deliveriesToday: 42, deliveredToday: 31, collectedToday: 3480.4, invoicedToday: "6215.00", topProduct: " Mele ", canSeeAmounts: true, pendingDdt: 0, changeRequests: 0, autoCloseIssues: 0 };

it("azienda che non vende: nessun riepilogo", () => {
  expect(parseHomeDaySummary(null)).toBeNull();
});
it("legge numeri e importi anche se arrivano come testo", () => {
  const s = parseHomeDaySummary(base);
  expect(s?.invoicedToday).toBe(6215);
  expect(s?.topProduct).toBe("Mele");
});
it("importi interi con separatore delle migliaia", () => {
  expect(formatHomeEuro(3480.4)).toBe("3.480 €");
  expect(formatHomeEuro(0)).toBe("0 €");
});
it("Attenzione mostra solo le voci con qualcosa da fare", () => {
  expect(homeAlerts(parseHomeDaySummary(base)!)).toEqual([]);
  expect(homeAlerts(parseHomeDaySummary({ ...base, pendingDdt: 2, autoCloseIssues: 1 })!).map((a) => a.title)).toEqual(["1 ordine da controllare", "2 DDT da abbinare"]);
});
it("Attenzione: urgenti richieste e ordini da controllare; i DDT da abbinare sono sempre informativi", () => {
  const alerts = homeAlerts(parseHomeDaySummary({ ...base, pendingDdt: 156, pendingDdtLinked: 1, changeRequests: 2 })!);
  expect(alerts.map((a) => [a.key, a.urgent, a.title])).toEqual([
    ["changeRequests", true, "2 richieste di modifica in attesa"],
    ["pendingDdt", false, "156 DDT da abbinare"],
  ]);
  expect(homeAllClear(alerts)).toBe(false);
});
it("«Tutto in ordine» quando restano solo avvisi informativi o nessun avviso", () => {
  expect(homeAllClear(homeAlerts(parseHomeDaySummary({ ...base, pendingDdt: 156, pendingDdtLinked: 3 })!))).toBe(true);
  expect(homeAllClear([])).toBe(true);
});
it("un dato non consegnato dal database resta assente: mai «0» al suo posto", () => {
  const s = parseHomeDaySummary({ ...base, toPrepare: null, deliveriesToday: null, pendingDdt: null, blocks: ["deliveries", "sconosciuto"] })!;
  expect(s.toPrepare).toBeNull();
  expect(s.deliveriesToday).toBeNull();
  expect(s.deliveriesRemaining).toBeNull();
  expect(s.blocks).toEqual(["deliveries"]);
  expect(homeAlerts(s)).toEqual([]);
});
it("solo trasportatore: gli importi non arrivano e la home mostra «—»", () => {
  const s = parseHomeDaySummary({ ...base, collectedToday: null, invoicedToday: null, canSeeAmounts: false })!;
  expect(s.collectedToday).toBeNull();
  expect(formatHomeAmount(s.collectedToday)).toBe("—");
  expect(formatHomeAmount(s.invoicedToday)).toBe("—");
  expect(s.toPrepare).toBe(5);
  expect(s.topProduct).toBe("Mele");
});
it("senza il sì del database gli importi restano nascosti anche se presenti", () => {
  const { canSeeAmounts: _omit, ...withoutFlag } = base;
  expect(parseHomeDaySummary(withoutFlag)?.invoicedToday).toBeNull();
  expect(parseHomeDaySummary({ ...base, canSeeAmounts: false })?.collectedToday).toBeNull();
});
it("amministratore o operatore: importi visibili", () => {
  expect(formatHomeAmount(parseHomeDaySummary(base)!.collectedToday)).toBe("3.480 €");
});

it("consegne: tre conteggi distinti, i DDT senza stato non sono «rimasti»", () => {
  const s = parseHomeDaySummary({ ...base, deliveriesToday: 77, deliveriesDelivered: 4, deliveriesPending: 0, deliveriesUnreported: 73, deliveriesRemaining: 0 })!;
  expect([s.deliveriesDelivered, s.deliveriesPending, s.deliveriesUnreported, s.deliveriesRemaining]).toEqual([4, 0, 73, 0]);
  // Blocco non visibile: il database consegna NULL, la home non mostra «0».
  const hidden = parseHomeDaySummary({ ...base, deliveriesDelivered: null, deliveriesPending: null, deliveriesUnreported: null })!;
  expect([hidden.deliveriesDelivered, hidden.deliveriesPending, hidden.deliveriesUnreported]).toEqual([null, null, null]);
});
