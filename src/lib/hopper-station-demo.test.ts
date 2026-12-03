import { describe, expect, it } from "vitest";

import {
  DEMO_USERS, adminFreeStation, advanceTime, buildStationResponse, buzzerRings, chooseStation, confirmLine, connectionOf, deviceOf, enterOrder,
  exitOrder, initialStationState, leaveStation, markReady, releaseOrder, sessionOfStation, setDeviceOnline, setHopperArticle, setStationActive,
  type StationState,
} from "./hopper-station-demo";

const [mario, lucia, andrea] = [DEMO_USERS[0]!, DEMO_USERS[1]!, DEMO_USERS[2]!];
const ok = (out: { state: StationState; error: string | null }) => {
  expect(out.error).toBeNull();
  return out.state;
};
const marioOnS1 = () => ok(chooseStation(initialStationState(), "s1", mario));
const lamps = (s: StationState, station = "s1") => buildStationResponse(s, station).tramogge.filter((t) => t.accesa).map((t) => t.codice_scheda);

describe("mockup postazioni tramogge: postazione scelta dal dispositivo", () => {
  it("senza postazione scelta, entrare in un ordine non accende nulla", () => {
    const s = ok(enterOrder(initialStationState(), "o1", mario));
    const res = buildStationResponse(s, "s1");
    expect(res.ordine).toBeNull();
    expect(res.righe).toEqual([]);
    expect(lamps(s)).toEqual([]);
    expect(buzzerRings(null, res)).toBe(false);
  });

  it("scelta una volta la postazione, ogni ordine in cui si entra arriva da solo; uscendo la scheda torna in attesa ma la postazione resta", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    const first = buildStationResponse(s, "s1");
    expect(first.ordine?.numero).toBe("ORD-2026-0412");
    expect(first.postazione.preparatore).toBe("Mario");
    expect(buzzerRings(null, first)).toBe(true);
    s = ok(exitOrder(s, mario));
    expect(buildStationResponse(s, "s1").ordine).toBeNull();
    expect(sessionOfStation(s, "s1")?.userId).toBe("u1");
    expect(s.orders.find((o) => o.id === "o1")?.takenBy).toBe("u1");
    s = ok(enterOrder(s, "o3", mario));
    expect(s.orders.find((o) => o.id === "o3")?.takenBy).toBe("u1");
    expect(buildStationResponse(s, "s1").ordine?.numero).toBe("ORD-2026-0414");
  });

  it("rientro: dati aggiornati e nuovo arrivo (il buzzer suona di nuovo); la rilettura dello stesso ordine non suona", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    const first = buildStationResponse(s, "s1").ordine!.assegnazione;
    s = ok(confirmLine(s, "o1", "o1-2", mario));
    expect(buzzerRings(first, buildStationResponse(s, "s1"))).toBe(false);
    s = ok(enterOrder(ok(exitOrder(s, mario)), "o1", mario));
    const again = buildStationResponse(s, "s1");
    expect(again.ordine!.assegnazione).not.toBe(first);
    expect(buzzerRings(first, again)).toBe(true);
    expect(again.righe.find((r) => r.codice === "0206")?.da_preparare).toBe(false);
    expect(lamps(s)).toEqual(["T1"]);
  });

  it("due righe sulla stessa tramoggia: la lampadina si spegne solo quando sono confermate entrambe", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    expect(lamps(s)).toEqual(["T1", "T2"]);
    s = ok(confirmLine(s, "o1", "o1-1", mario));
    expect(lamps(s)).toEqual(["T1", "T2"]);
    s = ok(confirmLine(s, "o1", "o1-5", mario));
    expect(lamps(s)).toEqual(["T2"]);
  });

  it("le righe manuali restano sul display; finiti gli articoli su tramoggia la postazione torna in attesa senza segnare «Pronto»", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    const res = buildStationResponse(s, "s1");
    expect(res.righe).toHaveLength(5);
    expect(res.righe.filter((r) => r.tramoggia === null).map((r) => r.codice)).toEqual(["0320", "0104"]);
    expect(res.riepilogo).toEqual({ tramogge_da_preparare: 3, manuali_da_preparare: 2 });
    for (const id of ["o1-1", "o1-2", "o1-5"]) s = ok(confirmLine(s, "o1", id, mario));
    expect(buildStationResponse(s, "s1").ordine).toBeNull();
    expect(sessionOfStation(s, "s1")?.userId).toBe("u1");
    expect(s.orders.find((o) => o.id === "o1")?.ready).toBe(false);
  });

  it("una postazione in uso non si prende, non si sovrascrive e non si disattiva", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    expect(chooseStation(s, "s1", lucia).error).toContain("in uso da Mario");
    s = ok(enterOrder(s, "o2", lucia));
    expect(buildStationResponse(s, "s1").ordine?.numero).toBe("ORD-2026-0412");
    expect(setStationActive(s, "s1", false).error).toContain("in uso da Mario");
    expect(chooseStation(s, "s3", lucia).error).toContain("disattivata");
  });

  it("cambiare o lasciare la postazione: la precedente si libera per gli altri", () => {
    let s = ok(enterOrder(marioOnS1(), "o3", mario));
    s = ok(chooseStation(s, "s2", mario));
    expect(sessionOfStation(s, "s1")).toBeNull();
    expect(buildStationResponse(s, "s2").ordine?.numero).toBe("ORD-2026-0414");
    s = ok(chooseStation(s, "s1", lucia));
    s = ok(leaveStation(s, mario));
    expect(sessionOfStation(s, "s2")).toBeNull();
    expect(deviceOf(s, "u1").stationId).toBeNull();
    expect(buildStationResponse(s, "s2").ordine).toBeNull();
  });

  it("«Libera postazione» solo per l'amministratore; chi la teneva non la riprende da solo", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    expect(adminFreeStation(s, "s1", lucia).error).toContain("amministratore");
    s = ok(adminFreeStation(s, "s1", andrea));
    expect(sessionOfStation(s, "s1")).toBeNull();
    expect(deviceOf(s, "u1").notice).toContain("liberata dall'amministratore");
    s = ok(enterOrder(ok(exitOrder(s, mario)), "o1", mario));
    s = ok(setDeviceOnline(s, "u1", true));
    expect(buildStationResponse(s, "s1").ordine).toBeNull();
    expect(s.orders.find((o) => o.id === "o1")?.takenBy).toBe("u1");
    s = ok(chooseStation(s, "s1", lucia));
    expect(sessionOfStation(s, "s1")?.userId).toBe("u2");
  });

  it("browser chiuso o rete persa: la postazione resta fino a 2 minuti, poi si libera; al ritorno si riprende solo se libera", () => {
    let s = ok(enterOrder(marioOnS1(), "o1", mario));
    s = ok(setDeviceOnline(s, "u1", false));
    s = ok(advanceTime(s, 105));
    expect(buildStationResponse(s, "s1").ordine?.numero).toBe("ORD-2026-0412");
    const back = ok(setDeviceOnline(s, "u1", true));
    expect(ok(advanceTime(back, 300)).sessions).toHaveLength(1);
    s = ok(advanceTime(s, 15));
    expect(sessionOfStation(s, "s1")).toBeNull();
    expect(buildStationResponse(s, "s1").ordine).toBeNull();
    expect(deviceOf(s, "u1").notice).toContain("Nessun segnale da 2 minuti");
    const resumed = ok(setDeviceOnline(s, "u1", true));
    expect(buildStationResponse(resumed, "s1").ordine?.numero).toBe("ORD-2026-0412");
    const taken = ok(setDeviceOnline(ok(chooseStation(s, "s1", lucia)), "u1", true));
    expect(sessionOfStation(taken, "s1")?.userId).toBe("u2");
    expect(deviceOf(taken, "u1").stationId).toBeNull();
    expect(deviceOf(taken, "u1").notice).toContain("in uso da Lucia");
  });

  it("mai sulla postazione: ordine scaricato da Danea, senza articoli su tramoggia, di un altro preparatore", () => {
    const base = marioOnS1();
    expect(buildStationResponse(ok(enterOrder(base, "o5", mario)), "s1").ordine).toBeNull();
    expect(buildStationResponse(ok(enterOrder(base, "o2", mario)), "s1").ordine).toBeNull();
    const luciaOnS1 = ok(chooseStation(initialStationState(), "s1", lucia));
    expect(buildStationResponse(ok(enterOrder(luciaOnS1, "o4", lucia)), "s1").ordine).toBeNull();
  });

  it("«Pronto» e rilascio liberano la scheda; conferma e «Pronto» solo di chi ha preso l'ordine", () => {
    const s = ok(enterOrder(marioOnS1(), "o1", mario));
    expect(confirmLine(s, "o1", "o1-1", lucia).error).toContain("Preso da Mario");
    expect(markReady(s, "o1", andrea).error).toContain("Preso da Mario");
    expect(buildStationResponse(ok(markReady(s, "o1", mario)), "s1").ordine).toBeNull();
    const released = ok(releaseOrder(s, "o1", andrea));
    expect(buildStationResponse(released, "s1").ordine).toBeNull();
    expect(deviceOf(released, "u1").openOrderId).toBeNull();
    expect(sessionOfStation(released, "s1")?.userId).toBe("u1");
  });

  it("collegamento della scheda dall'ultima lettura; un articolo sta su una sola tramoggia della postazione", () => {
    const s = initialStationState();
    expect(connectionOf(s.stations[0]!).online).toBe(true);
    expect(connectionOf({ ...s.stations[0]!, lastSeenSecondsAgo: 31 }).online).toBe(false);
    expect(connectionOf(s.stations[2]!).label).toBe("Mai collegata");
    expect(setHopperArticle(s, "s1", "T2", "0250").error).toContain("già associato");
    expect(ok(setHopperArticle(s, "s1", "T2", "0104")).stations[0]!.hoppers[1]!.articleCode).toBe("0104");
  });
});
