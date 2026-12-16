import { describe, expect, it } from "vitest";

import { headerAttentionClass } from "@/components/navigation/header-attention";
import { addDays, calendarEntries, entriesOn, isIsoDate, markedDays, overdue, upcoming, weekOf, type CalendarItem } from "./calendar-rules";
import { completeNote, doneNotes, moveNote, notesOnPage, noteTilt, reopenNote, type StickyNote } from "./sticky-notes-rules";

const note = (id: string, extra: Partial<StickyNote> = {}): StickyNote => ({ id, title: id, body: "", color: "giallo", dueDate: null, pageKey: "pannello", everywhere: false, x: 0, y: 0, z: 1, doneAt: null, ...extra });
const item = (id: string, date: string, extra: Partial<CalendarItem> = {}): CalendarItem => ({ id, title: id, date, time: null, kind: "da-fare", done: false, ...extra });

describe("post-it", () => {
  it("un post-it fatto si chiude, resta in archivio e si può riaprire", () => {
    const done = completeNote([note("a"), note("b")], "a", "2026-12-16");
    expect(notesOnPage(done, "pannello").map((n) => n.id)).toEqual(["b"]);
    expect(doneNotes(done).map((n) => n.id)).toEqual(["a"]);
    expect(notesOnPage(reopenNote(done, "a"), "pannello").map((n) => n.id)).toEqual(["a", "b"]);
  });

  it("compare sulla pagina dove è nato, oppure ovunque se appuntato su tutte", () => {
    const notes = [note("a", { pageKey: "prezzi" }), note("b", { pageKey: "prezzi", everywhere: true }), note("c")];
    expect(notesOnPage(notes, "pannello").map((n) => n.id)).toEqual(["b", "c"]);
    expect(notesOnPage(notes, "prezzi").map((n) => n.id)).toEqual(["a", "b"]);
  });

  it("trascinato resta dentro la scrivania e finisce sopra gli altri", () => {
    const moved = moveNote([note("a", { z: 1 }), note("b", { z: 2 })], "a", 1.4, -0.2);
    expect(moved[0]).toMatchObject({ x: 1, y: 0, z: 3 });
    expect(moved[1]).toMatchObject({ z: 2 });
  });

  it("è sempre leggermente storto, allo stesso modo a ogni apertura", () => {
    for (const id of ["n1", "n2", "n3", "n101", "x"]) {
      const tilt = noteTilt(id);
      expect(Math.abs(tilt)).toBeGreaterThanOrEqual(2);
      expect(Math.abs(tilt)).toBeLessThanOrEqual(6);
      expect(noteTilt(id)).toBe(tilt);
    }
  });
});

describe("calendario", () => {
  const notes = [note("con", { dueDate: "2026-12-18" }), note("senza"), note("fatto", { dueDate: "2026-12-10", doneAt: "2026-12-10" })];
  const items = [item("oggi", "2026-12-16", { time: "15:00" }), item("ieri", "2026-12-15"), item("chiusa", "2026-12-20", { done: true })];
  const entries = calendarEntries(items, notes);

  it("i post-it con data compaiono nel calendario, quelli senza no", () => {
    expect(entriesOn(entries, "2026-12-18")).toMatchObject([{ source: "post-it", refId: "con", done: false }]);
    expect(entries.some((entry) => entry.refId === "senza")).toBe(false);
    expect(entriesOn(entries, "2026-12-10")).toMatchObject([{ refId: "fatto", done: true }]);
  });

  it("separa ciò che è in ritardo da ciò che arriva, senza le cose fatte", () => {
    expect(overdue(entries, "2026-12-16").map((entry) => entry.refId)).toEqual(["ieri"]);
    expect(upcoming(entries, "2026-12-16").map((entry) => entry.refId)).toEqual(["oggi", "con"]);
    expect(upcoming(entries, "2026-12-16", 1)).toHaveLength(1);
    expect(markedDays(entries).sort()).toEqual(["2026-12-15", "2026-12-16", "2026-12-18"]);
  });

  it("la settimana va da lunedì a domenica, anche a cavallo dell'anno", () => {
    expect(weekOf("2026-12-16")).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(weekOf("2027-01-01")[0]).toBe("2026-12-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-12-16")).toBe(true);
  });
});

describe("movimento dei riquadri «Da fare adesso»", () => {
  it("a zero resta fermo, sopra zero si muove", () => {
    expect(headerAttentionClass(0)).toBeUndefined();
    expect(headerAttentionClass(3)).toBe("header-bell-motion");
  });
});
