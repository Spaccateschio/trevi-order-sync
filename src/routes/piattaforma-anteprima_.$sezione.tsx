import { createFileRoute, Link } from "@tanstack/react-router";

import { DetailPreview } from "@/components/platform/preview/detail-preview";
import { PERIODS, toPeriod } from "@/components/platform/preview/market-rules";
import { PlatformPreviewShell } from "@/components/platform/preview/preview-shell";
import { PREVIEW_SECTIONS, toPreviewSection } from "@/components/platform/preview/preview-sections";

export const Route = createFileRoute("/piattaforma-anteprima_/$sezione")({
  validateSearch: (search: Record<string, unknown>): { periodo?: number } => {
    const value = Number(search["periodo"]);
    return PERIODS.some((period) => period === value) ? { periodo: value } : {};
  },
  head: ({ params }) => {
    const section = toPreviewSection(params.sezione);
    const title = `${section ? PREVIEW_SECTIONS[section].title : "Dettaglio"} — Anteprima amministrazione piattaforma`;
    const description = "Pagina di dettaglio dell'anteprima dell'area amministratore, con dati finti, periodo selezionabile e confronto col periodo precedente.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: PlatformPreviewDetailPage,
});

function PlatformPreviewDetailPage() {
  const { sezione } = Route.useParams();
  const { periodo } = Route.useSearch();
  const section = toPreviewSection(sezione);
  return (
    <PlatformPreviewShell section={section}>
      {({ isSuper }) => section ? <DetailPreview section={section} period={toPeriod(periodo)} isSuper={isSuper} /> : (
        <div className="space-y-3">
          <h1 className="font-display text-2xl font-bold text-foreground">Questa pagina non esiste</h1>
          <Link to="/piattaforma-anteprima" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-base font-semibold text-primary-foreground">Torna al Pannello</Link>
        </div>
      )}
    </PlatformPreviewShell>
  );
}
