import { createFileRoute } from "@tanstack/react-router";
import { ImageOff, Images, Send, Undo2, Unlink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { DEMO_CATEGORIES, DEMO_COMPANY_PRODUCTS, DEMO_LIBRARY, DEMO_OWN_PHOTO_URL, type DemoLibraryImage } from "@/components/platform/image-library-demo-data";
import {
  EntryFields, FilePickButton, Hint, LibraryBrowser, LibraryTile, optimizeForLibrary, type EntryDraft,
} from "@/components/platform/image-library-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { checkEntry, formatBytes, productImageSource } from "@/lib/image-library";

const title = "Immagini dalla libreria — Anteprima";
const description = "Anteprima con dati finti: scegliere per un prodotto un'immagine dalla libreria condivisa.";

export const Route = createFileRoute("/_authenticated/libreria-immagini-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LibraryPickPreview,
});

type OwnPhoto = { tone: number; url: string | null; sourceBytes: number | null; byteSize: number | null };
type PreviewProduct = {
  id: string; code: string; name: string; own: OwnPhoto | null; libraryImageId: string | null; preferLibrary: boolean; proposed: boolean;
};

const LIBRARY_IDS = new Set(DEMO_LIBRARY.map((item) => item.id));
const START: PreviewProduct[] = DEMO_COMPANY_PRODUCTS.map((p) => ({
  id: p.id, code: p.code, name: p.name, libraryImageId: p.libraryImageId, preferLibrary: false, proposed: false,
  own: p.ownPhotoTone === null ? null : { tone: p.ownPhotoTone, url: DEMO_OWN_PHOTO_URL, sourceBytes: null, byteSize: null },
}));

function LibraryPickPreview() {
  const [products, setProducts] = useState<PreviewProduct[]>(START);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ productId: string; image: DemoLibraryImage } | null>(null);
  const [proposingFor, setProposingFor] = useState<string | null>(null);
  const [draft, setDraft] = useState<EntryDraft>({ name: "", category: "", keywords: "" });

  const patch = (id: string, value: Partial<PreviewProduct>) => setProducts((list) => list.map((p) => (p.id === id ? { ...p, ...value } : p)));
  const picking = products.find((p) => p.id === pickingFor) ?? null;

  function pick(image: DemoLibraryImage) {
    if (!picking) return;
    setPickingFor(null);
    if (picking.own) { setConfirm({ productId: picking.id, image }); return; }
    patch(picking.id, { libraryImageId: image.id });
    toast.success(`«${image.name}» collegata al prodotto (anteprima).`);
  }

  async function upload(product: PreviewProduct, file: File) {
    try {
      const optimized = await optimizeForLibrary(file);
      patch(product.id, { own: { tone: 3, url: optimized.url, sourceBytes: optimized.sourceBytes, byteSize: optimized.byteSize }, preferLibrary: false, proposed: false });
      toast.success("Foto ottimizzata (anteprima: nulla è stato inviato).");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Operazione non riuscita.");
    }
  }

  function propose() {
    if (!proposingFor) return;
    const problem = checkEntry(draft.name, draft.category, DEMO_CATEGORIES);
    if (problem) { toast.error(problem); return; }
    patch(proposingFor, { proposed: true });
    setProposingFor(null);
    toast.success("Proposta inviata all'amministratore della piattaforma (anteprima).");
  }

  return (
    <AppShell title="Immagini dalla libreria" description="Anteprima con dati finti: nulla viene salvato.">
      <Hint label="Come funziona">
        <p>Per ogni prodotto puoi scegliere un'immagine dalla libreria condivisa, senza scattare o caricare una foto. La scelta è sempre tua: l'app non abbina nulla da sola.</p>
        <p>Se il prodotto ha già una foto tua, resta quella finché non decidi di usare la libreria; la foto non viene cancellata e puoi tornarci.</p>
        <p>Se carichi una foto nuova, viene resa quadrata e leggera e la puoi proporre alla libreria: entra solo dopo l'approvazione dell'amministratore della piattaforma.</p>
      </Hint>

      <ul className="mt-3 grid gap-3 md:grid-cols-3">
        {products.map((product) => {
          const source = productImageSource({ ownPhoto: product.own !== null, libraryImageId: product.libraryImageId, preferLibrary: product.preferLibrary }, LIBRARY_IDS);
          const linked = DEMO_LIBRARY.find((item) => item.id === product.libraryImageId) ?? null;
          return (
            <li key={product.id} className="space-y-3 rounded-xl border border-border bg-card p-3">
              <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
                {source === "propria" && product.own ? <LibraryTile name={product.name} tone={product.own.tone} url={product.own.url} />
                  : source === "libreria" && linked ? <LibraryTile name={linked.name} tone={linked.tone} url={linked.url} />
                  : <span className="flex aspect-square w-full items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground"><ImageOff className="h-6 w-6" aria-hidden /></span>}
                <div className="min-w-0 space-y-1">
                  <p className="text-xs text-muted-foreground">{product.code}</p>
                  <h2 className="break-words font-semibold">{product.name}</h2>
                  <Badge variant={source === "nessuna" ? "outline" : "secondary"}>
                    {source === "propria" ? "Foto propria" : source === "libreria" && linked ? `Dalla libreria: ${linked.name}` : "Senza immagine"}
                  </Badge>
                </div>
              </div>
              {product.own?.sourceBytes != null && product.own.byteSize != null && (
                <p className="text-sm text-muted-foreground">Foto alleggerita: da {formatBytes(product.own.sourceBytes)} a {formatBytes(product.own.byteSize)}.</p>
              )}
              {product.proposed && <Badge variant="outline">Proposta alla libreria: in attesa di approvazione</Badge>}
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-11" onClick={() => setPickingFor(product.id)}><Images className="h-4 w-4" aria-hidden />Scegli dalla libreria</Button>
                <FilePickButton label="Carica una foto" onFile={(file) => upload(product, file)} />
                {source === "libreria" && product.own && (
                  <Button variant="ghost" className="min-h-11" onClick={() => patch(product.id, { preferLibrary: false })}><Undo2 className="h-4 w-4" aria-hidden />Torna alla foto propria</Button>
                )}
                {source === "libreria" && !product.own && (
                  <Button variant="ghost" className="min-h-11" onClick={() => patch(product.id, { libraryImageId: null })}><Unlink className="h-4 w-4" aria-hidden />Togli collegamento</Button>
                )}
                {product.own?.url && !product.proposed && (
                  <Button variant="ghost" className="min-h-11" onClick={() => { setDraft({ name: "", category: "", keywords: "" }); setProposingFor(product.id); }}><Send className="h-4 w-4" aria-hidden />Proponi alla libreria</Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={picking !== null} onOpenChange={(open) => { if (!open) setPickingFor(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Scegli dalla libreria</DialogTitle>
            <DialogDescription>{picking?.name ?? ""}</DialogDescription>
          </DialogHeader>
          <LibraryBrowser items={DEMO_LIBRARY} onPick={pick} selectedId={picking?.libraryImageId ?? null} suggestionQuery={picking?.name ?? ""} />
        </DialogContent>
      </Dialog>

      <Dialog open={confirm !== null} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Usare l'immagine della libreria?</DialogTitle>
            <DialogDescription>Questo prodotto ha già una foto tua. Se confermi, si vedrà «{confirm?.image.name ?? ""}»; la tua foto non viene cancellata e puoi tornarci quando vuoi.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirm(null)}>Tieni la foto propria</Button>
            <Button className="min-h-11" onClick={() => { if (confirm) patch(confirm.productId, { libraryImageId: confirm.image.id, preferLibrary: true }); setConfirm(null); }}>Usa la libreria</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={proposingFor !== null} onOpenChange={(open) => { if (!open) setProposingFor(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Proponi alla libreria</DialogTitle>
            <DialogDescription>Proponi solo foto fatte da te o dalla tua azienda. Decide l'amministratore della piattaforma.</DialogDescription>
          </DialogHeader>
          <EntryFields value={draft} onChange={setDraft} />
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setProposingFor(null)}>Annulla</Button>
            <Button className="min-h-11" onClick={propose}>Invia proposta</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
