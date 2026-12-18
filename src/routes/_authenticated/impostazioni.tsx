import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { markCompanyChosen } from "@/lib/company-scope";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { AppInstallSettings } from "@/components/settings/app-install-settings";
import { PushNotificationsSettings } from "@/components/settings/push-notifications-settings";
import { DashboardGrid } from "@/components/navigation/dashboard-grid";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/_authenticated/impostazioni")({ head: () => ({ meta: [{ title: "Impostazioni — Trevi Fruit" }, { name: "description", content: "Configurazioni personali, aziendali e tecniche di Trevi Fruit." }, { property: "og:title", content: "Impostazioni — Trevi Fruit" }, { property: "og:description", content: "Configurazioni personali, aziendali e tecniche di Trevi Fruit." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: Impostazioni });
function Impostazioni() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    markCompanyChosen("", false);
    navigate({ to: "/auth", replace: true });
  }

  return <AppShell title="Impostazioni" description="Configura il tuo spazio di lavoro e l’azienda."><DashboardGrid dashboard="impostazioni" /><PushNotificationsSettings /><AppInstallSettings /><div className="mt-6 border-t border-border pt-4"><Button variant="outline" onClick={handleSignOut}><LogOut className="h-4 w-4" />Esci</Button></div></AppShell>;
}