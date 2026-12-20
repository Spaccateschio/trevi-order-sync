// Messaging only: never cache HTML, app assets or authentication requests.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path;
  const candidate = new URL(typeof path === "string" && /^\/(?!\/)/.test(path) ? path : "/dashboard", self.location.origin);
  const url = candidate.origin === self.location.origin ? candidate.href : new URL("/dashboard", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(url);
        return client.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");
const params = new URL(self.location).searchParams;
firebase.initializeApp(Object.fromEntries(["apiKey", "projectId", "appId", "messagingSenderId"].map((key) => [key, params.get(key)])));
firebase.messaging().onBackgroundMessage((payload) => {
  const data = payload.data || {};
  if (!data.title) return;
  return self.registration.showNotification(data.title, {
    body: data.body || "", icon: "/icon-192.png", badge: "/icon-192.png",
    tag: data.deliveryId || "suitefficio", data: { path: data.path || "/dashboard" },
  });
});