import { describe, expect, it } from "vitest";

import { parsePushSettings, pushDeviceCondition, pushDeviceLabel, pushPlatform, pushScreenStatus, type PushEnv } from "./push-device";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const env = (over: Partial<PushEnv>): PushEnv => ({ userAgent: ANDROID, hasNotification: true, hasServiceWorker: true, hasPushManager: true, permission: "default", standalone: false, ...over });

describe("riconoscimento del dispositivo", () => {
  it("tipo di telefono e nome mostrato", () => {
    expect(pushPlatform(IPHONE)).toBe("ios");
    expect(pushPlatform(ANDROID)).toBe("android");
    expect(pushPlatform(DESKTOP)).toBe("desktop");
    expect(pushDeviceLabel(IPHONE, true)).toBe("iPhone · app installata");
    expect(pushDeviceLabel(ANDROID, false)).toBe("Android · Chrome");
    expect(pushDeviceLabel(DESKTOP, false)).toBe("Computer · Chrome");
  });
  it("iPhone senza app installata: va installata, anche se il browser non offre le notifiche", () => {
    expect(pushDeviceCondition(env({ userAgent: IPHONE, hasNotification: false, hasPushManager: false, permission: null }))).toBe("non_installata");
    expect(pushDeviceCondition(env({ userAgent: IPHONE, standalone: true }))).toBe("pronto");
  });
  it("browser senza notifiche: non supportato; permesso negato: bloccato", () => {
    expect(pushDeviceCondition(env({ hasPushManager: false }))).toBe("non_supportato");
    expect(pushDeviceCondition(env({ permission: "denied" }))).toBe("bloccato");
    expect(pushDeviceCondition(env({ permission: "granted" }))).toBe("pronto");
  });
});

describe("stato mostrato", () => {
  const settings = parsePushSettings({ enabled: true, allowed_types: ["ordine_preparato"], switched_off_types: [], devices: [{ id: "1", device_id: "questo-telefono", platform: "ios", label: "iPhone · app installata", last_seen_at: null, token_ready: true }], sending_active: false });
  it("attivo solo con interruttore acceso e questo dispositivo collegato", () => {
    expect(pushScreenStatus("pronto", settings, "questo-telefono")).toBe("attivo");
    expect(pushScreenStatus("pronto", settings, "altro-telefono")).toBe("spento");
    expect(pushScreenStatus("pronto", { ...settings, enabled: false }, "questo-telefono")).toBe("spento");
    expect(pushScreenStatus("bloccato", settings, "questo-telefono")).toBe("bloccato");
    expect(pushScreenStatus("pronto", null, "questo-telefono")).toBe("spento");
    expect(pushScreenStatus("pronto", { ...settings, devices: settings.devices.map((device) => ({ ...device, tokenReady: false })) }, "questo-telefono")).toBe("spento");
  });
});

describe("lettura delle impostazioni", () => {
  it("scarta tipi e dispositivi non riconosciuti e non accende nulla da sola", () => {
    const parsed = parsePushSettings({ enabled: "sì", allowed_types: ["richiesta_modifica", "tipo_ignoto", "ordine_inserito"], switched_off_types: ["ordine_inserito", 3], devices: [{ id: 1 }, { id: "a", device_id: "b", label: "Android · Chrome", platform: "x" }] });
    expect(parsed.enabled).toBe(false);
    expect(parsed.allowedTypes).toEqual(["ordine_inserito", "richiesta_modifica"]);
    expect(parsed.switchedOffTypes).toEqual(["ordine_inserito"]);
    expect(parsed.devices).toEqual([{ id: "a", deviceId: "b", label: "Android · Chrome", platform: "altro", lastSeenAt: null, tokenReady: false }]);
    expect(parsed.sendingActive).toBe(false);
    expect(parsePushSettings(null).devices).toEqual([]);
  });
});
