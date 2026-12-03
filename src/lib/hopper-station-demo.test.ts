import { describe, expect, it } from "vitest";

import {
  DEMO_USERS, activeOf, buildStationResponse, buzzerRings, confirmLine, connectionOf, initialStationState, markReady, moveInQueue, queueOf,
  releaseOrder, removeFromStation, sendToStation, setHopperArticle, setStationActive, type StationState,
} from "./hopper-station-demo";

const [mario, lucia, andrea] = [DEMO_USERS[0]!, DEMO_USERS[1]!, DEMO_USERS[2]!];
const NOW = "2026-12-04T06:10:00+01:00";
const ok = (out: { state: StationState; error: string | null }) => {
  expect(out.error).toBeNull();
  return out.state;
};

describe("mockup postazioni tramogge: invio, coda e liberazione", () => {
  it("prima dell'invio la postazione non ha ordini: nessuna lampadina e nessun buzzer", () => {
    const res = buildStationResponse(initialStationState(), "s1");
    expect(res.ordine).toBeNull();
    expect(res.righe).toEqual([]);
    expect(buzzerRings(null, res)).toBe(false);
  });

  it("postazione libera: l'ordine parte; postazione occupata: il secondo va in coda e non sovrascrive", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    expect(activeOf(s, "s1")?.orderId).toBe("o1");
    s = ok(sendToStation(s, "o2", "s1", lucia, NOW));
    expect(activeOf(s, "s1")?.orderId).toBe("o1");
    expect(queueOf(s, "s1").map((a) => a.orderId)).toEqual(["o2"]);
    expect(buildStationResponse(s, "s1").riepilogo.in_coda).toBe(1);
  });

  it("invia solo chi ha preso l'ordine; rifiutati Danea, da preparare, senza articoli su tramoggia e doppio invio", () => {
    const s = initialStationState();
    expect(sendToStation(s, "o1", "s1", lucia, NOW).error).toContain("Preso da Mario");
    expect(sendToStation(s, "o1", "s1", andrea, NOW).error).toContain("Preso da Mario");
    expect(sendToStation(s, "o5", "s1", mario, NOW).error).toContain("Danea");
    expect(sendToStation(s, "o6", "s1", mario, NOW).error).toContain("Da preparare");
    expect(sendToStation(s, "o4", "s1", lucia, NOW).error).toContain("Nessun articolo sulle tramogge");
    expect(sendToStation(s, "o1", "s2", mario, NOW).error).toContain("disattivata");
    const sent = ok(sendToStation(s, "o1", "s1", mario, NOW));
    expect(sendToStation(sent, "o1", "s1", mario, NOW).error).toContain("già inviato");
  });

  it("la conferma di un articolo spegne solo la sua lampadina; le righe manuali restano visibili senza lampadina", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    expect(confirmLine(s, "o1", "o1-1", lucia).error).toContain("Preso da Mario");
    s = ok(confirmLine(s, "o1", "o1-1", mario));
    const res = buildStationResponse(s, "s1");
    expect(res.righe.map((r) => [r.codice, r.tramoggia?.codice_scheda ?? null, r.da_preparare])).toEqual([
      ["0250", "T1", false],
      ["0206", "T2", true],
      ["0320", null, true],
      ["0104", null, true],
    ]);
    expect(res.riepilogo).toEqual({ tramogge_da_preparare: 1, manuali_da_preparare: 2, in_coda: 0 });
    expect(res.ordine?.consegna).toBe("2026-12-04");
  });

  it("finiti gli articoli su tramoggia la postazione si libera, l'ordine NON diventa Pronto e parte il successivo", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    s = ok(sendToStation(s, "o2", "s1", lucia, NOW));
    s = ok(confirmLine(s, "o1", "o1-1", mario));
    s = ok(confirmLine(s, "o1", "o1-2", mario));
    const o1 = s.orders.find((o) => o.id === "o1")!;
    expect(o1.ready).toBe(false);
    expect(o1.takenBy).toBe("u1");
    expect(o1.lines.filter((l) => !l.done).map((l) => l.id)).toEqual(["o1-3", "o1-4"]);
    expect(activeOf(s, "s1")?.orderId).toBe("o2");
    expect(queueOf(s, "s1")).toEqual([]);
  });

  it("con la liberazione automatica spenta l'ordine resta sulla postazione fino a Pronto o rilascio", () => {
    let s: StationState = { ...initialStationState(), autoRelease: false };
    s = ok(sendToStation(s, "o1", "s1", mario, NOW));
    s = ok(sendToStation(s, "o2", "s1", lucia, NOW));
    s = ok(confirmLine(s, "o1", "o1-1", mario));
    s = ok(confirmLine(s, "o1", "o1-2", mario));
    expect(activeOf(s, "s1")?.orderId).toBe("o1");
    expect(buildStationResponse(s, "s1").riepilogo.tramogge_da_preparare).toBe(0);
    s = ok(markReady(s, "o1", mario));
    expect(activeOf(s, "s1")?.orderId).toBe("o2");
  });

  it("il rilascio dell'ordine libera la postazione; la coda salta gli ordini non più validi", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    s = ok(sendToStation(s, "o2", "s1", lucia, NOW));
    s = ok(sendToStation(s, "o3", "s1", mario, NOW));
    s = ok(markReady(s, "o2", lucia));
    expect(queueOf(s, "s1").map((a) => a.orderId)).toEqual(["o2", "o3"]);
    s = ok(releaseOrder(s, "o1", andrea));
    expect(activeOf(s, "s1")?.orderId).toBe("o3");
    expect(s.assignments).toHaveLength(1);
  });

  it("coda: priorità e rimozione solo dell'amministratore o di chi ha inviato; l'attivo non si sposta", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    s = ok(sendToStation(s, "o2", "s1", lucia, NOW));
    s = ok(sendToStation(s, "o3", "s1", mario, NOW));
    const [second, third] = queueOf(s, "s1");
    expect(moveInQueue(s, third!.id, -1, mario).error).toContain("amministratore");
    expect(moveInQueue(s, activeOf(s, "s1")!.id, 1, andrea).error).toContain("non in coda");
    s = ok(moveInQueue(s, third!.id, -1, andrea));
    expect(queueOf(s, "s1").map((a) => a.orderId)).toEqual(["o3", "o2"]);
    expect(activeOf(s, "s1")?.orderId).toBe("o1");
    expect(removeFromStation(s, second!.id, mario).error).toContain("Inviato da Lucia");
    s = ok(removeFromStation(s, second!.id, andrea));
    expect(queueOf(s, "s1").map((a) => a.orderId)).toEqual(["o3"]);
    s = ok(removeFromStation(s, activeOf(s, "s1")!.id, mario));
    expect(activeOf(s, "s1")?.orderId).toBe("o3");
  });

  it("buzzer: suona all'arrivo di un nuovo ordine con articoli su tramoggia, mai alle riletture dello stesso", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    const first = buildStationResponse(s, "s1");
    expect(buzzerRings(null, first)).toBe(true);
    const announced = first.ordine!.assegnazione;
    s = ok(confirmLine(s, "o1", "o1-1", mario));
    expect(buzzerRings(announced, buildStationResponse(s, "s1"))).toBe(false);
    s = ok(sendToStation(s, "o2", "s1", lucia, NOW));
    s = ok(confirmLine(s, "o1", "o1-2", mario));
    expect(buzzerRings(announced, buildStationResponse(s, "s1"))).toBe(true);
  });

  it("postazioni: occupata non si disattiva; cambiare l'articolo di una tramoggia cambia le lampadine; stato di collegamento", () => {
    let s = ok(sendToStation(initialStationState(), "o1", "s1", mario, NOW));
    expect(setStationActive(s, "s1", false).error).toContain("occupata");
    expect(setHopperArticle(s, "s1", "T2", "0250").error).toContain("già associato");
    s = ok(setHopperArticle(s, "s1", "T2", "0104"));
    expect(buildStationResponse(s, "s1").righe.map((r) => r.tramoggia?.codice_scheda ?? null)).toEqual(["T1", null, null, "T2"]);
    const [one, two] = s.stations;
    expect(connectionOf(one!)).toEqual({ online: true, label: "Ultima lettura 4 s fa" });
    expect(connectionOf(two!)).toEqual({ online: false, label: "Mai collegata" });
    expect(connectionOf({ ...one!, lastSeenSecondsAgo: 300 })).toEqual({ online: false, label: "Ultima lettura 5 min fa" });
  });
});
