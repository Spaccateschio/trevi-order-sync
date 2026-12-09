import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { PushNotificationsMockup } from "@/components/settings-mockup/push-notifications-mockup";

const description = "Anteprima con dati finti delle notifiche sul telefono: nessun avviso reale viene inviato.";

export const Route = createFileRoute("/_authenticated/impostazioni_/notifiche-anteprima")({
  head: () => ({
    meta: [
      { title: "Notifiche sul telefono (anteprima) — Suitefficio" },
      { name: "description", content: description },
      { property: "og:title", content: "Notifiche sul telefono (anteprima) — Suitefficio" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <AppShell title="Notifiche sul telefono" description="Anteprima con dati finti: nessuna notifica vera, nessun dato salvato.">
      <PushNotificationsMockup />
    </AppShell>
  ),
});
