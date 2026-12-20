import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

function worker() {
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const opened: string[] = [];
  let background = (_payload: { data: Record<string, string> }) => Promise.resolve();
  const listeners: Record<string, (event: { notification: { close: () => void; data: { path: string } }; waitUntil: (promise: Promise<unknown>) => void }) => void> = {};
  runInNewContext(readFileSync(new URL("../../public/firebase-messaging-sw.js", import.meta.url), "utf8"), {
    URL, importScripts: () => {},
    firebase: { initializeApp: () => {}, messaging: () => ({ onBackgroundMessage: (fn: typeof background) => { background = fn; } }) },
    self: {
      location: { origin: "https://suitefficio.com", toString: () => "https://suitefficio.com/firebase-messaging-sw.js" },
      addEventListener: (type: string, fn: typeof listeners[string]) => { listeners[type] = fn; },
      registration: { showNotification: (title: string, options: Record<string, unknown>) => { shown.push({ title, options }); return Promise.resolve(); } },
      clients: { matchAll: () => Promise.resolve([]), openWindow: (url: string) => { opened.push(url); return Promise.resolve(); } },
    },
  });
  return { shown, opened, background, click: async (path: string) => {
    let done = Promise.resolve<unknown>(null);
    listeners["notificationclick"]!({ notification: { close: () => {}, data: { path } }, waitUntil: (promise) => { done = promise; } });
    await done;
  } };
}

describe("notifiche con app chiusa", () => {
  it("mostra una notifica con titolo, testo e identificativo unico", async () => {
    const w = worker();
    await w.background({ data: { title: "Cliente", body: "Ordine inserito ORD-1", deliveryId: "one", path: "/dashboard" } });
    expect(w.shown).toHaveLength(1);
    expect(w.shown[0]?.title).toBe("Cliente");
    expect(w.shown[0]?.options["tag"]).toBe("one");
  });
  it("apre l’app e mai indirizzi esterni", async () => {
    const w = worker();
    await w.click("//outside.example/private");
    await w.click("/\\outside.example/private");
    await w.click("/dashboard");
    expect(w.opened).toEqual(["https://suitefficio.com/dashboard", "https://suitefficio.com/dashboard", "https://suitefficio.com/dashboard"]);
  });
});