import { Copy, Images, Inbox, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  checkEntry, duplicateGroups, findLibraryDuplicate, formatBytes, importPreview, linkedProducts, parseKeywords, LIBRARY_SIDE,
} from "@/lib/image-library";
import { cn } from "@/lib/utils";
import {
  DEMO_CATEGORIES, DEMO_IMPORT_FILES, DEMO_LIBRARY, DEMO_LINKS, DEMO_PROPOSALS, type DemoLibraryImage, type DemoProposal,
} from "./image-library-demo-data";
import {
  EntryFields, FilePickButton, FOCUS, Hint, LibraryBrowser, LibraryTile, optimizeForLibrary, type EntryDraft, type OptimizedImage,
} from "./image-library-shared";

type Section = "libreria" | "proposte" | "importazione";
const EMPTY: EntryDraft = { name: "", category: "", keywords: "" };

/** Anteprima «Libreria immagini»: stato solo in memoria, nessuna tabella, nessun file salvato. */
export function PlatformImageLibraryMockup() {
  const [section, setSection] = useState<Section>("libreria");
  const [library, setLibrary] = useState<DemoLibraryImage[]>(DEMO_LIBRARY);
  const [proposals, setProposals] = useState<DemoProposal[]>(DEMO_PROPOSALS);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EntryDraft>(EMPTY);
  const [adding, setAdding] = useState(false);
  const [upload, setUpload] = useState<OptimizedImage | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [imported, setImported] = useState(false);

  const detail = library.find((item) => item.id === detailId) ?? null;
  const usage = (item: DemoLibraryImage) => linkedProducts(DEMO_LINKS, item.id).length;
  const waiting = proposals.filter((p) => p.status === "in_attesa").length;
  const preview = importPreview(DEMO_IMPORT_FILES);
  const groups = duplicateGroups(DEMO_IMPORT_FILES);
  const uploadDuplicate = upload ? findLibraryDuplicate(upload.checksum, library) : null;

  const tiles = [
    { key: "libreria" as const, label: "Immagini in libreria", value: library.length, icon: Images, card: "border-stage-ready/40 bg-stage-ready/15", iconTone: "bg-stage-ready text-background" },
    { key: "proposte" as const, label: "Proposte da valutare", value: waiting, icon: Inbox, card: "border-accent/50 bg-accent/20", iconTone: "bg-accent text-accent-foreground" },
    { key: "importazione" as const, label: imported ? "Importazione simulata" : "File da importare", value: preview.unique, icon: Copy, card: "border-stage-working/40 bg-stage-working/15", iconTone: "bg-stage-working text-background" },
  ];

  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    try { return await work(); } catch (error) { toast.error(error instanceof Error ? error.message : "Operazione non riuscita."); return null; }
  }

  function openDetail(item: DemoLibraryImage) {
    setDraft({ name: item.name, category: item.category, keywords: item.keywords.join(", ") });
    setDetailId(item.id);
  }

  function saveDetail() {
    if (!detail) return;
    const problem = checkEntry(draft.name, draft.category, DEMO_CATEGORIES);
    if (problem) { toast.error(problem); return; }
    setLibrary((list) => list.map((item) => (item.id === detail.id ? { ...item, name: draft.name.trim(), category: draft.category, keywords: parseKeywords(draft.keywords) } : item)));
    toast.success("Dati aggiornati (anteprima: nulla è stato salvato).");
    setDetailId(null);
  }

  async function replaceImage(file: File) {
    if (!detail) return;
    const optimized = await run(() => optimizeForLibrary(file));
    if (!optimized) return;
    const same = findLibraryDuplicate(optimized.checksum, library);
    if (same && same.id !== detail.id) { toast.error(`File identico a «${same.name}», già in libreria.`); return; }
    setLibrary((list) => list.map((item) => (item.id === detail.id ? { ...item, url: optimized.url, checksum: optimized.checksum, byteSize: optimized.byteSize } : item)));
    const count = usage(detail);
    toast.success(count > 0 ? `Immagine sostituita: ${count} prodotti collegati la vedono aggiornata.` : "Immagine sostituita.");
  }

  function addImage() {
    if (!upload || uploadDuplicate) return;
    const problem = checkEntry(draft.name, draft.category, DEMO_CATEGORIES);
    if (problem) { toast.error(problem); return; }
    setLibrary((list) => [{ id: `nuova-${list.length + 1}`, name: draft.name.trim(), category: draft.category, keywords: parseKeywords(draft.keywords), tone: 3, url: upload.url, checksum: upload.checksum, byteSize: upload.byteSize }, ...list]);
    toast.success("Immagine aggiunta alla libreria (anteprima).");
    setAdding(false);
  }

  function approve(p: DemoProposal) {
    setLibrary((list) => [{ id: p.id, name: p.name, category: p.category, keywords: p.keywords, tone: p.tone, url: p.url, checksum: p.checksum, byteSize: p.byteSize }, ...list]);
    setProposals((list) => list.map((x) => (x.id === p.id ? { ...x, status: "approvata" } : x)));
    toast.success(`«${p.name}» approvata e aggiunta alla libreria (anteprima).`);
  }

  function reject() {
    if (!rejecting || !reason.trim()) return;
    setProposals((list) => list.map((x) => (x.id === rejecting ? { ...x, status: "rifiutata", reason: reason.trim() } : x)));
    setRejecting(null);
  }

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-xl font-semibold">Libreria immagini</h1>
          <Badge variant="outline">Anteprima · dati finti</Badge>
        </div>
        <Hint label="Cosa sto guardando">
          <p>Una libreria di immagini condivisa da tutte le aziende: ognuna collega un'immagine ai propri prodotti senza caricare un file. Qui la gestisce solo l'amministratore della piattaforma.</p>
          <p>Anteprima con dati finti: le immagini sono esempi creati per questa anteprima, nessuna azienda o prodotto è vero e nulla viene salvato.</p>
          <p>Ogni immagine ha un solo file: quadrato, {LIBRARY_SIDE} × {LIBRARY_SIDE} punti, formato leggero. Solo immagini caricate da noi o dagli utenti.</p>
        </Hint>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {tiles.map((t) => (
            <li key={t.key} className="min-w-0">
              <button type="button" onClick={() => setSection(t.key)} aria-pressed={section === t.key}
                className={cn("grid min-h-16 w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transform-none motion-reduce:transition-none", FOCUS, t.card, section === t.key && "ring-2 ring-primary/60")}>
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", t.iconTone)}><t.icon className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block font-display text-2xl font-semibold leading-none tabular-nums">{t.value}</span>
                  <span className="block break-words text-xs font-medium text-muted-foreground">{t.label}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </header>

      {section === "libreria" && (
        <section key="libreria" aria-label="Libreria" className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Tocca un'immagine per modificarla o sostituirla.</p>
            <Button className="min-h-11" onClick={() => { setDraft(EMPTY); setUpload(null); setAdding(true); }}><Plus className="h-4 w-4" aria-hidden />Aggiungi immagine</Button>
          </div>
          <LibraryBrowser items={library} onPick={openDetail} usage={usage} />
        </section>
      )}

      {section === "proposte" && (
        <section key="proposte" aria-label="Proposte" className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          <Hint label="Come funziona">
            <p>Un'azienda che carica una foto la può proporre alla libreria. Entra solo dopo la tua approvazione; se rifiuti, il motivo è obbligatorio.</p>
            <p>«File identico» compare solo quando il file è lo stesso di un'immagine già presente: i nomi non vengono mai confrontati.</p>
          </Hint>
          <ul className="space-y-2">
            {proposals.map((p) => {
              const same = p.status === "in_attesa" ? findLibraryDuplicate(p.checksum, library) : null;
              return (
                <li key={p.id} className="@container grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-card p-3">
                  <LibraryTile name={p.name} tone={p.tone} url={p.url} />
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words font-semibold">{p.name}</h2>
                      <Badge variant="outline">{p.category}</Badge>
                      {p.status === "approvata" && <Badge variant="secondary">Approvata</Badge>}
                      {p.status === "rifiutata" && <Badge variant="destructive">Rifiutata</Badge>}
                    </div>
                    <p className="break-words text-sm text-muted-foreground">{p.company} · {formatBytes(p.byteSize)}{p.keywords.length ? ` · ${p.keywords.join(", ")}` : ""}</p>
                    {same && <p role="status" className="text-sm font-medium text-destructive">File identico a «{same.name}», già in libreria: si può solo rifiutare.</p>}
                    {p.reason && <p className="break-words text-sm">Motivo: {p.reason}</p>}
                    {p.status === "in_attesa" && (
                      <div className="flex flex-wrap gap-2">
                        <Button className="min-h-11" disabled={same !== null} onClick={() => approve(p)}>Approva</Button>
                        <Button variant="outline" className="min-h-11" onClick={() => { setReason(""); setRejecting(p.id); }}>Rifiuta</Button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {section === "importazione" && (
        <section key="importazione" aria-label="Importazione" className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          <h2 className="text-lg font-semibold">Immagini già presenti in Trevi Fruit</h2>
          <Hint label="Come funziona">
            <p>Numeri di esempio: quelli veri si leggono, senza modificare nulla, solo quando autorizzi la fase reale.</p>
            <p>L'importazione copia nella libreria ogni file diverso una volta sola. Le foto e i prodotti esistenti non vengono cancellati né modificati.</p>
          </Hint>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["File trovati", String(preview.files)], ["Immagini diverse", String(preview.unique)],
              ["Doppioni", String(preview.duplicates)], ["Spazio risparmiato", formatBytes(preview.savedBytes)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card p-3">
                <dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd>
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">Oggi {formatBytes(preview.totalBytes)}, senza doppioni {formatBytes(preview.uniqueBytes)}.</p>
          <Accordion type="single" collapsible className="space-y-2">
            {groups.map((group) => {
              const first = group[0];
              if (!first) return null;
              return (
                <AccordionItem key={first.checksum} value={first.checksum} className="rounded-xl border border-border bg-card px-4">
                  <AccordionTrigger className={cn("min-h-14 gap-3 rounded-md py-3 hover:no-underline", FOCUS)}>
                    <span className="grid min-w-0 flex-1 grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3">
                      <span className="@container"><LibraryTile name={first.product} tone={first.tone} url={first.url} className="rounded-lg" /></span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold">Stesso file su {group.length} prodotti</span>
                        <span className="block text-xs font-normal text-muted-foreground">Si risparmiano {formatBytes(first.byteSize * (group.length - 1))}</span>
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <ul className="divide-y divide-border">{group.map((f) => <li key={f.id} className="break-words py-2">{f.product}</li>)}</ul>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
          <div className="flex flex-wrap items-center gap-3">
            <Button className="min-h-11" disabled={imported} onClick={() => { setImported(true); toast.success(`Importazione simulata: ${preview.unique} immagini, nulla è stato copiato.`); }}>Simula importazione</Button>
            {imported && <Badge variant="secondary">Simulata: {preview.unique} immagini entrerebbero in libreria</Badge>}
          </div>
        </section>
      )}

      <Dialog open={detail !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detail?.name ?? ""}</DialogTitle>
            <DialogDescription>Un solo file, {LIBRARY_SIDE} × {LIBRARY_SIDE} punti{detail ? ` · ${formatBytes(detail.byteSize)}` : ""}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-4">
              <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
                <span className="@container"><LibraryTile name={detail.name} tone={detail.tone} url={detail.url} /></span>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Usata da {usage(detail)} prodotti</p>
                  <FilePickButton label="Sostituisci immagine" onFile={replaceImage} />
                </div>
              </div>
              {usage(detail) > 0 && (
                <Hint label="Prodotti collegati">
                  <p>Sostituendo l'immagine, questi prodotti la vedono subito aggiornata.</p>
                  <ul className="space-y-2">
                    {linkedProducts(DEMO_LINKS, detail.id).map((link) => (
                      <li key={link.productId} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2">
                        <span className="@container"><LibraryTile name={detail.name} tone={detail.tone} url={detail.url} className="rounded-lg" /></span>
                        <span className="min-w-0 break-words text-foreground">{link.product}<span className="block text-xs text-muted-foreground">{link.company}</span></span>
                      </li>
                    ))}
                  </ul>
                </Hint>
              )}
              <EntryFields value={draft} onChange={setDraft} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setDetailId(null)}>Chiudi</Button>
            <Button className="min-h-11" onClick={saveDetail}>Salva dati</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Aggiungi immagine</DialogTitle>
            <DialogDescription>L'immagine viene resa quadrata e leggera prima di entrare in libreria.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
              <span className="@container"><LibraryTile name={draft.name || "?"} tone={3} url={upload?.url ?? null} /></span>
              <div className="space-y-2">
                <FilePickButton label={upload ? "Cambia file" : "Scegli file"} onFile={async (file) => { const optimized = await run(() => optimizeForLibrary(file)); if (optimized) setUpload(optimized); }} />
                {upload && <p className="text-sm text-muted-foreground">Da {formatBytes(upload.sourceBytes)} a {formatBytes(upload.byteSize)}</p>}
              </div>
            </div>
            {uploadDuplicate && <p role="status" className="text-sm font-medium text-destructive">File identico a «{uploadDuplicate.name}», già in libreria.</p>}
            <EntryFields value={draft} onChange={setDraft} />
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setAdding(false)}>Annulla</Button>
            <Button className="min-h-11" disabled={!upload || uploadDuplicate !== null} onClick={addImage}>Aggiungi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejecting !== null} onOpenChange={(open) => { if (!open) setRejecting(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rifiuta la proposta</DialogTitle>
            <DialogDescription>L'azienda vedrà il motivo. La sua foto resta sul suo prodotto.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reject-reason">Motivo (obbligatorio)</Label>
            <Textarea id="reject-reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setRejecting(null)}>Annulla</Button>
            <Button className="min-h-11" disabled={!reason.trim()} onClick={reject}>Conferma rifiuto</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
