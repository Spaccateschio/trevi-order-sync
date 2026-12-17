import { describe, expect, test } from "vitest";

import {
  LINK_GROUP_COLORS,
  associateCustomers,
  canAssociate,
  canUnlink,
  chooseGroupColor,
  EXAMPLE_LINKED_CUSTOMERS,
  existingGroupColor,
  ownerEmailChoice,
  nextFreeGroupColor,
  syncGroupColors,
  customerIsLinked,
  customerLinkGroup,
  customerLinkLabel,
  unlinkCustomers,
  unlinkableIds,
  type CustomerLinkState,
} from "./sites-preview";
import {
  EXAMPLE_DESTINATIONS,
  EXAMPLE_DESTINATION_CUSTOMER_ID,
  EXAMPLE_NEW_DESTINATION,
  daneaDocuments,
  destinationCount,
  destinationCountLabel,
  exampleDestinationsFor,
  type DestinationOrderLine,
} from "./sites-preview";
import { daneaDelivery, linkedCompanyIds, memberSeesPrices, memberSites, type DaneaDestination, type PreviewMember } from "./sites-preview";

const destinations: DaneaDestination[] = [
  { id: "sede", name: "(Sede operativa)", address: "Via dell'Esempio 10", postcode: "00100", city: "Roma", province: "RM", country: "Italia", headOffice: true },
  { id: "manthia", name: "AL MANTHIA", address: "Via dei Campioni 35/B", postcode: "00100", city: "Roma", province: "RM", country: "Italia", headOffice: false },
];
const member = (o: Partial<PreviewMember>): PreviewMember => ({ id: "m", name: "M", email: "m@esempio.it", admin: false, siteIds: [], priceCompanyIds: [], ...o });

describe("scarico Danea per locale", () => {
  test("i campi Delivery sono copiati identici dalla destinazione Danea", () => {
    expect(daneaDelivery("manthia", destinations)).toEqual({
      status: "destinazione",
      fields: { DeliveryName: "AL MANTHIA", DeliveryAddress: "Via dei Campioni 35/B", DeliveryPostcode: "00100", DeliveryCity: "Roma", DeliveryProvince: "RM", DeliveryCountry: "Italia" },
    });
  });
  test("la sede operativa non scrive campi Delivery", () => {
    expect(daneaDelivery("sede", destinations)).toEqual({ status: "sede" });
  });
  test("un locale non abbinato resta fuori dallo scarico", () => {
    expect(daneaDelivery(null, destinations)).toEqual({ status: "da_abbinare" });
    expect(daneaDelivery("non-esiste", destinations)).toEqual({ status: "da_abbinare" });
  });
});

describe("accessi per locale", () => {
  const sites = [{ id: "a" }, { id: "b" }];
  test("il collaboratore vede solo i locali assegnati", () => {
    expect(memberSites(member({ siteIds: ["b"] }), sites)).toEqual([{ id: "b" }]);
    expect(memberSites(member({}), sites)).toEqual([]);
  });
  test("l'amministratore vede tutti i locali", () => {
    expect(memberSites(member({ admin: true }), sites)).toEqual(sites);
  });
  test("prezzi nascosti al collaboratore finché l'amministratore di quell'azienda non li attiva", () => {
    expect(memberSeesPrices(member({}), "alder")).toBe(false);
    expect(memberSeesPrices(member({ admin: true }), "alder")).toBe(true);
  });
  test("i prezzi si attivano azienda per azienda", () => {
    const m = member({ priceCompanyIds: ["alder"] });
    expect(memberSeesPrices(m, "alder")).toBe(true);
    expect(memberSeesPrices(m, "riposati-srl")).toBe(false);
  });
  test("un'azienda collegata si vede solo dopo la conferma", () => {
    expect(linkedCompanyIds([{ companyId: "x", status: "in_attesa" }, { companyId: "y", status: "accettato" }])).toEqual(["y"]);
  });
});

describe("associa e scollega aziende nella pagina Clienti", () => {
  const empty: CustomerLinkState = {};
  /** "vero" è un cliente già collegato prima dell'anteprima. */
  const linkedIn = (state: CustomerLinkState) => (id: string) => customerIsLinked(id, id === "vero", state);

  test("Scollega è spento senza collegati e con selezione vuota", () => {
    expect(canUnlink(["a", "b"], linkedIn(empty))).toBe(false);
    expect(canUnlink([], linkedIn(empty))).toBe(false);
  });

  test("Scollega è attivo con almeno un collegato e in selezione mista tocca solo i collegati", () => {
    const state = associateCustomers(empty, ["a"], "titolare@esempio.it");
    expect(canUnlink(["a", "b", "c"], linkedIn(state))).toBe(true);
    expect(unlinkableIds(["a", "b", "c"], linkedIn(state))).toEqual(["a"]);
    const after = unlinkCustomers(state, unlinkableIds(["a", "b", "c"], linkedIn(state)));
    expect(customerLinkLabel("a", false, after)).toBe("Non collegato");
    expect(after["b"]).toBeUndefined();
  });

  test("tre aziende sulla stessa email mostrano «Collegato · 3»", () => {
    const state = associateCustomers(empty, ["a", "b", "c"], " Titolare@Esempio.it ");
    expect(customerLinkLabel("a", false, state)).toBe("Collegato · 3");
    expect(customerLinkGroup("b", state).sort()).toEqual(["a", "b", "c"]);
  });

  test("scollegare una sola azienda la toglie dal gruppo; l'ultima rimasta torna «Collegato»", () => {
    let state = associateCustomers(empty, ["a", "b", "c"], "titolare@esempio.it");
    state = unlinkCustomers(state, ["b"]);
    expect(customerLinkLabel("b", false, state)).toBe("Non collegato");
    expect(customerLinkLabel("a", false, state)).toBe("Collegato · 2");
    state = unlinkCustomers(state, ["c"]);
    expect(customerLinkLabel("a", false, state)).toBe("Collegato");
  });

  test("un'azienda sola resta «Collegato» e associa poi scollega torna «Non collegato»", () => {
    const linked = associateCustomers(empty, ["a"], "titolare@esempio.it");
    expect(customerLinkLabel("a", false, linked)).toBe("Collegato");
    expect(customerLinkLabel("a", false, unlinkCustomers(linked, ["a"]))).toBe("Non collegato");
  });

  test("un cliente già collegato si può scollegare nell'anteprima", () => {
    expect(customerLinkLabel("vero", true, empty)).toBe("Collegato");
    expect(canUnlink(["vero"], linkedIn(empty))).toBe(true);
    expect(customerLinkLabel("vero", true, unlinkCustomers(empty, ["vero"]))).toBe("Non collegato");
  });

  test("associare a un'altra email fa lasciare il gruppo precedente", () => {
    let state = associateCustomers(empty, ["a", "b"], "uno@esempio.it");
    state = associateCustomers(state, ["b"], "due@esempio.it");
    expect(customerLinkLabel("a", false, state)).toBe("Collegato");
    expect(customerLinkGroup("b", state)).toEqual(["b"]);
  });
});

describe("visibilità di Associa e colori dei gruppi", () => {
  test("Associa compare solo con almeno due clienti selezionati", () => {
    expect([0, 1, 2, 3].map(canAssociate)).toEqual([false, false, true, true]);
  });

  test("Scollega compare solo con almeno un collegato fra i selezionati", () => {
    const state = associateCustomers({}, ["a", "b"], "a@esempio.it");
    const linked = (id: string) => Boolean(state[id]?.linked);
    expect(canUnlink(["c"], linked)).toBe(false);
    expect(canUnlink(["c", "a"], linked)).toBe(true);
  });

  test("gruppi diversi ricevono colori diversi della tavolozza", () => {
    let state = associateCustomers({}, ["a", "b"], "a@esempio.it");
    let colors = syncGroupColors({}, state);
    state = associateCustomers(state, ["c", "d"], "b@esempio.it");
    colors = syncGroupColors(colors, state);
    expect(colors["a@esempio.it"]).toBe(LINK_GROUP_COLORS[0]);
    expect(colors["b@esempio.it"]).toBe(LINK_GROUP_COLORS[1]);
    expect(new Set(LINK_GROUP_COLORS).size).toBe(8);
  });

  test("cambiare il colore di un gruppo non cambia gli altri e resta dopo altre modifiche", () => {
    let state = associateCustomers({}, ["a", "b"], "a@esempio.it");
    state = associateCustomers(state, ["c", "d"], "b@esempio.it");
    let colors = chooseGroupColor(syncGroupColors({}, state), "a@esempio.it", "p12");
    expect(colors).toEqual({ "a@esempio.it": "p12", "b@esempio.it": LINK_GROUP_COLORS[1] });
    state = associateCustomers(state, ["e"], "b@esempio.it");
    colors = syncGroupColors(colors, state);
    expect(colors["a@esempio.it"]).toBe("p12");
  });

  test("un gruppo ridotto a un solo cliente perde il colore; un cliente solo non ne ha", () => {
    let state = associateCustomers({}, ["a", "b"], "a@esempio.it");
    let colors = syncGroupColors({}, state);
    state = unlinkCustomers(state, ["b"]);
    colors = syncGroupColors(colors, state);
    expect(colors).toEqual({});
    expect(chooseGroupColor(colors, "a@esempio.it", "p05")).toEqual({});
  });
});

describe("colore scelto in Associa aziende e dal menu Azioni", () => {
  test("la tinta proposta è la prima libera e il gruppo nuovo prende quella scelta", () => {
    expect(nextFreeGroupColor({})).toBe(LINK_GROUP_COLORS[0]);
    const state = associateCustomers({}, ["a", "b"], "A@esempio.it");
    const colors = syncGroupColors({}, state, { email: " A@Esempio.it", color: "p05" });
    expect(colors).toEqual({ "a@esempio.it": "p05" });
    expect(nextFreeGroupColor(colors)).toBe(LINK_GROUP_COLORS[0]);
    expect(nextFreeGroupColor({ x: LINK_GROUP_COLORS[0] })).toBe(LINK_GROUP_COLORS[1]);
  });

  test("un gruppo esistente mantiene il suo colore anche se ne arriva un altro", () => {
    let state = associateCustomers({}, ["a", "b"], "a@esempio.it");
    let colors = syncGroupColors({}, state, { email: "a@esempio.it", color: "p03" });
    expect(existingGroupColor(colors, "A@esempio.it ")).toBe("p03");
    expect(existingGroupColor(colors, "nuova@esempio.it")).toBeUndefined();
    state = associateCustomers(state, ["c"], "a@esempio.it");
    colors = syncGroupColors(colors, state, { email: "a@esempio.it", color: "p12" });
    expect(colors).toEqual({ "a@esempio.it": "p03" });
  });

  test("il cambio dal menu Azioni cambia solo il gruppo della riga", () => {
    let state = associateCustomers({}, ["a", "b"], "a@esempio.it");
    state = associateCustomers(state, ["c", "d"], "b@esempio.it");
    const colors = syncGroupColors({}, state);
    const changed = chooseGroupColor(colors, state["c"]!.ownerEmail!, "p10");
    expect(changed["b@esempio.it"]).toBe("p10");
    expect(changed["a@esempio.it"]).toBe(colors["a@esempio.it"]);
  });
});

describe("unire clienti già collegati sotto una delle loro email", () => {
  const item = (id: string, linked: boolean, email: string | null) => ({ id, name: id.toUpperCase(), linked, email });

  test("nessun collegato: nessuna scelta, resta il solo campo email", () => {
    expect(ownerEmailChoice([item("a", false, null), item("b", false, "b@esempio.it")])).toEqual({ candidates: [], needsChoice: false });
  });

  test("tre collegati con tre email: tre candidate nell'ordine di selezione, con l'azienda", () => {
    const choice = ownerEmailChoice([item("riposati", true, "R1@riposati.it"), item("alder", true, "a@alder.it"), item("srl", true, "r2@riposati.it")]);
    expect(choice.needsChoice).toBe(true);
    expect(choice.candidates).toEqual([
      { email: "r1@riposati.it", companyName: "RIPOSATI" },
      { email: "a@alder.it", companyName: "ALDER" },
      { email: "r2@riposati.it", companyName: "SRL" },
    ]);
  });

  test("collegati già nello stesso gruppo: nessuna scelta", () => {
    const choice = ownerEmailChoice([item("a", true, "t@esempio.it"), item("b", true, "T@esempio.it")]);
    expect(choice).toEqual({ candidates: [{ email: "t@esempio.it", companyName: "A, B" }], needsChoice: false });
  });

  test("un collegato e uno no: si propone la sua email", () => {
    expect(ownerEmailChoice([item("a", true, "t@esempio.it"), item("b", false, null)]).needsChoice).toBe(true);
  });

  test("l'email scelta diventa il titolare di tutti e resta l'email di provenienza degli altri", () => {
    const ids = Object.keys(EXAMPLE_LINKED_CUSTOMERS);
    expect(ids.map((id) => customerLinkLabel(id, false, EXAMPLE_LINKED_CUSTOMERS))).toEqual(["Collegato", "Collegato", "Collegato"]);
    const state = associateCustomers(EXAMPLE_LINKED_CUSTOMERS, ids, "r1@riposati.it");
    expect(ids.map((id) => state[id]!.ownerEmail)).toEqual(["r1@riposati.it", "r1@riposati.it", "r1@riposati.it"]);
    expect(ids.map((id) => state[id]!.originEmail)).toEqual(["a@alder.it", null, "r2@riposati.it"]);
    expect(customerLinkLabel(ids[0]!, false, state)).toBe("Collegato · 3");
  });

  test("un cliente collegato fuori dall'anteprima porta la sua email come provenienza", () => {
    const state = associateCustomers({}, ["vero", "nuovo"], "titolare@esempio.it", { vero: "Ordini@bar.it" });
    expect(state["vero"]!.originEmail).toBe("ordini@bar.it");
    expect(state["nuovo"]!.originEmail).toBeNull();
  });
});

describe("un cliente con più destinazioni merce", () => {
  const line = (product: string, destinationId: string): DestinationOrderLine => ({ product, quantity: 1, unit: "kg", destinationId });
  const order = [line("Zucchine", "albergo"), line("Insalata", "manthia"), line("Limoni", "albergo"), line("Arance", "sala")];

  test("sede più tre destinazioni fanno 4 destinazioni, solo sul cliente d'esempio", () => {
    const destinations = exampleDestinationsFor(EXAMPLE_DESTINATION_CUSTOMER_ID);
    expect(destinationCount(destinations)).toBe(4);
    expect(destinationCountLabel(destinationCount(destinations))).toBe("4 destinazioni");
    expect(exampleDestinationsFor("08000000-0000-4000-8000-000000000021")).toEqual([]);
    expect(destinationCountLabel(1)).toBe("1 destinazione");
  });

  test("un documento per destinazione, con le sue righe", () => {
    const outcome = daneaDocuments(order, EXAMPLE_DESTINATIONS);
    expect(outcome.blocked).toBe(false);
    expect(outcome.documents.map((d) => [d.destinationId, d.lines.map((l) => l.product)])).toEqual([
      ["albergo", ["Zucchine", "Limoni"]],
      ["manthia", ["Insalata"]],
      ["sala", ["Arance"]],
    ]);
  });

  test("i campi di consegna sono copiati lettera per lettera dall'anagrafica", () => {
    const manthia = daneaDocuments(order, EXAMPLE_DESTINATIONS).documents.find((d) => d.destinationId === "manthia");
    expect(manthia?.fields).toEqual({
      DeliveryName: "AL MANTHIA",
      DeliveryAddress: "Via dei Campioni 35/B",
      DeliveryPostcode: "00100",
      DeliveryCity: "Roma",
      DeliveryProvince: "RM",
      DeliveryCountry: "Italia",
    });
  });

  test("la sede operativa ha il suo documento, senza campi di consegna", () => {
    const outcome = daneaDocuments([...order, line("Pane", "sede")], EXAMPLE_DESTINATIONS);
    expect(outcome.documents).toHaveLength(4);
    expect(outcome.documents.find((d) => d.destinationId === "sede")?.fields).toBeNull();
  });

  test("una destinazione non abbinata blocca tutto l'ordine, abbinata lo sblocca", () => {
    const withNew = [...order, line("Fragole", "terrazza")];
    const blocked = daneaDocuments(withNew, [...EXAMPLE_DESTINATIONS, EXAMPLE_NEW_DESTINATION]);
    expect(blocked).toEqual({ blocked: true, unmatched: ["Terrazza"], documents: [] });
    const matched = daneaDocuments(withNew, [...EXAMPLE_DESTINATIONS, { ...EXAMPLE_NEW_DESTINATION, matched: true }]);
    expect(matched.blocked).toBe(false);
    expect(matched.documents.map((d) => d.destinationId)).toEqual(["albergo", "manthia", "sala", "terrazza"]);
  });
});
