import { describe, expect, it } from "vitest";

import type { AppRole } from "@/hooks/use-identity";
import { roleCapabilities, selectableRoles, SUSPENDED_ROW, type CapabilityInput } from "./role-capabilities";

const input = (roles: AppRole[], over: Partial<CapabilityInput> = {}): CapabilityInput => ({ roles, isOwner: false, status: "attivo", buys: true, sells: true, ...over });
const can = (rows: ReturnType<typeof roleCapabilities>) => rows.filter((row) => row.allowed).map((row) => row.key).sort();
const cannot = (rows: ReturnType<typeof roleCapabilities>) => rows.filter((row) => !row.allowed).map((row) => row.key).sort();

const MEMBER = ["documents", "inventoryCount", "purchases"];

describe("«Cosa può fare» per ruolo", () => {
  it("l'amministratore può tutto tranne ciò che spetta al titolare", () => {
    expect(cannot(roleCapabilities(input(["amministratore"])))).toEqual(["ownerOnly"]);
  });

  it("il titolare può anche invitare e gestire gli amministratori", () => {
    expect(cannot(roleCapabilities(input(["amministratore"], { isOwner: true })))).toEqual([]);
  });

  it("l'operatore lavora e prepara, vede gli importi, non gestisce inventario, costi, anagrafiche e impostazioni", () => {
    const rows = roleCapabilities(input(["operatore"]));
    expect(can(rows)).toEqual([...MEMBER, "amounts", "orderConfirm", "preparation"].sort());
    expect(cannot(rows)).toEqual(["costs", "deliveries", "inventoryManage", "ownerOnly", "people", "records", "settings"]);
  });

  it("il trasportatore oggi lavora come ogni membro, ha Consegne, non vede importi né Preparazione", () => {
    const rows = roleCapabilities(input(["trasportatore"]));
    expect(can(rows)).toEqual([...MEMBER, "deliveries"].sort());
    expect(cannot(rows)).toEqual(expect.arrayContaining(["amounts", "orderConfirm", "preparation"]));
  });

  it("più ruoli sommano i permessi", () => {
    expect(can(roleCapabilities(input(["operatore", "trasportatore"])))).toEqual([...MEMBER, "amounts", "deliveries", "orderConfirm", "preparation"].sort());
  });

  it("chi è disattivato o revocato non può nulla", () => {
    expect(roleCapabilities(input(["amministratore"], { status: "disattivato", isOwner: true }))).toEqual([SUSPENDED_ROW]);
    expect(roleCapabilities(input(["operatore"], { status: "revocato" }))).toEqual([SUSPENDED_ROW]);
  });

  it("in un'azienda che compra soltanto non compaiono Preparazione, Consegne e importi", () => {
    const keys = roleCapabilities(input(["amministratore"], { sells: false })).map((row) => row.key);
    expect(keys).not.toEqual(expect.arrayContaining(["preparation"]));
    expect(keys).not.toContain("deliveries");
    expect(keys).not.toContain("amounts");
    expect(roleCapabilities(input(["amministratore"], { sells: false })).find((row) => row.key === "settings")?.label).not.toContain("Danea");
  });

  it("in un'azienda che vende soltanto non compaiono le righe degli acquisti", () => {
    const keys = roleCapabilities(input(["operatore"], { buys: false })).map((row) => row.key);
    expect(keys).not.toContain("purchases");
    expect(keys).not.toContain("costs");
    expect(keys).toContain("preparation");
  });

  it("senza sapere chi è il titolare la riga del titolare non compare", () => {
    expect(roleCapabilities(input(["amministratore"], { isOwner: null })).map((row) => row.key)).not.toContain("ownerOnly");
  });

  it("prima ciò che può fare, poi ciò che non può", () => {
    const flags = roleCapabilities(input(["operatore"])).map((row) => row.allowed);
    expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
  });
});

describe("ruoli selezionabili", () => {
  it("Trasportatore solo se l'azienda vende", () => {
    expect(selectableRoles(true, [])).toEqual(["amministratore", "operatore", "trasportatore"]);
    expect(selectableRoles(false, [])).toEqual(["amministratore", "operatore"]);
  });

  it("chi è già Trasportatore in un'azienda che non vende lo vede, per poterlo togliere", () => {
    expect(selectableRoles(false, ["trasportatore"])).toContain("trasportatore");
  });
});
