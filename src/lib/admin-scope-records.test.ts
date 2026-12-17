import { describe, expect, it } from "vitest";
import { adminCompanyIds, adminRecordsPage, parseAdminRecordCursor, type AdminScopeRecord } from "./admin-scope-records";
import { adminPeriodInstants } from "./admin-scope-records.server";
import { ADMIN_SCOPE_NAV, isAdminScopeNavActive } from "./navigation";

describe("consultazione di tutte le aziende", () => {
  it("legge solo aziende amministrate attive e non allarga il filtro indicato", () => {
    const memberships = [{ companyId: "a", roles: ["amministratore"] }, { companyId: "b", roles: ["operatore"] }, { companyId: "c", roles: ["amministratore"] }];
    expect(adminCompanyIds(memberships)).toEqual(["a", "c"]);
    expect(adminCompanyIds(memberships, "b")).toEqual([]);
    expect(adminCompanyIds(memberships, "estranea")).toEqual([]);
    expect(adminCompanyIds(memberships, "c")).toEqual(["c"]);
  });
  it("Spese, Liste, Attività e Movimenti aprono sezioni diverse senza attivare anche Home", () => {
    for (const key of ["spese", "liste", "attivita", "movimenti"]) {
      const item = ADMIN_SCOPE_NAV.find((row) => row.key === key)!;
      expect(item.to).toBe("/riepilogo-aziende");
      expect(item.sezione).toBe(key);
      expect(ADMIN_SCOPE_NAV.filter((row) => isAdminScopeNavActive(row, "/riepilogo-aziende", key)).map((row) => row.key)).toEqual([key]);
    }
    expect(ADMIN_SCOPE_NAV.filter((row) => isAdminScopeNavActive(row, "/riepilogo-aziende", null)).map((row) => row.key)).toEqual(["panoramica"]);
  });
  it("unisce registrazioni senza duplicare la pagina seguente, anche con la stessa data", () => {
    const rows: AdminScopeRecord[] = Array.from({ length: 27 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, source: i % 2 ? "audit_events" : "company_collaboration_events", companyId: "a", companyName: "A", date: "2026-12-17T12:00:00.000Z", title: "Azione", status: null, actor: null, note: null }));
    const page = adminRecordsPage(rows);
    expect(page.rows).toHaveLength(25);
    const cursor = parseAdminRecordCursor(page.next)!;
    const following = adminRecordsPage(rows.filter((row) => row.id < cursor.id));
    expect(following.rows).toHaveLength(2);
    expect(following.next).toBeNull();
    expect(new Set([...page.rows, ...following.rows].map((row) => row.id)).size).toBe(27);
    expect(parseAdminRecordCursor("id.lt.fake")).toBeNull();
  });
  it("il periodo comprende tutto il giorno italiano, anche al cambio dell’ora", () => {
    expect(adminPeriodInstants("2026-12-01", "2026-12-17")).toEqual({ from: "2026-11-30T23:00:00.000Z", to: "2026-12-17T23:00:00.000Z" });
    expect(adminPeriodInstants("2026-03-29", "2026-03-29")).toEqual({ from: "2026-03-28T23:00:00.000Z", to: "2026-03-29T22:00:00.000Z" });
    expect(adminPeriodInstants("2026-10-25", "2026-10-25")).toEqual({ from: "2026-10-24T22:00:00.000Z", to: "2026-10-25T23:00:00.000Z" });
  });
  it("conserva la precisione della data del database nel cursore", () => {
    const rows: AdminScopeRecord[] = Array.from({ length: 26 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(26 - i).padStart(12, "0")}`, source: "audit_events", companyId: "a", companyName: "A", date: `2026-12-17T12:00:00.${String(123000 + i).padStart(6, "0")}+00:00`, title: "Azione", status: null, actor: null, note: null }));
    const page = adminRecordsPage(rows);
    expect(page.rows[0]?.date).toBe("2026-12-17T12:00:00.123025+00:00");
    expect(parseAdminRecordCursor(page.next)?.date).toBe("2026-12-17T12:00:00.123001+00:00");
  });
});