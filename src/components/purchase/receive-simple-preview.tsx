import { useState } from "react";
import { Bell, Check, ChevronDown, ChevronRight, Clock, FilePlus2, Info, Minus, PackageCheck, Pencil, StickyNote } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  DIFFERENCE_LABEL, NOTE_DESCRIPTION_MAX, NOTE_REASONS, NOTE_REASON_LABEL, NOTE_WINDOW_DAYS,
  canAddNote, canSendNote, confirmOutcome, rowDifference, type DeliveryNote, type NoteReason, type NoteScope,
} from "./receive-problem-rules";

/** Anteprima con dati finti: solo stato React, nessuna lettura o scrittura di ordini, DDT, lotti o giacenze. */
type MockRow = { id: string; code: string; name: string; unit: string; ordered: number | null; ddt: number | null; sameCode?: string };
type Correction = { to: number; reason: string };
type SentNote = DeliveryNote & { key: number };

const ROWS: MockRow[] = [
  { id: "r1", code: "POM01", name: "Pomodoro ciliegino", unit: "kg", ordered: 9, ddt: 9 },
  { id: "r2", code: "ZUC02", name: "Zucchine romanesche", unit: "kg", ordered: 5, ddt: 5 },
  { id: "r3", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: 10, ddt: 10, sameCode: "Stesso codice · 1ª riga" },
  { id: "r4", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: 4, ddt: 4, sameCode: "Stesso codice · 2ª riga" },
  { id: "r5", code: "INS03", name: "Insalata gentile", unit: "casse", ordered: 6, ddt: 5 },
  { id: "r6", code: "BAS04", name: "Basilico", unit: "mazzi", ordered: 3, ddt: null },
  { id: "r7", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: null, ddt: 6 },
];
const CONFIRMED_AT = new Date("2026-12-11T10:42:00");
const DAY = 24 * 60 * 60 * 1000;
const num = (v: number) => v.toLocaleString("it-IT", { maximumFractionDigits: 3 });
const qty = (v: number | null, unit: string) => (v == null ? "—" : `${num(v)} ${unit}`);
const parse = (text: string) => {
  const v = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(v) && v >= 0 ? v : null;
};
const rowTitle = (row: MockRow) => `${row.name}${row.sameCode ? ` (${qty(row.ordered, row.unit)})` : row.ordered == null ? " (in più nel documento)" : ""}`;

export function ReceiveSimplePreview({ supplierTab = false }: { supplierTab?: boolean }) {
  const [confirmedBy, setConfirmedBy] = useState<"persona" | "automatica" | null>(null);
  const [daysLater, setDaysLater] = useState(0);
  const [notes, setNotes] = useState<SentNote[]>([]);
  const [corrections, setCorrections] = useState<Record<string, Correction>>({});
  const [noteOpen, setNoteOpen] = useState(false);
  const [scope, setScope] = useState<NoteScope>("articolo");
  const [rowId, setRowId] = useState<string | null>(null);
  const [reason, setReason] = useState<NoteReason | null>(null);
  const [description, setDescription] = useState("");
  const [detail, setDetail] = useState<MockRow | null>(null);
  const [fixOpen, setFixOpen] = useState(false);
  const [fixQty, setFixQty] = useState("");
  const [fixReason, setFixReason] = useState("");

  const confirmed = confirmedBy != null;
  const now = new Date(CONFIRMED_AT.getTime() + daysLater * DAY);
  const notesAllowed = canAddNote(confirmed ? CONFIRMED_AT : null, now);
  const outcome = confirmOutcome(ROWS);
  const loadedOf = (row: MockRow) => corrections[row.id]?.to ?? outcome.loaded[row.id] ?? 0;
  const canSend = canSendNote(scope, rowId, reason, description);
  const noteTarget = (note: DeliveryNote) => {
    const row = note.scope === "articolo" ? ROWS.find((r) => r.id === note.rowId) : null;
    return row ? rowTitle(row) : "Intero ordine";
  };

  const openNote = () => { setScope("articolo"); setRowId(null); setReason(null); setDescription(""); setNoteOpen(true); };
  const sendNote = () => {
    if (!reason || !canSend) return;
    setNotes((prev) => [...prev, { key: prev.length + 1, scope, rowId: scope === "articolo" ? rowId : null, reason, description: description.trim() }]);
    setNoteOpen(false);
  };
  const openDetail = (row: MockRow) => {
    setDetail(row); setFixOpen(false);
    setFixQty(String(loadedOf(row)).replace(".", ",")); setFixReason("");
  };
  const fixValue = parse(fixQty);
  const canFix = detail != null && fixValue != null && fixValue !== loadedOf(detail) && fixReason.trim().length > 0;
  const saveFix = () => {
    if (!detail || fixValue == null || !canFix) return;
    setCorrections((prev) => ({ ...prev, [detail.id]: { to: fixValue, reason: fixReason.trim() } }));
    setDetail(null);
  };
  const reset = () => { setConfirmedBy(null); setDaysLater(0); setNotes([]); setCorrections({}); };

  const loadedCount = Object.keys(outcome.loaded).length;
  const summary = `${loadedCount} caricate${outcome.notArrived.length ? ` · ${outcome.notArrived.length} non arrivata` : ""}${outcome.extra.length ? ` · ${outcome.extra.length} in più non caricata` : ""}`;

  const receiver = (
    <div className="space-y-2">
      <header className="rounded-lg border border-border bg-card px-2 py-1.5">
        <h3 className="text-sm font-bold leading-5">DDT n. 1482 del 11/12 <span className="text-xs font-normal text-muted-foreground">· ORD-0231</span></h3>
        <p className="text-xs text-muted-foreground">Ortofrutta Esempio · consegnato alle 10:42</p>
      </header>

      <div role="status" className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border px-2 py-1 transition-colors duration-500 motion-reduce:transition-none", confirmed ? "border-success bg-success/10" : "border-border bg-card")}>
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-xs font-semibold">
            {confirmed ? <PackageCheck className="size-3.5 shrink-0" aria-hidden="true" /> : <Clock className="size-3.5 shrink-0 animate-pulse motion-reduce:animate-none" aria-hidden="true" />}
            {confirmedBy === "automatica" ? "Confermata automaticamente" : confirmedBy === "persona" ? "Ricezione confermata" : "Conferma automatica tra 38 min"}
          </p>
          <p className="text-xs text-muted-foreground">{confirmed ? summary : "Se non confermi, vale il documento."}</p>
        </div>
        {confirmed
          ? <Button className="h-9 px-2 text-xs" variant="outline" onClick={reset}>Ricomincia</Button>
          : <Button className="h-9 px-2 text-xs" variant="outline" onClick={() => setConfirmedBy("automatica")} aria-label="Simula: è passata un'ora">Simula +1 h</Button>}
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border bg-card" data-testid="receive-rows">
        {ROWS.map((row) => {
          const difference = rowDifference(row);
          const loaded = outcome.loaded[row.id] != null;
          const correction = corrections[row.id];
          return (
            <li key={row.id} data-testid={`receive-row-${row.id}`}>
              <Button variant="ghost" className="grid h-auto min-h-10 w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1.5 whitespace-normal rounded-none px-2 py-1 text-left" onClick={() => openDetail(row)} aria-label={`Dettaglio ${rowTitle(row)}`}>
                <span aria-hidden="true" className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border transition-all duration-300 motion-reduce:transition-none",
                  confirmed && loaded ? "border-success bg-success text-success-foreground" : loaded ? "border-success text-success" : "border-border text-muted-foreground",
                )}>
                  {loaded ? <Check className="size-3.5" /> : difference === "in_piu" ? <FilePlus2 className="size-3" /> : <Minus className="size-3.5" />}
                </span>
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold leading-5">{row.name} <span className="text-xs font-normal text-muted-foreground">{row.code}</span></span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {row.ordered == null ? "Non richiesto" : `Richiesto ${qty(row.ordered, row.unit)}`} · Documento {qty(row.ddt, row.unit)}
                  </span>
                </span>
                {correction ? <Badge variant="outline" className="shrink-0 border-primary px-1.5 text-[11px]">Corretta</Badge>
                  : difference !== "nessuna" ? <Badge variant="outline" className="max-w-28 shrink-0 whitespace-normal border-warning bg-warning/15 px-1.5 text-center text-[11px] leading-tight text-foreground">{DIFFERENCE_LABEL[difference]}</Badge>
                  : row.sameCode ? <span className="max-w-24 shrink-0 text-right text-[11px] leading-tight text-muted-foreground">{row.sameCode}</span>
                  : <span />}
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Button className="h-10 min-w-0 px-2 text-sm font-bold" disabled={confirmed} onClick={() => setConfirmedBy("persona")}>
          <PackageCheck className="mr-1.5 size-5 shrink-0" aria-hidden="true" />{confirmed ? "Ricezione confermata" : "Conferma ricezione merci"}
        </Button>
        <Button variant="outline" className="h-10 px-3 text-sm" disabled={!notesAllowed} onClick={openNote}>
          <StickyNote className="mr-1.5 size-4" aria-hidden="true" />Note{notes.length ? <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{notes.length}</span> : null}
        </Button>
      </div>
      {!notesAllowed ? <p className="text-xs font-medium">Sono passati più di {NOTE_WINDOW_DAYS} giorni dalla conferma: non si possono più inviare note.</p> : null}
      {notes.length ? (
        <ul className="space-y-1 rounded-lg border border-border bg-card p-2 text-xs animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none" data-testid="sent-notes" aria-label="Note inviate">
          {notes.map((note) => (
            <li key={note.key} className="break-words"><span className="font-semibold">{noteTarget(note)}</span> · {NOTE_REASON_LABEL[note.reason]}{note.description ? <span className="text-muted-foreground"> · {note.description}</span> : null}</li>
          ))}
        </ul>
      ) : null}

      <Collapsible className="rounded-lg border border-border bg-card">
        <CollapsibleTrigger className="group flex min-h-10 w-full items-center justify-between gap-2 px-2 text-left text-sm font-medium">
          Come funziona e prove
          <ChevronDown className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-2 px-2 pb-2">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-9 px-2 text-xs" disabled={!confirmed || daysLater > 0} onClick={() => setDaysLater(8)}>Simula: passati 8 giorni</Button>
            <Button variant="outline" className="h-9 px-2 text-xs" onClick={reset}>Ricomincia</Button>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>Le etichette sulle righe sono solo informazioni: non c'è nulla da scegliere e nessuna riga blocca le altre.</li>
            <li>Vale sempre la quantità del documento, anche se diversa da quella richiesta.</li>
            <li>Un articolo che non è nel documento risulta non arrivato.</li>
            <li>Una riga in più nel documento viene mostrata ma non è caricata da sola.</li>
            <li>Lo stesso codice ripetuto è abbinato riga per riga, mai sommato.</li>
            <li>Se non confermi, dopo un'ora dalla consegna vale la conferma automatica con le stesse regole.</li>
            <li>Una nota avvisa il fornitore: non blocca la conferma e non cambia le giacenze. Si può inviare fino a {NOTE_WINDOW_DAYS} giorni dopo la conferma.</li>
            <li>«Correggi» è dentro la riga già confermata: aggiunge una rettifica con il motivo, senza cancellare il carico.</li>
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );

  const supplier = (
    <div className="space-y-2">
      {notes.length ? (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-lg border border-border bg-card p-2 animate-in fade-in slide-in-from-top-1 duration-300 motion-reduce:animate-none" role="status">
          <span className="flex size-9 items-center justify-center rounded-full bg-muted"><Bell className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase text-muted-foreground">Notifica nella campanella</p>
            <p className="text-sm font-semibold">Nota del cliente su ORD-0231</p>
            <p className="text-xs text-muted-foreground">Da Ristorante Esempio · {notes.length} {notes.length === 1 ? "nota" : "note"}</p>
          </div>
        </div>
      ) : null}
      <article className="space-y-2 rounded-lg border border-border bg-card p-2">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex">
          <h3 className="min-w-0 flex-1 break-words text-sm font-bold">ORD-0231 · Ristorante Esempio</h3>
          {notes.length ? <Badge variant="destructive">Nota del cliente</Badge> : null}
        </header>
        <p className="text-xs text-muted-foreground">Ordini clienti · DDT n. 1482 del 11/12 · {confirmed ? "merce ricevuta dal cliente" : "consegnato"}</p>
        <section className="space-y-2">
          <h4 className="text-sm font-semibold">Note del cliente</h4>
          {notes.length ? (
            <ul className="divide-y divide-border rounded-md border border-border" data-testid="supplier-notes">
              {notes.map((note) => (
                <li key={note.key} className="space-y-0.5 p-2 text-sm">
                  <p className="break-words text-sm font-semibold leading-5">{noteTarget(note)}</p>
                  <p className="font-medium">{NOTE_REASON_LABEL[note.reason]}</p>
                  {note.description ? <p className="whitespace-pre-wrap break-words text-muted-foreground">{note.description}</p> : null}
                  <p className="text-xs text-muted-foreground">Inviata l'11/12 da Antonio</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-muted-foreground">Nessuna nota. Prova a inviarne una con «Note» nell'altra scheda.</p>}
        </section>
        <p className="text-xs text-muted-foreground">Solo lettura: il fornitore legge articolo o intero ordine, motivo, descrizione e data. Documento corretto o nota di credito restano fuori dall'app.</p>
      </article>
    </div>
  );

  return (
    <section className="mx-auto max-w-2xl space-y-2 pb-6" aria-label="Anteprima arrivo merce">
      <p className="rounded-lg border border-warning bg-warning/15 px-2 py-1 text-xs font-medium">
        Dati finti · nessuna modifica a ordini o giacenze
      </p>

      {supplierTab ? (
        <Tabs defaultValue="cliente">
          <TabsList className="grid h-10 w-full grid-cols-2">
            <TabsTrigger value="cliente" className="h-9 text-xs">Chi riceve la merce</TabsTrigger>
            <TabsTrigger value="fornitore" className="h-9 text-xs">
              Cosa vede il fornitore{notes.length ? <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground">{notes.length}</span> : null}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="cliente" className="mt-2">{receiver}</TabsContent>
          <TabsContent value="fornitore" className="mt-2">{supplier}</TabsContent>
        </Tabs>
      ) : receiver}

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-md gap-2 overflow-y-auto rounded-lg p-3">
          <DialogHeader className="space-y-0.5 text-left">
            <DialogTitle className="text-base">Note</DialogTitle>
            <DialogDescription className="flex items-center gap-1 text-xs"><Info className="size-3.5 shrink-0" aria-hidden="true" />Visibile al fornitore</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <p className="text-xs font-medium" id="note-scope-label">Applica a</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="note-scope-label">
              {([["articolo", "Singolo articolo"], ["ordine", "Intero ordine"]] as const).map(([value, label]) => (
                <button key={value} type="button" role="radio" aria-checked={scope === value} onClick={() => setScope(value)}
                  className={cn("min-h-10 rounded-lg border px-2 text-sm font-semibold transition-colors motion-reduce:transition-none", scope === value ? "border-primary bg-primary/10" : "border-border bg-card")}>{label}</button>
              ))}
            </div>
          </div>
          {scope === "articolo" ? (
            <Select value={rowId ?? ""} onValueChange={setRowId}>
              <SelectTrigger className="h-10 text-sm" aria-label="Articolo"><SelectValue placeholder="Scegli l'articolo" /></SelectTrigger>
              <SelectContent>
                {ROWS.map((row) => <SelectItem key={row.id} value={row.id}>{rowTitle(row)}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : null}
          <div className="space-y-1">
            <p className="text-xs font-medium" id="note-reason-label">Motivo</p>
            <div className="grid gap-1.5" role="radiogroup" aria-labelledby="note-reason-label">
              {NOTE_REASONS.map((r) => (
                <button key={r.reason} type="button" role="radio" aria-checked={reason === r.reason} onClick={() => setReason(r.reason)}
                  className={cn("grid min-h-10 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border px-2 text-left transition-colors motion-reduce:transition-none", reason === r.reason ? "border-primary bg-primary/10" : "border-border bg-card")}>
                  <span className={cn("flex size-5 items-center justify-center rounded-full border-2", reason === r.reason ? "border-primary bg-primary text-primary-foreground" : "border-border")} aria-hidden="true">{reason === r.reason ? <Check className="size-3" /> : null}</span>
                  <span className="min-w-0 text-sm font-semibold">{r.label}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="block text-xs font-medium">
            Descrizione{reason === "consegna" ? " (obbligatoria)" : " (facoltativa)"}
            <Textarea className="mt-1 min-h-16 text-sm" rows={2} maxLength={NOTE_DESCRIPTION_MAX} value={description} placeholder="Scrivi cosa è successo" onChange={(e) => setDescription(e.target.value)} />
          </label>
          <p className="text-xs text-muted-foreground">Una nota non blocca la conferma e non cambia le giacenze. Anteprima: non viene inviato nulla.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-10" onClick={() => setNoteOpen(false)}>Annulla</Button>
            <Button className="h-10 font-bold" disabled={!canSend} onClick={sendNote}>Invia</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Sheet open={detail != null} onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-xl p-3 pt-3">
          {detail ? (() => {
            const difference = rowDifference(detail);
            const loaded = confirmed && outcome.loaded[detail.id] != null;
            const correction = corrections[detail.id];
            return (
              <div className="mx-auto max-w-md space-y-2">
                <SheetHeader className="p-0 text-left">
                  <SheetDescription className="text-xs">{detail.code} · DDT n. 1482 del 11/12</SheetDescription>
                  <SheetTitle className="text-base">{detail.name}</SheetTitle>
                </SheetHeader>
                <dl className="grid grid-cols-3 gap-1.5">
                  {([["Richiesto", qty(detail.ordered, detail.unit)], ["Documento", qty(detail.ddt, detail.unit)], ["In magazzino", loaded ? qty(loadedOf(detail), detail.unit) : "—"]] as const).map(([label, value]) => (
                    <div key={label} className="min-w-0 rounded-md border border-border bg-muted/40 px-1.5 py-1"><dt className="text-[11px] text-muted-foreground">{label}</dt><dd className="break-words text-xs font-semibold leading-tight">{value}</dd></div>
                  ))}
                </dl>
                <p className="rounded-md bg-muted/60 px-2 py-1.5 text-xs">
                  {difference === "quantita_diversa" ? `Quantità diversa da quella richiesta: vale il documento, ${qty(detail.ddt, detail.unit)}.`
                    : difference === "non_nel_documento" ? "Non è nel documento: risulta non arrivato e non viene caricato."
                    : difference === "in_piu" ? "Riga in più nel documento: è mostrata per informazione e non viene caricata da sola."
                    : detail.sameCode ? "Stesso codice ripetuto: questa riga è abbinata alla sua riga del documento, mai sommata alle altre."
                    : "Quantità uguale al documento."}
                </p>
                {correction ? <p className="text-xs font-medium">Corretta da Antonio: {qty(correction.to, detail.unit)} · {correction.reason}. Il carico di prima resta scritto.</p> : null}
                {loaded ? (
                  <>
                    <Button variant="link" className="h-9 px-0 text-sm" aria-expanded={fixOpen} onClick={() => setFixOpen((v) => !v)}><Pencil className="mr-1 size-4" aria-hidden="true" />Correggi la quantità caricata</Button>
                    {fixOpen ? (
                      <div className="space-y-2 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
                        <label className="block text-sm font-medium">Quantità arrivata ({detail.unit})<Input className="mt-1 h-9" inputMode="decimal" value={fixQty} onChange={(e) => setFixQty(e.target.value)} /></label>
                        <label className="block text-sm font-medium">Motivo<Input className="mt-1 h-9" maxLength={120} value={fixReason} placeholder="Es. una cassetta in meno" onChange={(e) => setFixReason(e.target.value)} /></label>
                        <Button className="h-10 w-full font-bold" disabled={!canFix} onClick={saveFix}>Salva correzione</Button>
                        <p className="text-xs text-muted-foreground">Il carico di prima resta scritto: si aggiunge una rettifica con il motivo.</p>
                      </div>
                    ) : null}
                  </>
                ) : <p className="text-xs text-muted-foreground">{confirmed ? "Riga non caricata a magazzino." : "«Correggi» compare qui dopo la conferma."}</p>}
              </div>
            );
          })() : null}
        </SheetContent>
      </Sheet>
    </section>
  );
}
