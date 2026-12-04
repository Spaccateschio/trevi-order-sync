import { expect, it } from "vitest";
import { deliveryStateLabel, formatDetailAmount, HOME_PANELS, parseHomeDayDetail } from "./home-day-detail";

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
it("stato consegna: senza comunicazione di Trevi Incassi è «Stato non disponibile», mai «da assegnare»", () => {
  expect(deliveryStateLabel(null, null)).toBe("Stato non disponibile");
  expect(deliveryStateLabel("non_disponibile", null)).toBe("Stato non disponibile");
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
