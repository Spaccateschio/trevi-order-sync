import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CatalogImagesPreview } from "@/components/platform/catalog-images-preview";
import { PlatformShell } from "@/components/platform/platform-shell";
import { getPlatformAccess } from "@/lib/platform.functions";

const title = "Cataloghi e immagini — Anteprima Suitefficio";
const description = "Anteprima del confronto fra nomi dei cataloghi e immagini della galleria, con scelta manuale e raccolta delle foto mancanti.";
export const Route = createFileRoute("/cataloghi-immagini-anteprima")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});
function Page() {
  const { data: access } = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess() });
  return <PlatformShell>{access?.isSuper ? <CatalogImagesPreview /> : <p>Anteprima riservata al super amministratore.</p>}</PlatformShell>;
}