import { expect, it } from "vitest";
import { activityStat, deliveriesBarText, deliveriesInfo, deliveriesUnreportedText, hoppersInfo, parseHomeSecondary, preparationInfo, shoppingInfo, topProductCriterion, topProductQuantity } from "./home-secondary";

const base = { blocks: ["economy", "topProduct", "shopping", "hoppers"], canSeeAmounts: true, sells: true, buys: true, invoiced: 1500.5, collected: "320.25",
  topProduct: { name: " Pomodoro ciliegino ", qty: 184.5, um: "kg", value: 512.4 }, shopping: { items: 23 }, hoppers: { total: 3, occupied: 1, free: 2, online: 1, offline: 2 }, layout: null };

it("amministratore: importi, più venduto, lista e tramogge", () => {
  const s = parseHomeSecondary(base)!;
  expect(s.invoiced).toBe(1500.5);
  expect(s.collected).toBe(320.25);
  expect(topProductQuantity(s.topProduct!)).toBe("184,5 kg");
  expect(s.topProduct?.value).toBe(512.4);
  expect(topProductCriterion(s.topProduct!, "settimana")).toBe("Primo per quantità tra i prodotti venduti a kg nei DDT da lunedì arrivati in app");
  expect(s.layout).toBeNull();
});
it("senza permesso sugli importi: fatturato, incassato e valore del prodotto non compaiono nemmeno se arrivassero per errore", () => {
  const s = parseHomeSecondary({ ...base, canSeeAmounts: false })!;
  expect(s.invoiced).toBeNull();
  expect(s.collected).toBeNull();
  expect(s.topProduct?.value).toBeNull();
  expect(s.topProduct?.name).toBe("Pomodoro ciliegino");
  expect(parseHomeSecondary({ ...base, blocks: ["topProduct"] })!.invoiced).toBeNull();
});
it("solo trasportatore: il database non consegna nulla dei blocchi secondari", () => {
  const s = parseHomeSecondary({ blocks: ["deliveries"], canSeeAmounts: false, sells: true, buys: true, invoiced: null, collected: null, topProduct: null, shopping: null, hoppers: null, layout: null })!;
  expect([s.invoiced, s.collected, s.topProduct, s.shoppingItems, s.hoppers]).toEqual([null, null, null, null, null]);
});
it("attività: testo reale quando il dato c'è, altrimenti resta la descrizione di sempre (null)", () => {
  expect(preparationInfo(7)).toBe("7 ordini da preparare");
  expect(preparationInfo(1)).toBe("1 ordine da preparare");
  expect(preparationInfo(0)).toBe("Nessun ordine da preparare");
  expect(preparationInfo(null)).toBeNull();
  expect(shoppingInfo(23)).toBe("23 articoli da acquistare");
  expect(shoppingInfo(null)).toBeNull();
  expect(deliveriesInfo(6, 73)).toBe("6 da consegnare");
  // I DDT senza stato da Incassi non sono mai «da fare».
  expect(deliveriesInfo(0, 73)).toBe("Stato non comunicato per 73 DDT");
  expect(deliveriesInfo(0, 0)).toBe("Nessuna consegna da fare");
  expect(deliveriesInfo(null, 73)).toBeNull();
  expect(deliveriesBarText(4, 77)).toBe("4 consegnate · 77 DDT di oggi");
  expect(deliveriesBarText(1, 1)).toBe("1 consegnata · 1 DDT di oggi");
  expect(deliveriesUnreportedText(73)).toBe("73 senza stato da Incassi");
  expect(deliveriesUnreportedText(0)).toBeNull();
  expect(hoppersInfo(parseHomeSecondary(base)!.hoppers)).toBe("3 postazioni · 1 collegata · 2 libere, 1 occupata · 2 offline");
  expect(hoppersInfo({ total: 0, occupied: 0, free: 0, online: 0, offline: 0 })).toBeNull();
  expect(hoppersInfo(null)).toBeNull();
});
it("risposta assente: nessun dato", () => {
  expect(parseHomeSecondary(null)).toBeNull();
});

it("card «Le tue attività»: numero grande vero, mai «0» al posto di un dato assente", () => {
  const data = { toPrepare: 5, shoppingItems: 23, pending: 3, unreported: 2, hoppers: { total: 3, occupied: 1, free: 2, online: 1, offline: 2 } };
  expect(activityStat("vendite.preparazione", data)).toMatchObject({ value: "5", caption: "Da preparare", line: null });
  expect(activityStat("acquisti.lista-spesa", data)).toMatchObject({ value: "23", caption: "Da acquistare", line: null });
  expect(activityStat("vendite.consegne", data)).toMatchObject({ value: "3", caption: "Da consegnare", line: null });
  expect(activityStat("impostazioni.tramogge", data)).toMatchObject({ value: "Online", caption: "Linea", line: "1 collegata · 2 libere, 1 occupata" });
  // Consegne: solo «da consegnare»; con 0 e DDT senza stato parla la riga, senza numero.
  expect(activityStat("vendite.consegne", { ...data, pending: 0, unreported: 73 })).toMatchObject({ value: null, caption: null, line: "Stato non comunicato per 73 DDT" });
  expect(activityStat("vendite.consegne", { ...data, pending: 0, unreported: 0 })?.value).toBe("0");
  expect(activityStat("impostazioni.tramogge", { ...data, hoppers: { total: 2, occupied: 0, free: 2, online: 0, offline: 2 } })?.value).toBe("Offline");
  // Dato assente: «—».
  const missing = { toPrepare: null, shoppingItems: null, pending: null, unreported: null, hoppers: null };
  expect(["vendite.preparazione", "acquisti.lista-spesa", "vendite.consegne", "impostazioni.tramogge"].map((key) => activityStat(key, missing)?.value)).toEqual(["—", "—", "—", "—"]);
  // Le altre attività non hanno un numero: restano con lo stile di sempre.
  expect(activityStat("vendite.clienti", data)).toBeNull();
});

it("card Lista della Spesa: stesso numero del carrello in testata, nessun numero a zero", () => {
  const base = { toPrepare: null, shoppingItems: 0, pending: null, unreported: null, hoppers: null };
  const shopping = { state: "ordine_inviato" as const, listId: "L1", deliveryDate: null, today: "2026-12-15", total: 8, withQuantity: 8, toOrder: 0, suppliers: ["Trevi"], sentAt: null };
  // Tutte le righe già inviate: nessun numero.
  expect(activityStat("acquisti.lista-spesa", { ...base, shopping, cartCount: 0 })?.value).toBeNull();
  // Tre prodotti scritti sul dispositivo per il prossimo acquisto: 3, come in testata.
  expect(activityStat("acquisti.lista-spesa", { ...base, shopping, cartCount: 3 })?.value).toBe("3");
  expect(activityStat("acquisti.lista-spesa", { ...base, shopping: { ...shopping, state: "corrente", toOrder: 4 }, cartCount: 4 })?.description).toBe("4 da ordinare su 8 prodotti");
});
