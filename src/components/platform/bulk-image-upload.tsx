import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPlatformAccess } from "@/lib/platform.functions";
import { addSharedImageCategory, findSharedImageMatches } from "@/lib/shared-images.functions";
import { createSharedImageDraft, discardSharedImageDraft, listSharedImageDrafts, saveSharedImageDraft, updateSharedImageDraft } from "@/lib/shared-image-drafts.functions";
import { BulkImageUploadPreview, type BulkLive } from "./bulk-image-upload-preview";
import { taxonomyFromCategories } from "./bulk-image-review";
import { useImageCategories } from "./image-category-fields";

/** Caricamento reale di più immagini: stessa schermata dell'anteprima, con bozze salvate sul server e collegata alla galleria. Solo aggiunte, una chiamata per foto. */
export function BulkImageUpload() {
  const access = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess() });
  const categories = useImageCategories();
  const find = useServerFn(findSharedImageMatches);
  const list = useServerFn(listSharedImageDrafts); const create = useServerFn(createSharedImageDraft); const update = useServerFn(updateSharedImageDraft);
  const discard = useServerFn(discardSharedImageDraft); const save = useServerFn(saveSharedImageDraft); const addCategory = useServerFn(addSharedImageCategory);
  const client = useQueryClient();
  const rows = categories.data;
  const live = useMemo<BulkLive | null>(() => rows ? {
    taxonomy: taxonomyFromCategories(rows),
    findMatches: async (items) => (await find({ data: { items } })).matches,
    loadDrafts: async () => (await list()).drafts,
    createDraft: async (draft) => (await create({ data: draft })).id,
    updateDraft: async (draft) => { await update({ data: draft }); },
    discardDraft: async (id) => { await discard({ data: { id } }); },
    saveDraft: async (id) => { await save({ data: { id } }); await client.invalidateQueries({ queryKey: ["shared-images"] }); },
    addCategory: async (name, parent) => {
      // Il livello sopra si ritrova per nome nell'elenco gestito: il database ricontrolla permesso, livelli e doppioni.
      const child = (parentId: string | null, wanted: string | undefined) => rows.find((row) => row.parentId === parentId && row.name === wanted)?.id;
      const sectorId = parent.sector === undefined ? null : child(null, parent.sector);
      const parentId = parent.category === undefined ? sectorId : sectorId ? child(sectorId, parent.category) : undefined;
      if (parentId === undefined) throw new Error("Scegli prima il livello sopra");
      await addCategory({ data: { name, parentId } });
      await client.invalidateQueries({ queryKey: ["shared-image-categories"] });
      return name.trim();
    },
  } : null, [rows, find, list, create, update, discard, save, addCategory, client]);
  if (access.isPending) return <Loader2 className="h-6 w-6 animate-spin" />;
  if (access.data?.isSuper !== true) return <p role="alert">Accesso riservato al super amministratore.</p>;
  if (categories.isError) return <div role="alert" className="space-y-2 text-sm text-destructive"><p>Impossibile leggere l’elenco delle categorie.</p><Button variant="outline" onClick={() => void categories.refetch()}>Riprova</Button></div>;
  if (!live) return <Loader2 className="h-6 w-6 animate-spin" />;
  return <BulkImageUploadPreview live={live} />;
}
