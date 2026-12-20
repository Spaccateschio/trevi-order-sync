// Notifiche sul telefono: riconoscimento del dispositivo e lettura delle impostazioni. Regole e destinatari restano nel database.
import type { PushDeviceCondition, PushStatus, PushType } from "@/components/settings-mockup/push-notification-rules";
import { PUSH_TYPES, pushStatus } from "@/components/settings-mockup/push-notification-rules";

export type PushPlatform = "ios" | "android" | "desktop" | "altro";
export type PushEnv = {
  userAgent: string;
  hasNotification: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  permission: "default" | "granted" | "denied" | null;
  standalone: boolean;
};
export type PushDevice = { id: string; deviceId: string; platform: PushPlatform; label: string; lastSeenAt: string | null; tokenReady: boolean };
export type PushSettings = { enabled: boolean; allowedTypes: PushType[]; switchedOffTypes: PushType[]; devices: PushDevice[]; sendingActive: boolean };

export function pushPlatform(userAgent: string): PushPlatform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  if (/Windows|Macintosh|Linux|CrOS/i.test(userAgent)) return "desktop";
  return "altro";
}

function browserName(userAgent: string): string {
  if (/Edg\//.test(userAgent)) return "Edge";
  if (/Firefox\/|FxiOS\//.test(userAgent)) return "Firefox";
  if (/Chrome\/|CriOS\//.test(userAgent)) return "Chrome";
  if (/Safari\//.test(userAgent)) return "Safari";
  return "browser";
}

/** Nome mostrato in «I tuoi dispositivi»: mai dati personali, solo tipo di telefono e modo d'uso. */
export function pushDeviceLabel(userAgent: string, standalone: boolean): string {
  const platform = pushPlatform(userAgent);
  const device = platform === "ios" ? (/iPad/i.test(userAgent) ? "iPad" : "iPhone") : platform === "android" ? "Android" : platform === "desktop" ? "Computer" : "Dispositivo";
  return `${device} · ${standalone ? "app installata" : browserName(userAgent)}`;
}

/** Su iPhone le notifiche esistono solo con l'app installata: questo controllo viene prima del supporto del browser. */
export function pushDeviceCondition(env: PushEnv): PushDeviceCondition {
  if (pushPlatform(env.userAgent) === "ios" && !env.standalone) return "non_installata";
  if (!env.hasNotification || !env.hasServiceWorker || !env.hasPushManager) return "non_supportato";
  if (env.permission === "denied") return "bloccato";
  return "pronto";
}

/** «Attivo» solo se il telefono è pronto, l'interruttore dell'azienda è acceso e questo dispositivo è collegato. */
export function pushScreenStatus(condition: PushDeviceCondition, settings: PushSettings | null, deviceId: string | null): PushStatus {
  const linked = Boolean(settings && deviceId && settings.devices.some((device) => device.deviceId === deviceId && device.tokenReady));
  return pushStatus(condition, Boolean(settings?.enabled) && linked);
}

const isType = (value: unknown): value is PushType => typeof value === "string" && (PUSH_TYPES as readonly string[]).includes(value);
const isPlatform = (value: unknown): value is PushPlatform => value === "ios" || value === "android" || value === "desktop" || value === "altro";

/** Risposta di push_settings / manage_push_preferences: valori sconosciuti scartati, mai un'eccezione. */
export function parsePushSettings(raw: unknown): PushSettings {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  const allowed = list(data["allowed_types"]).filter(isType);
  return {
    enabled: data["enabled"] === true,
    allowedTypes: PUSH_TYPES.filter((type) => allowed.includes(type)),
    switchedOffTypes: list(data["switched_off_types"]).filter(isType),
    devices: list(data["devices"]).flatMap((item) => {
      const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      const id = row["id"], deviceId = row["device_id"], label = row["label"], seen = row["last_seen_at"];
      if (typeof id !== "string" || typeof deviceId !== "string" || typeof label !== "string") return [];
      return [{ id, deviceId, label, platform: isPlatform(row["platform"]) ? row["platform"] : "altro", lastSeenAt: typeof seen === "string" ? seen : null, tokenReady: row["token_ready"] === true }];
    }),
    sendingActive: data["sending_active"] === true,
  };
}

const DEVICE_KEY = "suitefficio-push-device-id";

/** Solo nel browser (useEffect o gestori di eventi). */
export function readPushEnv(): PushEnv {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const hasNotification = "Notification" in window;
  return {
    userAgent: navigator.userAgent,
    hasNotification,
    hasServiceWorker: "serviceWorker" in navigator,
    hasPushManager: "PushManager" in window,
    permission: hasNotification ? Notification.permission : null,
    standalone,
  };
}

/** Identificativo casuale di questo dispositivo, salvato solo qui: non contiene dati della persona. */
export function pushDeviceId(): string | null {
  try {
    const saved = window.localStorage.getItem(DEVICE_KEY);
    if (saved && saved.length >= 8) return saved;
    const created = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    return null;
  }
}
