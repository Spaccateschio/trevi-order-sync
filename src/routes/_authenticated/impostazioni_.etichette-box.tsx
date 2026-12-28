import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import {
  BoxLabelSettingsControls,
  useBoxLabelSettingsEditor,
} from "@/components/preparation/preparation-box-labels";
import { Button } from "@/components/ui/button";
import { hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/impostazioni_/etichette-box")({
  validateSearch: (search: Record<string, unknown>): { ordine?: string | undefined } => ({
    ordine: typeof search["ordine"] === "string" ? search["ordine"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Etichette box — Trevi Fruit" },
      { name: "description", content: "Misura e contenuti delle etichette per i colli della Preparazione." },
      { property: "og:title", content: "Etichette box — Trevi Fruit" },
      { property: "og:description", content: "Misura e contenuti delle etichette per i colli della Preparazione." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const { data: identity } = useIdentity();
  const allowed = hasRole(identity, "amministratore") || hasRole(identity, "operatore");
  const editor = useBoxLabelSettingsEditor();

  return (
    <AppShell title="Etichette box" description="Scegli la misura e cosa stampare sulle etichette dei colli.">
      {search.ordine ? (
        <Button asChild variant="outline" className="mb-4">
          <Link to="/operativo" search={{ etichette: search.ordine }}>
            <ArrowLeft className="size-4" />
            Torna all'ordine
          </Link>
        </Button>
      ) : null}
      {allowed ? (
        <div className="max-w-[520px] space-y-4 rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">
            Le scelte si salvano su questo dispositivo e valgono per ogni ordine.
          </p>
          <BoxLabelSettingsControls
            settings={editor.settings}
            width={editor.width}
            height={editor.height}
            sizeValid={editor.sizeValid}
            packages={3}
            onSize={editor.setSize}
            onChange={editor.update}
          />
          <p className="text-xs text-muted-foreground">
            Prima della stampa puoi cambiare queste stesse scelte dal foglio «Etichette box». Nella finestra di stampa scegli la tua etichettatrice.
          </p>
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Pagina riservata a chi prepara gli ordini dell'azienda.
        </p>
      )}
    </AppShell>
  );
}
