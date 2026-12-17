import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, CheckCheck, Images, Loader2, Sparkles, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Hint, LibraryTile, optimizeForLibrary } from "./image-library-shared";
import { BULK_DEMO_GALLERY_NAMES, BULK_DEMO_TAXONOMY, bulkStatus, draftFromFile, sameFileBefore, similarGalleryName, type BulkItem, type BulkStatus } from "./bulk-image-review";

/** Anteprima isolata: le foto restano nel browser, nulla viene caricato, riconosciuto dal server o salvato. */
type Row = BulkItem & { url: string | null };
const NONE = "__nessuna";
const SAMPLES: readonly (readonly [string, string])[] = [
  ["0102_-_SEDANO_IT.webp", "esempio-sedano"], ["0105_-_FINOCCHI_IT.webp", "esempio-finocchi"], ["0098_-_SCAROLA_IT.webp", "esempio-scarola"],
  ["0114.webp", "esempio-senza-nome"], ["LITCHI.jpg", "esempio-litchi"], ["sedano_copia.webp", "esempio-sedano"],
];
const STATUS: Record<BulkStatus, { label: string; className: string }> = {
  pronta: { label: "Pronta", className: "border-stage-ready/50 bg-stage-ready/15" },
  simile: { label: "Forse già in galleria", className: "border-accent/60 bg-accent/25" },
  incompleta: { label: "Da completare", className: "border-border bg-muted" },
  doppione: { label: "Stessa foto", className: "border-destructive/50 bg-destructive/10" },
};
const FILTERS: readonly { key: BulkStatus; label: string }[] = [
  { key: "pronta", label: "Pronte" }, { key: "incompleta", label: "Da completare" }, { key: "simile", label: "Forse già in galleria" }, { key: "doppione", label: "Stessa foto" },
];

function Pick({ id, label, value, options, placeholder, optional = false, onChange }: { id: string; label: string; value: string; options: readonly string[]; placeholder: string; optional?: boolean; onChange: (value: string) => void }) {
  const locked = !optional && !options.length;
  return <div className="space-y-1"><Label htmlFor={id}>{label}</Label>
    <Select value={value || (optional && options.length ? NONE : "")} disabled={locked || (optional && !options.length)} onValueChange={next => onChange(next === NONE ? "" : next)}>
      <SelectTrigger id={id} className="min-w-0"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{optional ? <SelectItem value={NONE}>Nessuna</SelectItem> : null}{options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
    </Select></div>;
}

export function BulkImageUploadPreview() {
  const [queue, setQueue] = useState<Row[]>([]);
  const [confirmed, setConfirmed] = useState<Row[]>([]);
  const [filter, setFilter] = useState<BulkStatus | "tutte">("tutte");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const urls = useRef<string[]>([]);
  useEffect(() => () => { for (const url of urls.current) URL.revokeObjectURL(url); }, []);

  // Le foto già confermate contano come precedenti: una copia identica resta «Stessa foto» anche dopo la conferma dell'originale.
  const known = [...confirmed, ...queue];
  const statusOf = (row: Row) => bulkStatus(row, known, BULK_DEMO_GALLERY_NAMES, BULK_DEMO_TAXONOMY);
  const count = (status: BulkStatus) => queue.filter(row => statusOf(row) === status).length;
  const visible = queue.filter(row => filter === "tutte" || statusOf(row) === filter);
  const ready = queue.filter(row => statusOf(row) === "pronta");
  const nextId = () => `foto-${++counter.current}`;
  const update = (id: string, patch: Partial<BulkItem>) => setQueue(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row));
  const confirm = (rows: Row[]) => { const ids = new Set(rows.map(row => row.id)); setQueue(old => old.filter(row => !ids.has(row.id))); setConfirmed(old => [...old, ...rows]); };

  async function addFiles(files: File[]) {
    setProgress({ done: 0, total: files.length });
    const added: Row[] = []; let rejected = 0;
    for (const [index, file] of files.entries()) {
      try { const image = await optimizeForLibrary(file); urls.current.push(image.url); added.push({ ...draftFromFile(nextId(), file.name, image.checksum), url: image.url }); }
      catch { rejected += 1; }
      setProgress({ done: index + 1, total: files.length });
    }
    setQueue(rows => [...rows, ...added]); setProgress(null);
    if (rejected) toast.info(`${rejected} file non utilizzabili: servono immagini JPG, PNG o WEBP di almeno 256 punti.`);
  }

  return <section className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2"><h1 className="font-display text-xl font-semibold">Carica più immagini</h1><Badge variant="outline">Anteprima · nessuna foto salvata in galleria</Badge></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" asChild><Link to="/piattaforma/libreria-immagini"><ArrowLeft />Galleria</Link></Button>
        <Button variant="outline" disabled={progress !== null} onClick={() => setQueue(rows => [...rows, ...SAMPLES.map(([name, checksum]) => ({ ...draftFromFile(nextId(), name, checksum), url: null }))])}><Sparkles />Aggiungi esempi</Button>
        <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="File immagini da caricare" onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) void addFiles(files); }} />
        <Button disabled={progress !== null} onClick={() => fileRef.current?.click()}>{progress ? <Loader2 className="animate-spin" /> : <Images />}Carica più immagini</Button>
      </div>
    </header>
    <Hint label="Come funziona">
      <p>Scegli molte foto insieme: entrano tutte in «Da sistemare» con una proposta di nome, settore, categoria, sottocategoria e tag. Le sistemi quando vuoi, anche poche alla volta.</p>
      <p>Una foto arriva agli utenti solo dopo la tua conferma. Le foto già in galleria non vengono mai sostituite: se una sembra esserci già, vedi un avviso e decidi tu.</p>
      <p>In questa anteprima la proposta nasce dal nome del file; nella versione reale l’app riconoscerà anche la foto, come in «Aggiungi immagine».</p>
    </Hint>
    {progress ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Preparo le foto: {progress.done} di {progress.total}…</p> : null}

    <section className="space-y-3" aria-labelledby="bulk-queue-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bulk-queue-title" className="text-lg font-semibold">Da sistemare <span className="tabular-nums text-muted-foreground">({queue.length})</span></h2>
        <Button disabled={!ready.length} onClick={() => confirm(ready)}><CheckCheck />{ready.length === 1 ? "Conferma la foto pronta" : `Conferma le ${ready.length} pronte`}</Button>
      </div>
      {queue.length ? <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra per stato">
        {FILTERS.map(item => <Button key={item.key} variant="outline" size="sm" aria-pressed={filter === item.key} className={filter === item.key ? STATUS[item.key].className : ""} onClick={() => setFilter(filter === item.key ? "tutte" : item.key)}>{item.label}<span className="tabular-nums text-muted-foreground">{count(item.key)}</span></Button>)}
      </div> : null}
      {!queue.length ? <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Nessuna foto da sistemare. Premi «Carica più immagini» oppure «Aggiungi esempi» per vedere come funziona.</p>
        : !visible.length ? <p className="py-6 text-center text-sm text-muted-foreground">Nessuna foto in questo stato.</p>
        : <Accordion type="single" collapsible className="rounded-lg border border-border">
          {visible.map(row => {
            const status = statusOf(row); const same = sameFileBefore(row, known); const similar = similarGalleryName(row.name, BULK_DEMO_GALLERY_NAMES);
            const categories = BULK_DEMO_TAXONOMY[row.sector] ?? {}; const subcategories = categories[row.category] ?? [];
            const path = [row.sector, row.category, row.subcategory].filter(Boolean).join(" › ");
            return <AccordionItem key={row.id} value={row.id} className="px-3 last:border-b-0 animate-in fade-in duration-300 motion-reduce:animate-none">
              <AccordionTrigger className="gap-3 py-2 hover:no-underline">
                <span className="grid min-w-0 flex-1 grid-cols-[3rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[3rem_minmax(0,1fr)_auto]">
                  <LibraryTile name={row.name} tone={Number(row.id.replace(/\D/g, ""))} url={row.url} className="rounded-md" />
                  <span className="min-w-0"><span className="block truncate font-semibold">{row.name || "Senza nome"}</span><span className="block truncate text-xs font-normal text-muted-foreground">{path || "Categoria da scegliere"} · {row.fileName}</span></span>
                  <Badge variant="outline" className={`col-start-2 w-fit sm:col-start-3 ${STATUS[status].className}`}>{STATUS[status].label}</Badge>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-3 px-0.5 pt-1">
                {same ? <p role="note" className="text-sm text-destructive">È la stessa foto di «{same.name || same.fileName}», già caricata in questa prova: scartane una.</p>
                  : similar ? <p role="note" className="text-sm text-muted-foreground">In galleria c’è già «{similar}». Se è un’altra foto puoi confermarla lo stesso: quella esistente resta com’è.</p> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label htmlFor={`${row.id}-name`}>Nome</Label><Input id={`${row.id}-name`} maxLength={60} value={row.name} onChange={e => update(row.id, { name: e.target.value })} /></div>
                  <div className="space-y-1"><Label htmlFor={`${row.id}-tags`}>Tag</Label><Input id={`${row.id}-tags`} placeholder="separati da virgola" value={row.tags} onChange={e => update(row.id, { tags: e.target.value })} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Pick id={`${row.id}-sector`} label="Settore" placeholder="Scegli" value={row.sector} options={Object.keys(BULK_DEMO_TAXONOMY)} onChange={sector => update(row.id, { sector, category: "", subcategory: "" })} />
                  <Pick id={`${row.id}-category`} label="Categoria" placeholder={row.sector ? "Scegli" : "Scegli prima il settore"} value={row.category} options={Object.keys(categories)} onChange={category => update(row.id, { category, subcategory: "" })} />
                  <Pick id={`${row.id}-subcategory`} label="Sottocategoria" optional={!subcategories.length} placeholder={row.category ? (subcategories.length ? "Scegli" : "Nessuna") : "Scegli prima la categoria"} value={row.subcategory} options={subcategories} onChange={subcategory => update(row.id, { subcategory })} />
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline" onClick={() => setQueue(rows => rows.filter(other => other.id !== row.id))}><Trash2 />Scarta</Button>
                  <Button disabled={status === "incompleta" || status === "doppione"} onClick={() => confirm([row])}><Check />{status === "simile" ? "Conferma lo stesso" : "Conferma"}</Button>
                </div>
              </AccordionContent>
            </AccordionItem>;
          })}
        </Accordion>}
    </section>

    <section className="space-y-3 border-t border-border pt-5" aria-labelledby="bulk-confirmed-title">
      <h2 id="bulk-confirmed-title" className="text-lg font-semibold">Confermate in questa prova <span className="tabular-nums text-muted-foreground">({confirmed.length})</span></h2>
      {confirmed.length ? <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
        {confirmed.map(row => <li key={row.id} className="min-w-0 space-y-1 animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none">
          <LibraryTile name={row.name} tone={Number(row.id.replace(/\D/g, ""))} url={row.url} />
          <p className="truncate text-xs font-semibold">{row.name}</p>
          <Button variant="ghost" size="sm" className="h-auto px-1 py-1 text-xs" onClick={() => { setConfirmed(old => old.filter(other => other.id !== row.id)); setQueue(old => [...old, row]); }}><Undo2 />Rimetti da sistemare</Button>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">Qui compaiono le foto che confermi. Nella versione reale entrerebbero nella galleria degli utenti; ora spariscono chiudendo la pagina.</p>}
    </section>
  </section>;
}
