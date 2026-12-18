import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, CheckCheck, Images, Loader2, RotateCw, Save, Sparkles, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Hint, LibraryTile, optimizeForLibrary } from "./image-library-shared";
import { parseKeywords } from "@/lib/image-library";
import { BULK_DEMO_GALLERY_NAMES, BULK_DEMO_TAXONOMY, BULK_MAX_DRAFTS, BULK_MAX_FILES, BULK_STALE_DAYS, bulkSaveSummary, bulkStatus, bulkStatusWithGallery, draftFromFile, fitToTaxonomy, isStaleDraft, sameFileBefore, similarGalleryName, takeDraftBatch, type BulkItem, type BulkStatus, type BulkTaxonomy, type GalleryMatch } from "./bulk-image-review";

/**
 * Senza `live` è l'anteprima isolata: le foto restano nel browser, nulla viene caricato o salvato.
 * Con `live` ogni foto pronta diventa una bozza sul server (solo del super amministratore che l'ha caricata), le modifiche la aggiornano
 * e «Salva» aggiunge alla galleria solo le confermate: mai modifiche o cancellazioni di immagini esistenti.
 */
export type BulkDraftFields = { name: string; tags: string; sector: string; category: string; subcategory: string };
export type BulkDraft = BulkItem & { url: string | null; updatedAt: string; status: "da_sistemare" | "confermata" };
export type BulkLive = {
  taxonomy: BulkTaxonomy;
  findMatches: (items: { id: string; checksum: string; name: string }[]) => Promise<{ id: string; same: string | null; similar: string | null; archived?: boolean }[]>;
  loadDrafts: () => Promise<BulkDraft[]>;
  createDraft: (draft: BulkDraftFields & { fileName: string; imageBase64: string }) => Promise<string>;
  updateDraft: (draft: BulkDraftFields & { id: string; status: "da_sistemare" | "confermata" }) => Promise<void>;
  discardDraft: (id: string) => Promise<void>;
  /** Porta la bozza in galleria e, solo dopo il successo, la toglie dalle bozze. */
  saveDraft: (id: string) => Promise<void>;
  /** Aggiunge una voce all'elenco gestito sotto il livello indicato e restituisce il nome salvato. */
  addCategory: (name: string, parent: { sector?: string; category?: string }) => Promise<string>;
};
/** `pending`: foto non ancora salvata come bozza (invio non riuscito), tenuta solo in questa pagina. */
type Row = BulkItem & { url: string | null; updatedAt?: string | null; pending?: string; pendingReason?: string };
const NONE = "__nessuna";
const ADD = "__aggiungi";
const fieldsOf = (row: Row): BulkDraftFields => ({ name: row.name, tags: row.tags, sector: row.sector, category: row.category, subcategory: row.subcategory });
async function base64Of(url: string) { const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer()); let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); }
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

/** Con `onAdd` il menu ha la voce «Aggiungi…», come in «Aggiungi immagine»: la voce nuova entra nell'elenco gestito e resta scelta. */
function Pick({ id, label, value, options, placeholder, optional = false, ready = true, onChange, onAdd }: { id: string; label: string; value: string; options: readonly string[]; placeholder: string; optional?: boolean; ready?: boolean; onChange: (value: string) => void; onAdd?: ((name: string) => Promise<void>) | undefined }) {
  const [adding, setAdding] = useState(false); const [name, setName] = useState(""); const [busy, setBusy] = useState(false);
  const locked = onAdd ? !ready : (!optional && !options.length) || (optional && !options.length);
  async function add() {
    if (!onAdd || !name.trim() || busy) return;
    setBusy(true);
    try { await onAdd(name.trim()); setAdding(false); setName(""); toast.success(`${label} aggiunta all’elenco`); }
    catch (error) { toast.error(error instanceof Error && error.message ? error.message : "Impossibile aggiungere la voce"); }
    finally { setBusy(false); }
  }
  return <div className="space-y-1"><Label htmlFor={id}>{label}</Label>
    <Select value={value || (optional && options.length ? NONE : "")} disabled={locked || busy} onValueChange={next => { if (next === ADD) { setAdding(true); return; } setAdding(false); onChange(next === NONE ? "" : next); }}>
      <SelectTrigger id={id} className="min-w-0"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{optional ? <SelectItem value={NONE}>Nessuna</SelectItem> : null}{options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}{onAdd ? <SelectItem value={ADD} className="font-semibold text-primary">Aggiungi…</SelectItem> : null}</SelectContent>
    </Select>
    {adding && onAdd && !locked ? <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
      <Input autoFocus aria-label={`Nuova voce: ${label}`} placeholder={`Nuova voce: ${label.toLowerCase()}`} maxLength={60} value={name} disabled={busy} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} />
      <Button type="button" disabled={!name.trim() || busy} onClick={() => void add()}>{busy ? <Loader2 className="animate-spin" /> : <Check />}Aggiungi</Button>
    </div> : null}</div>;
}

export function BulkImageUploadPreview({ live }: { live?: BulkLive } = {}) {
  const [queue, setQueue] = useState<Row[]>([]);
  const [confirmed, setConfirmed] = useState<Row[]>([]);
  const [filter, setFilter] = useState<BulkStatus | "tutte">("tutte");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [matches, setMatches] = useState<Record<string, GalleryMatch>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [discarding, setDiscarding] = useState<string | null>(null);
  const [load, setLoad] = useState<"loading" | "error" | "ready">(live ? "loading" : "ready");
  const [unsynced, setUnsynced] = useState<Record<string, true>>({});
  const [now] = useState(() => new Date());
  const checked = useRef(new Map<string, string>());
  const fileRef = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const urls = useRef<string[]>([]);
  const started = useRef(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inflight = useRef(new Map<string, Promise<boolean>>());
  const latest = useRef<Row[]>([]);
  useEffect(() => { const pending = timers.current; return () => { for (const url of urls.current) URL.revokeObjectURL(url); for (const timer of pending.values()) clearTimeout(timer); }; }, []);

  // Le foto già confermate contano come precedenti: una copia identica resta «Stessa foto» anche dopo la conferma dell'originale.
  const known = [...saved, ...confirmed, ...queue];
  latest.current = [...confirmed, ...queue];
  const taxonomy = live?.taxonomy ?? BULK_DEMO_TAXONOMY;
  const statusOf = (row: Row) => live ? bulkStatusWithGallery(row, known, matches[row.id] ?? null, taxonomy) : bulkStatus(row, known, BULK_DEMO_GALLERY_NAMES, taxonomy);
  const similarOf = (row: Row) => { const found = matches[row.id]?.similar; return live ? (found ? similarGalleryName(row.name, [found]) : null) : similarGalleryName(row.name, BULK_DEMO_GALLERY_NAMES); };
  const count = (status: BulkStatus) => queue.filter(row => statusOf(row) === status).length;
  const visible = queue.filter(row => filter === "tutte" || statusOf(row) === filter);
  const ready = queue.filter(row => !row.pending && statusOf(row) === "pronta");
  const total = queue.length + confirmed.length;
  const full = live !== undefined && total >= BULK_MAX_DRAFTS;
  const stale = live ? [...queue, ...confirmed].filter(row => isStaleDraft(row.updatedAt ?? null, now)) : [];
  const nextId = () => `foto-${++counter.current}`;
  const patchRow = (id: string, patch: Partial<Row>) => { const apply = (rows: Row[]) => rows.map(row => row.id === id ? { ...row, ...patch } : row); setQueue(apply); setConfirmed(apply); };

  /** Aggiorna la bozza sul server. Se non riesce la foto resta sullo schermo, segnata come non allineata, e si può riprovare. */
  function push(row: Row, status: "da_sistemare" | "confermata"): Promise<boolean> {
    if (!live || row.pending) return Promise.resolve(false);
    const timer = timers.current.get(row.id); if (timer) { clearTimeout(timer); timers.current.delete(row.id); }
    const before = inflight.current.get(row.id) ?? Promise.resolve(true);
    const run = before.then(() => live.updateDraft({ id: row.id, ...fieldsOf(row), status })).then(() => {
      setUnsynced(old => { if (!(row.id in old)) return old; const next = { ...old }; delete next[row.id]; return next; });
      patchRow(row.id, { updatedAt: new Date().toISOString() });
      return true;
    }, () => { setUnsynced(old => ({ ...old, [row.id]: true })); return false; });
    inflight.current.set(row.id, run);
    return run;
  }
  const update = (id: string, patch: Partial<BulkItem>) => {
    setQueue(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row)); setErrors(old => { if (!(id in old)) return old; const next = { ...old }; delete next[id]; return next; });
    if (!live) return;
    // La bozza segue le correzioni dopo una breve pausa, senza una chiamata per ogni lettera.
    const old = timers.current.get(id); if (old) clearTimeout(old);
    timers.current.set(id, setTimeout(() => { timers.current.delete(id); const row = latest.current.find(other => other.id === id); if (row) void push(row, "da_sistemare"); }, 800));
  };
  const confirm = (rows: Row[]) => { const ids = new Set(rows.map(row => row.id)); setQueue(old => old.filter(row => !ids.has(row.id))); setConfirmed(old => [...old, ...rows]); for (const row of rows) void push(row, "confermata"); };
  const unconfirm = (row: Row) => { setConfirmed(old => old.filter(other => other.id !== row.id)); setQueue(old => [...old, row]); void push(row, "da_sistemare"); };

  /** «Scarta» toglie solo la bozza e il suo file: mai un'immagine della galleria. */
  async function discard(row: Row) {
    if (live && !row.pending) {
      const timer = timers.current.get(row.id); if (timer) { clearTimeout(timer); timers.current.delete(row.id); }
      setDiscarding(row.id);
      try { await inflight.current.get(row.id); await live.discardDraft(row.id); }
      catch { toast.error("Bozza non scartata: riprova."); setDiscarding(null); return; }
      setDiscarding(null);
    }
    setQueue(rows => rows.filter(other => other.id !== row.id));
  }

  /** Confronto di sola lettura con la galleria: stesso contenuto o nome simile. Se non riesce, il salvataggio rifiuta comunque l'immagine identica. */
  async function check(rows: Row[]) {
    if (!live || !rows.length) return;
    for (const row of rows) checked.current.set(row.id, row.name);
    try {
      for (let start = 0; start < rows.length; start += BULK_MAX_FILES) {
        const found = await live.findMatches(rows.slice(start, start + BULK_MAX_FILES).map(row => ({ id: row.id, checksum: row.checksum, name: row.name })));
        setMatches(old => ({ ...old, ...Object.fromEntries(found.map(match => [match.id, { same: match.same, similar: match.similar, archived: match.archived === true }])) }));
      }
    } catch { toast.error("Confronto con la galleria non riuscito: riprova tra poco."); }
  }
  // Un nome corretto a mano viene riconfrontato con la galleria dopo una breve pausa.
  useEffect(() => {
    if (!live) return;
    const staleNames = queue.filter(row => checked.current.get(row.id) !== row.name);
    if (!staleNames.length) return;
    const timer = setTimeout(() => { void check(staleNames); }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue, live]);

  /** Rientrando nella pagina, da qualsiasi dispositivo, le bozze tornano com'erano. */
  async function loadDrafts() {
    if (!live) return;
    setLoad("loading");
    try {
      const drafts = await live.loadDrafts();
      const rows = drafts.map(({ status: _status, ...row }) => row);
      setQueue(rows.filter((_, index) => drafts[index]?.status !== "confermata")); setConfirmed(rows.filter((_, index) => drafts[index]?.status === "confermata"));
      setLoad("ready");
      void check(rows);
    } catch { setLoad("error"); }
  }
  useEffect(() => {
    if (!live || started.current) return;
    started.current = true; void loadDrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  /** Scrive solo le foto confermate, una alla volta: un errore riporta quella foto in «Da sistemare» (la bozza resta) e le altre proseguono. */
  async function saveConfirmed() {
    if (!live || saving || !confirmed.length) return;
    setSaving(true);
    let ok = 0; const failed: Row[] = [];
    for (const row of confirmed) {
      try {
        const aligned = await (inflight.current.get(row.id) ?? Promise.resolve(true));
        if (!aligned && !(await push(row, "confermata"))) throw new Error("Bozza non aggiornata: riprova");
        await live.saveDraft(row.id);
        ok += 1; setConfirmed(old => old.filter(other => other.id !== row.id)); setSaved(old => [...old, row]);
      } catch (error) {
        const message = error instanceof TypeError ? "Connessione interrotta: riprova" : error instanceof Error && error.message ? error.message : "Salvataggio non riuscito";
        failed.push(row); setConfirmed(old => old.filter(other => other.id !== row.id)); setQueue(old => [...old, row]); setErrors(old => ({ ...old, [row.id]: message }));
        void push(row, "da_sistemare");
      }
    }
    setSaving(false);
    if (failed.length) { toast.warning(bulkSaveSummary(ok, failed.length)); void check(failed); } else toast.success(bulkSaveSummary(ok, 0));
  }

  /** Salva la foto come bozza; se l'invio non riesce resta in pagina con «Riprova». */
  async function storeDraft(row: Row, imageBase64: string): Promise<Row> {
    if (!live) return row;
    try { const id = await live.createDraft({ fileName: row.fileName, ...fieldsOf(row), imageBase64 }); return { ...row, id, updatedAt: new Date().toISOString() }; }
    catch (error) { return { ...row, pending: imageBase64, pendingReason: error instanceof TypeError || !(error instanceof Error) || !error.message ? "Connessione interrotta" : error.message }; }
  }
  async function retryDraft(row: Row) {
    if (!row.pending) return;
    setDiscarding(row.id);
    const { pending, pendingReason: _reason, ...rest } = row;
    const stored = await storeDraft(rest, pending);
    setDiscarding(null);
    setQueue(rows => rows.map(other => other.id === row.id ? stored : other));
    if (stored.pending) toast.error("Bozza non salvata: riprova."); else void check([stored]);
  }

  async function addFiles(chosen: File[]) {
    const { accepted: files, overBatch, overTotal } = live ? takeDraftBatch(chosen, total) : { accepted: chosen, overBatch: 0, overTotal: 0 };
    if (overBatch) toast.info(`Massimo ${BULK_MAX_FILES} foto per volta: ${overBatch === 1 ? "1 foto non è entrata" : `${overBatch} foto non sono entrate`}. Caricale dopo.`);
    if (overTotal) toast.warning(`Massimo ${BULK_MAX_DRAFTS} bozze: ${overTotal === 1 ? "1 foto non è entrata" : `${overTotal} foto non sono entrate`}. Salva o scarta quelle presenti.`);
    if (!files.length) return;
    setProgress({ done: 0, total: files.length });
    const added: Row[] = []; let rejected = 0;
    for (const [index, file] of files.entries()) {
      try {
        const image = await optimizeForLibrary(file); urls.current.push(image.url);
        const draft = draftFromFile(nextId(), file.name, image.checksum);
        const row: Row = { ...(live ? fitToTaxonomy(draft, taxonomy) : draft), url: image.url };
        added.push(live ? await storeDraft(row, await base64Of(image.url)) : row);
      }
      catch { rejected += 1; }
      setProgress({ done: index + 1, total: files.length });
    }
    await check(added);
    setQueue(rows => [...rows, ...added]); setProgress(null);
    if (added.some(row => row.pending)) toast.error("Alcune bozze non sono state salvate: restano in pagina con «Riprova».");
    if (rejected) toast.info(`${rejected} file non utilizzabili: servono immagini JPG, PNG o WEBP di almeno 256 punti.`);
  }

  return <section className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2"><h1 className="font-display text-xl font-semibold">Carica più immagini</h1><Badge variant="outline">{live ? `Massimo ${BULK_MAX_FILES} foto per volta · bozze salvate · solo aggiunte` : "Anteprima · nessuna foto salvata in galleria"}</Badge></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" asChild><Link to="/piattaforma/libreria-immagini"><ArrowLeft />Galleria</Link></Button>
        {live ? null : <Button variant="outline" disabled={progress !== null} onClick={() => setQueue(rows => [...rows, ...SAMPLES.map(([name, checksum]) => ({ ...draftFromFile(nextId(), name, checksum), url: null }))])}><Sparkles />Aggiungi esempi</Button>}
        <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="File immagini da caricare" onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) void addFiles(files); }} />
        <Button disabled={progress !== null || saving || full || load !== "ready"} onClick={() => fileRef.current?.click()}>{progress ? <Loader2 className="animate-spin" /> : <Images />}Carica più immagini</Button>
      </div>
    </header>
    <Hint label="Come funziona">
      <p>Scegli molte foto insieme: entrano tutte in «Da sistemare» con una proposta di nome, settore, categoria, sottocategoria e tag. Le sistemi quando vuoi, anche poche alla volta.</p>
      <p>Una foto arriva agli utenti solo dopo la tua conferma. Le foto già in galleria non vengono mai sostituite: se una sembra esserci già, vedi un avviso e decidi tu.</p>
      {live ? <><p>La proposta nasce dal nome del file. Ogni foto resta salvata come bozza, solo tua: la ritrovi rientrando, anche da un altro dispositivo. «Scarta» elimina solo la bozza.</p><p>«Salva» aggiunge alla galleria solo le foto confermate: se una non si salva torna in «Da sistemare» con il motivo, le altre vengono salvate lo stesso.</p></>
        : <p>In questa anteprima la proposta nasce dal nome del file; nella versione reale l’app riconoscerà anche la foto, come in «Aggiungi immagine».</p>}
    </Hint>
    {load === "loading" ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carico le tue bozze…</p> : null}
    {load === "error" ? <div role="alert" className="space-y-2 text-sm text-destructive"><p>Impossibile leggere le bozze salvate.</p><Button variant="outline" onClick={() => void loadDrafts()}><RotateCw />Riprova</Button></div> : null}
    {full ? <p role="alert" className="rounded-lg border border-accent/60 bg-accent/25 px-3 py-2 text-sm">Hai {total} bozze, il massimo è {BULK_MAX_DRAFTS}: salva o scarta qualche foto prima di caricarne altre.</p> : null}
    {stale.length ? <p role="note" className="rounded-lg border border-border bg-muted px-3 py-2 text-sm">{stale.length === 1 ? "1 bozza è ferma" : `${stale.length} bozze sono ferme`} da più di {BULK_STALE_DAYS} giorni: salvale o scartale quando vuoi. Nessuna viene cancellata da sola.</p> : null}
    {progress ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Preparo le foto: {progress.done} di {progress.total}…</p> : null}

    <section className="space-y-3" aria-labelledby="bulk-queue-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bulk-queue-title" className="text-lg font-semibold">Da sistemare <span className="tabular-nums text-muted-foreground">({queue.length})</span></h2>
        <Button disabled={!ready.length || saving} onClick={() => confirm(ready)}><CheckCheck />{ready.length === 1 ? "Conferma la foto pronta" : `Conferma le ${ready.length} pronte`}</Button>
      </div>
      {queue.length ? <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra per stato">
        {FILTERS.map(item => <Button key={item.key} variant="outline" size="sm" aria-pressed={filter === item.key} className={filter === item.key ? STATUS[item.key].className : ""} onClick={() => setFilter(filter === item.key ? "tutte" : item.key)}>{item.label}<span className="tabular-nums text-muted-foreground">{count(item.key)}</span></Button>)}
      </div> : null}
      {!queue.length ? <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{live ? load === "ready" ? "Nessuna foto da sistemare. Premi «Carica più immagini» per scegliere fino a 20 foto." : "Le bozze compaiono qui." : "Nessuna foto da sistemare. Premi «Carica più immagini» oppure «Aggiungi esempi» per vedere come funziona."}</p>
        : !visible.length ? <p className="py-6 text-center text-sm text-muted-foreground">Nessuna foto in questo stato.</p>
        : <Accordion type="single" collapsible className="rounded-lg border border-border">
          {visible.map(row => {
            const status = statusOf(row); const same = sameFileBefore(row, known); const similar = similarOf(row); const inGallery = live ? matches[row.id]?.same ?? null : null; const archived = matches[row.id]?.archived === true; const failure = errors[row.id]; const old = isStaleDraft(row.updatedAt ?? null, now); const busyRow = saving || discarding === row.id;
            const categories = taxonomy[row.sector] ?? {}; const subcategories = categories[row.category] ?? [];
            const path = [row.sector, row.category, row.subcategory].filter(Boolean).join(" › ");
            return <AccordionItem key={row.id} value={row.id} className="px-3 last:border-b-0 animate-in fade-in duration-300 motion-reduce:animate-none">
              <AccordionTrigger className="gap-3 py-2 hover:no-underline">
                <span className="grid min-w-0 flex-1 grid-cols-[3rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[3rem_minmax(0,1fr)_auto]">
                  <LibraryTile name={row.name} tone={Number(row.id.replace(/\D/g, ""))} url={row.url} className="rounded-md" />
                  <span className="min-w-0"><span className="block truncate font-semibold">{row.name || "Senza nome"}</span><span className="block truncate text-xs font-normal text-muted-foreground">{path || "Categoria da scegliere"} · {row.fileName}</span>{old ? <span className="block text-xs font-normal text-muted-foreground">Ferma da più di {BULK_STALE_DAYS} giorni</span> : null}</span>
                  <Badge variant="outline" className={`col-start-2 w-fit sm:col-start-3 ${STATUS[status].className}`}>{STATUS[status].label}</Badge>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-3 px-0.5 pt-1">
                {failure ? <p role="alert" className="text-sm text-destructive">Non salvata: {failure}</p> : null}
                {row.pending ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><p>Bozza non salvata ({row.pendingReason ?? "invio non riuscito"}): per ora la foto è solo su questo schermo.</p><Button variant="outline" size="sm" disabled={busyRow} onClick={() => void retryDraft(row)}><RotateCw />Riprova</Button></div> : null}
                {unsynced[row.id] ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><p>Ultima modifica non salvata nella bozza.</p><Button variant="outline" size="sm" disabled={busyRow} onClick={() => void push(row, "da_sistemare")}><RotateCw />Riprova</Button></div> : null}
                {inGallery && archived ? <p role="note" className="text-sm text-destructive">È identica a «{inGallery}», archiviata: ripristinala dalla Galleria invece di caricarla di nuovo, oppure scartala.</p>
                  : inGallery ? <p role="note" className="text-sm text-destructive">È identica a «{inGallery}», già in galleria: non viene salvata una seconda volta. Scartala oppure scegli un altro file.</p>
                  : same ? <p role="note" className="text-sm text-destructive">È la stessa foto di «{same.name || same.fileName}», già caricata in {live ? "questo gruppo" : "questa prova"}: scartane una.</p>
                  : similar ? <p role="note" className="text-sm text-muted-foreground">In galleria c’è già «{similar}». Se è un’altra foto puoi confermarla lo stesso: quella esistente resta com’è.</p> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label htmlFor={`${row.id}-name`}>Nome</Label><Input id={`${row.id}-name`} maxLength={60} value={row.name} onChange={e => update(row.id, { name: e.target.value })} /></div>
                  <div className="space-y-1"><Label htmlFor={`${row.id}-tags`}>Tag</Label><Input id={`${row.id}-tags`} placeholder="separati da virgola" value={row.tags} onChange={e => update(row.id, { tags: e.target.value })} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Pick id={`${row.id}-sector`} label="Settore" placeholder="Scegli" value={row.sector} options={Object.keys(taxonomy)} onChange={sector => update(row.id, { sector, category: "", subcategory: "" })} onAdd={live ? async name => { update(row.id, { sector: await live.addCategory(name, {}), category: "", subcategory: "" }); } : undefined} />
                  <Pick id={`${row.id}-category`} label="Categoria" placeholder={row.sector ? "Scegli" : "Scegli prima il settore"} value={row.category} options={Object.keys(categories)} ready={row.sector !== ""} onChange={category => update(row.id, { category, subcategory: "" })} onAdd={live ? async name => { update(row.id, { category: await live.addCategory(name, { sector: row.sector }), subcategory: "" }); } : undefined} />
                  <Pick id={`${row.id}-subcategory`} label="Sottocategoria" optional={!subcategories.length} placeholder={row.category ? (subcategories.length ? "Scegli" : "Nessuna") : "Scegli prima la categoria"} value={row.subcategory} options={subcategories} ready={row.category !== ""} onChange={subcategory => update(row.id, { subcategory })} onAdd={live ? async name => { update(row.id, { subcategory: await live.addCategory(name, { sector: row.sector, category: row.category }) }); } : undefined} />
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline" disabled={busyRow} onClick={() => void discard(row)}>{discarding === row.id ? <Loader2 className="animate-spin" /> : <Trash2 />}Scarta</Button>
                  <Button disabled={busyRow || row.pending !== undefined || status === "incompleta" || status === "doppione"} onClick={() => confirm([row])}><Check />{status === "simile" ? "Conferma lo stesso" : "Conferma"}</Button>
                </div>
              </AccordionContent>
            </AccordionItem>;
          })}
        </Accordion>}
    </section>

    <section className="space-y-3 border-t border-border pt-5" aria-labelledby="bulk-confirmed-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bulk-confirmed-title" className="text-lg font-semibold">{live ? "Confermate, da salvare" : "Confermate in questa prova"} <span className="tabular-nums text-muted-foreground">({confirmed.length})</span></h2>
        {live ? <Button disabled={!confirmed.length || saving} onClick={() => void saveConfirmed()}>{saving ? <Loader2 className="animate-spin" /> : <Save />}{confirmed.length > 1 ? `Salva ${confirmed.length} immagini` : "Salva"}</Button> : null}
      </div>
      {confirmed.length ? <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
        {confirmed.map(row => <li key={row.id} className="min-w-0 space-y-1 animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none">
          <LibraryTile name={row.name} tone={Number(row.id.replace(/\D/g, ""))} url={row.url} />
          <p className="truncate text-xs font-semibold">{row.name}</p>
          <Button variant="ghost" size="sm" disabled={saving} className="h-auto px-1 py-1 text-xs" onClick={() => unconfirm(row)}><Undo2 />Rimetti da sistemare</Button>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">{live ? "Qui compaiono le foto che confermi. Entrano in galleria solo quando premi «Salva»." : "Qui compaiono le foto che confermi. Nella versione reale entrerebbero nella galleria degli utenti; ora spariscono chiudendo la pagina."}</p>}
    </section>
    {live && saved.length ? <section className="space-y-3 border-t border-border pt-5" aria-labelledby="bulk-saved-title">
      <h2 id="bulk-saved-title" className="text-lg font-semibold">Salvate in galleria <span className="tabular-nums text-muted-foreground">({saved.length})</span></h2>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
        {saved.map(row => <li key={row.id} className="min-w-0 space-y-1"><LibraryTile name={row.name} tone={Number(row.id.replace(/\D/g, ""))} url={row.url} /><p className="truncate text-xs font-semibold">{row.name}</p></li>)}
      </ul>
    </section> : null}
  </section>;
}
