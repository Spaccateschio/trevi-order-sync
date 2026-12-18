import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPlatformAccess } from "@/lib/platform.functions";
import { findSharedImageMatches, saveSharedImage } from "@/lib/shared-images.functions";
import { BulkImageUploadPreview, type BulkLive } from "./bulk-image-upload-preview";
import { taxonomyFromCategories } from "./bulk-image-review";
import { useImageCategories } from "./image-category-fields";

/** Caricamento reale di più immagini: stessa schermata dell'anteprima, collegata alla galleria. Solo aggiunte (id sempre nullo), una chiamata per foto. */
export function BulkImageUpload() {
  const access = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess() });
  const categories = useImageCategories();
  const find = useServerFn(findSharedImageMatches);
  const save = useServerFn(saveSharedImage);
  const client = useQueryClient();
  const rows = categories.data;
  const live = useMemo<BulkLive | null>(() => rows ? {
    taxonomy: taxonomyFromCategories(rows),
    findMatches: async (items) => (await find({ data: { items } })).matches,
    save: async (image) => { await save({ data: { id: null, ...image } }); await client.invalidateQueries({ queryKey: ["shared-images"] }); },
  } : null, [rows, find, save, client]);
  if (access.isPending) return <Loader2 className="h-6 w-6 animate-spin" />;
  if (access.data?.isSuper !== true) return <p role="alert">Accesso riservato al super amministratore.</p>;
  if (categories.isError) return <div role="alert" className="space-y-2 text-sm text-destructive"><p>Impossibile leggere l’elenco delle categorie.</p><Button variant="outline" onClick={() => void categories.refetch()}>Riprova</Button></div>;
  if (!live) return <Loader2 className="h-6 w-6 animate-spin" />;
  return <BulkImageUploadPreview live={live} />;
}
