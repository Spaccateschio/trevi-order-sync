import { expect, it } from "vitest";
import { formatHomeAmount, formatHomeEuro, homeAlerts, parseHomeDaySummary } from "./home-day-summary";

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
