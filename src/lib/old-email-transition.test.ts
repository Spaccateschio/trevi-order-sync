import { describe, expect, test } from "vitest";

import {
  addDays,
  daysLeft,
  deactivateAgain,
  deactivatedNotice,
  deactivationDate,
  reactivate,
  transitionNotice,
  transitionNotification,
  transitionStatus,
  transitionSummary,
} from "./old-email-transition";

const CONFIRMED = "2026-12-17";
const at = (days: number) => addDays(CONFIRMED, days);

describe("periodo di transizione delle vecchie email", () => {
  test("giorni rimanenti a 0, 7, 9, 10 e 12 giorni dalla conferma", () => {
    expect([0, 7, 9, 10, 12].map((days) => daysLeft(CONFIRMED, at(days)))).toEqual([10, 3, 1, 0, 0]);
    expect(deactivationDate(CONFIRMED)).toBe("2026-12-27");
  });

  test("stato: avviso, avviso urgente negli ultimi 3 giorni, disattivata dal decimo", () => {
    const status = (days: number) => transitionStatus({ confirmedOn: CONFIRMED, today: at(days) });
    expect([0, 6, 7, 9, 10, 12].map(status)).toEqual(["avviso", "avviso", "avviso_urgente", "avviso_urgente", "disattivata", "disattivata"]);
  });

  test("l'email del titolare non ha transizione", () => {
    expect(transitionStatus({ confirmedOn: CONFIRMED, today: at(12), isOwnerEmail: true })).toBe("attiva");
  });

  test("testo dell'avviso con data, giorni ed email del titolare", () => {
    expect(transitionNotice({ confirmedOn: CONFIRMED, today: at(0), ownerEmail: "a@alder.it" })).toBe(
      "Dal 27 dicembre 2026 questa email non sarà più attiva (tra 10 giorni). Da ora usa a@alder.it per entrare in tutte le tue aziende.",
    );
    expect(transitionNotice({ confirmedOn: CONFIRMED, today: at(9), ownerEmail: "a@alder.it" })).toContain("(tra 1 giorno)");
    expect(deactivatedNotice("a@alder.it")).toBe("Questa email non è più attiva. Usa a@alder.it");
  });

  test("la disattivazione è reversibile: riattivata torna attiva, e si può disattivare di nuovo", () => {
    const on = reactivate(undefined);
    expect(transitionStatus({ confirmedOn: CONFIRMED, today: at(12), state: on })).toBe("attiva");
    expect(transitionStatus({ confirmedOn: CONFIRMED, today: at(12), state: deactivateAgain(on) })).toBe("disattivata");
  });

  test("riepilogo e notifica al fornitore", () => {
    expect(transitionSummary("r2@riposati.it", "avviso", 8)).toBe("r2@riposati.it — scade tra 8 giorni");
    expect(transitionNotification("RIPOSATI GIOVANNI SRL", "avviso_urgente", 2)).toBe("RIPOSATI GIOVANNI SRL: vecchia email in transizione, scade tra 2 giorni");
    expect(transitionNotification("RIPOSATI GIOVANNI SRL", "disattivata", 0)).toBe("RIPOSATI GIOVANNI SRL: vecchia email disattivata");
  });
});
