import { createFileRoute } from "@tanstack/react-router";

import { HomePreview } from "@/components/platform/preview/home-preview";
import { PlatformPreviewShell } from "@/components/platform/preview/preview-shell";

const TITLE = "Anteprima nuovo Pannello — Amministrazione piattaforma";
const DESCRIPTION = "Proposta della nuova Home della piattaforma con dati finti: cosa richiede attenzione, come sta andando oggi e cosa succede nel mercato.";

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

/** Anteprima isolata: stesso controllo d'accesso dell'area piattaforma (dentro il guscio), solo dati finti. */
function PlatformHomePreviewPage() {
  return <PlatformPreviewShell section={null}>{({ isSuper }) => <HomePreview isSuper={isSuper} />}</PlatformPreviewShell>;
}
