import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";

import { PlatformHomeMockup } from "@/components/platform/platform-home-mockup";
import { getPlatformAccess } from "@/lib/platform.functions";

const TITLE = "Anteprima nuovo Pannello — Amministrazione piattaforma";
const DESCRIPTION = "Proposta del nuovo Pannello della piattaforma con dati finti: cose da fare, numeri di oggi, ordini della settimana e ultime attività.";

export const Route = createFileRoute("/piattaforma-anteprima")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlatformHomePreviewPage,
});

/** Stesso controllo d'accesso dell'area piattaforma: l'anteprima resta riservata al team interno. */
function PlatformHomePreviewPage() {
  const navigate = useNavigate();
  const { data: access, isLoading, isError } = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess(), retry: false });

  useEffect(() => {
    if (isError || (!isLoading && access && !access.isAdmin)) void navigate({ to: "/piattaforma-accesso", replace: true });
  }, [isError, isLoading, access, navigate]);

  if (isLoading || !access) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Caricamento" /></div>;
  }
  if (!access.isAdmin) return null;
  return <PlatformHomeMockup />;
}
