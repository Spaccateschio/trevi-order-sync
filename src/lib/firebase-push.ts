import { pushDeviceCondition, readPushEnv } from "./push-device";

export type PushRegistration = { status: "registered"; token: string } | { status: "not-configured" | "unsupported" | "open-in-new-tab" | "denied" | "install-first" };

export function firebasePushConfig() {
  const appId = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as string | undefined;
  return {
    apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as string | undefined,
    projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as string | undefined,
    appId,
    messagingSenderId: appId?.split(":")[1] ?? "",
    vapidKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as string | undefined,
  };
}

/** Only from a user action, never on page load or within the editor iframe. */
export async function registerFirebasePush(): Promise<PushRegistration> {
  if (window.top !== window.self) return { status: "open-in-new-tab" };
  const { vapidKey, ...config } = firebasePushConfig();
  if (!config.apiKey || !config.projectId || !config.appId || !config.messagingSenderId || !vapidKey) return { status: "not-configured" };
  const condition = pushDeviceCondition(readPushEnv());
  if (condition === "non_installata") return { status: "install-first" };
  if (condition === "non_supportato") return { status: "unsupported" };
  if (condition === "bloccato") return { status: "denied" };
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };
  const { isSupported, getMessaging, getToken } = await import("firebase/messaging");
  if (!(await isSupported())) return { status: "unsupported" };
  const { initializeApp, getApps } = await import("firebase/app");
  const app = getApps().find((item) => item.name === "suitefficio-push") ?? initializeApp({ apiKey: config.apiKey, projectId: config.projectId, appId: config.appId, messagingSenderId: config.messagingSenderId }, "suitefficio-push");
  const params = new URLSearchParams({ apiKey: config.apiKey, projectId: config.projectId, appId: config.appId, messagingSenderId: config.messagingSenderId });
  const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${params}`, { scope: "/" });
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: registration });
  return token ? { status: "registered", token } : { status: "denied" };
}

/** Foreground notifications use the same worker, so clicking still opens the app. */
export async function listenFirebasePush(): Promise<() => void> {
  if (window.top !== window.self || !("Notification" in window) || Notification.permission !== "granted") return () => {};
  const config = firebasePushConfig();
  if (!config.apiKey || !config.projectId || !config.appId || !config.messagingSenderId) return () => {};
  const { getApps, initializeApp } = await import("firebase/app");
  const app = getApps().find((item) => item.name === "suitefficio-push") ?? initializeApp({ apiKey: config.apiKey, projectId: config.projectId, appId: config.appId, messagingSenderId: config.messagingSenderId }, "suitefficio-push");
  const { getMessaging, onMessage, isSupported } = await import("firebase/messaging");
  if (!(await isSupported())) return () => {};
  return onMessage(getMessaging(app), (payload) => {
    const data = payload.data;
    if (!data?.["title"]) return;
    void navigator.serviceWorker.getRegistration("/").then((registration) => registration?.showNotification(data["title"]!, {
      body: data["body"] ?? "", icon: "/icon-192.png", tag: data["deliveryId"] ?? "suitefficio",
      data: { path: data["path"] ?? "/dashboard" },
    }));
  });
}