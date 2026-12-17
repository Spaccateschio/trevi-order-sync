import { describe, expect, test } from "vitest";

import { daneaDelivery, linkedCompanyIds, memberSeesPrices, memberSites, type DaneaDestination, type PreviewMember } from "./sites-preview";

const destinations: DaneaDestination[] = [
  { id: "sede", name: "(Sede operativa)", address: "Via del Babuccio, 21", postcode: "00187", city: "Roma", province: "RM", headOffice: true },
  { id: "manthia", name: "AL MANTHIA", address: "Via Dei Giardini 35/B", postcode: "00187", city: "Roma", province: "RM", headOffice: false },
];
const member = (o: Partial<PreviewMember>): PreviewMember => ({ id: "m", name: "M", email: "m@esempio.it", admin: false, siteIds: [], priceCompanyIds: [], ...o });

describe("scarico Danea per locale", () => {
  test("i campi Delivery sono copiati identici dalla destinazione Danea", () => {
    expect(daneaDelivery("manthia", destinations)).toEqual({
      status: "destinazione",
      fields: { DeliveryName: "AL MANTHIA", DeliveryAddress: "Via Dei Giardini 35/B", DeliveryPostcode: "00187", DeliveryCity: "Roma", DeliveryProvince: "RM" },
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
