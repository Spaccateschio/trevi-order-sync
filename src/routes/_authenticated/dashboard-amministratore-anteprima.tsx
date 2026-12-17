import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { AdminDashboardPreview } from "@/components/companies/admin-dashboard-preview";

const title = "Dashboard amministratore — bozza — Trevi Fruit";
const description = "Bozza della Home unica dell'amministratore: riepilogo, ordini, saldo e avvisi di tutte le aziende in sola lettura, con dati di esempio.";

export const Route = createFileRoute("/_authenticated/dashboard-amministratore-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <AppShell title="Dashboard amministratore" description="Tutte le aziende in un’unica Home di sola lettura. Questa è una bozza con dati di esempio.">
      <AdminDashboardPreview />
    </AppShell>
  );
}
