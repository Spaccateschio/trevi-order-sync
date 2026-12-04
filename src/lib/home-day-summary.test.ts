import { expect, it } from "vitest";
import { formatHomeEuro, homeAlerts, parseHomeDaySummary } from "./home-day-summary";

const base = { toPrepare: 5, inProgress: 1, readyToday: 18, deliveriesToday: 42, deliveredToday: 31, collectedToday: 3480.4, invoicedToday: "6215.00", topProduct: " Mele ", pendingDdt: 0, changeRequests: 0, autoCloseIssues: 0 };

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
