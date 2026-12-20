import { describe, expect, it } from "vitest";
import { pushMessage, pushSendResult } from "./push-send";

describe("invio notifiche", () => {
  it("riprova solo errori temporanei", () => {
    expect(pushSendResult(429, "").retry).toBe(true);
    expect(pushSendResult(503, "").retry).toBe(true);
    expect(pushSendResult(403, "").retry).toBe(false);
    expect(pushSendResult(200, "").ok).toBe(true);
  });
  it("elimina token non validi senza riprovare", () => {
    expect(pushSendResult(404, "UNREGISTERED")).toMatchObject({ invalid: true, retry: false });
    expect(pushSendResult(400, "INVALID_ARGUMENT")).toMatchObject({ invalid: true, retry: false });
    expect(pushSendResult(404, "not found").invalid).toBe(false);
  });
  it("un solo messaggio mostrato dal worker, senza importi o note", () => {
    const message = pushMessage({ token: "device", title: "Cliente", body: "Ordine inserito ORD-1", deliveryId: "delivery", path: "/dashboard" });
    expect(message.message).not.toHaveProperty("notification");
    expect(message.message.data).toEqual({ title: "Cliente", body: "Ordine inserito ORD-1", deliveryId: "delivery", path: "/dashboard" });
    expect(message.message.webpush.headers.TTL).toBe("7200");
  });
});