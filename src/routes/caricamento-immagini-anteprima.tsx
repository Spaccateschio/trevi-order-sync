import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BulkImageUploadPreview } from "@/components/platform/bulk-image-upload-preview";
import { PlatformShell } from "@/components/platform/platform-shell";
import { getPlatformAccess } from "@/lib/platform.functions";

const title = "Carica più immagini — Anteprima Suitefficio";
const description = "Anteprima del caricamento di molte immagini nella galleria, con proposte da controllare e conferma una per una.";
export const Route = createFileRoute("/caricamento-immagini-anteprima")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Page,
});
function Page() {
  const { data: access } = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess() });
  return <PlatformShell>{access?.isSuper ? <BulkImageUploadPreview /> : <p>Anteprima riservata al super amministratore.</p>}</PlatformShell>;
}