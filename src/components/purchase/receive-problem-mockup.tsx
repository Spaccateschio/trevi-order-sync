import { useState } from "react";
import { Bell, Check, ChevronDown, ChevronRight, CircleAlert, PackageCheck, Pencil, StickyNote, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  PROBLEM_DESCRIPTION_MAX, PROBLEM_KINDS, PROBLEM_LABEL, PROBLEM_WINDOW_DAYS,
  canReportProblem, canSaveProblem, singleConfirmOutcome, type ProblemKind, type ProblemReport,
} from "./receive-problem-rules";

/** Anteprima con dati finti: solo stato React, nessuna lettura o scrittura di ordini, DDT, lotti o giacenze. */
type MockRow = { id: string; code: string; name: string; unit: string; ordered: number; orderedUnit: string; ddt: number; safe: boolean };
type Correction = { to: number; reason: string };
type ProblemTarget = { rowId: string | null };

const ROWS: MockRow[] = [
  { id: "r1", code: "POM01", name: "Pomodoro ciliegino", unit: "kg", ordered: 9, orderedUnit: "kg", ddt: 9, safe: true },
  { id: "r2", code: "ZUC02", name: "Zucchine romanesche", unit: "kg", ordered: 5, orderedUnit: "kg", ddt: 5, safe: true },
  { id: "r3", code: "INS03", name: "Insalata gentile", unit: "casse", ordered: 6, orderedUnit: "casse", ddt: 6, safe: true },
  { id: "r4", code: "BAS04", name: "Basilico", unit: "mazzi", ordered: 3, orderedUnit: "mazzi", ddt: 3, safe: true },
  { id: "r5", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: 10, orderedUnit: "kg", ddt: 10, safe: true },
  { id: "r6", code: "ANG07", name: "Anguria", unit: "kg", ordered: 4, orderedUnit: "pezzi", ddt: 31.5, safe: false },
];
const CONFIRMED_AT = new Date("2026-12-11T10:42:00");
const DAY = 24 * 60 * 60 * 1000;
const num = (v: number) => v.toLocaleString("it-IT", { maximumFractionDigits: 3 });
const qty = (v: number, unit: string) => `${num(v)} ${unit}`;
const parse = (text: string) => {
  const v = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(v) && v >= 0 ? v : null;
};

export function ReceiveProblemMockup() {
  const [confirmed, setConfirmed] = useState(false);
  const [daysLater, setDaysLater] = useState(0);
  const [problems, setProblems] = useState<Record<string, ProblemReport | undefined>>({});
  const [deliveryProblem, setDeliveryProblem] = useState<ProblemReport | null>(null);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const [corrections, setCorrections] = useState<Record<string, Correction>>({});
  const [target, setTarget] = useState<ProblemTarget | null>(null);
  const [kind, setKind] = useState<ProblemKind | null>(null);
  const [description, setDescription] = useState("");
  const [written, setWritten] = useState("");
  const [detail, setDetail] = useState<MockRow | null>(null);
  const [fixOpen, setFixOpen] = useState(false);
  const [fixQty, setFixQty] = useState("");
  const [fixReason, setFixReason] = useState("");

  const now = new Date(CONFIRMED_AT.getTime() + daysLater * DAY);
  const canReport = canReportProblem(confirmed ? CONFIRMED_AT : null, now);
  const outcome = singleConfirmOutcome(ROWS.map((r) => ({ id: r.id, ddtQty: r.ddt, safe: r.safe || Boolean(manual[r.id]) })), problems);
  const loadedOf = (row: MockRow) => corrections[row.id]?.to ?? outcome.loaded[row.id] ?? 0;
  const targetRow = target?.rowId ? ROWS.find((r) => r.id === target.rowId) ?? null : null;
  const writtenQty = parse(written);
  const canSave = target != null && canSaveProblem(kind, description, writtenQty, targetRow?.ddt ?? null, target.rowId == null);
  const reports = [
    ...(deliveryProblem ? [{ key: "consegna", name: "Intera consegna", report: deliveryProblem }] : []),
    ...ROWS.filter((r) => problems[r.id]).map((r) => ({ key: r.id, name: r.name, report: problems[r.id] as ProblemReport })),
  ];

  const openProblem = (rowId: string | null) => {
    const existing = rowId ? problems[rowId] : deliveryProblem;
    setKind(existing?.kind ?? null);
    setDescription(existing?.description ?? "");
    setWritten(existing?.writtenQty != null ? String(existing.writtenQty).replace(".", ",") : "");
    setDetail(null);
    setTarget({ rowId });
  };
  const saveProblem = () => {
    if (!target || !kind || !canSave) return;
    const report: ProblemReport = { kind, description: description.trim(), writtenQty: kind === "quantita_diversa" && target.rowId ? writtenQty : null, reportedAfterConfirm: confirmed };
    if (target.rowId) { const id = target.rowId; setProblems((prev) => ({ ...prev, [id]: report })); } else setDeliveryProblem(report);
    setTarget(null);
  };
  const removeProblem = () => {
    if (!target) return;
    if (target.rowId) { const id = target.rowId; setProblems((prev) => { const next = { ...prev }; delete next[id]; return next; }); } else setDeliveryProblem(null);
    setTarget(null);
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
  const reset = () => { setConfirmed(false); setDaysLater(0); setProblems({}); setDeliveryProblem(null); setNote(""); setNoteOpen(false); setManual({}); setCorrections({}); };

  const loadedCount = Object.keys(outcome.loaded).length;

  return (
    <section className="mx-auto max-w-2xl space-y-2 pb-6" aria-label="Anteprima conferma unica">
      <p className="rounded-lg border border-warning bg-warning/15 px-2 py-1 text-xs font-medium">
        Dati finti · nessuna modifica a ordini o giacenze
      </p>

      <Tabs defaultValue="cliente">
        <TabsList className="grid h-10 w-full grid-cols-2">
          <TabsTrigger value="cliente" className="h-9 text-xs">Chi riceve la merce</TabsTrigger>
          <TabsTrigger value="fornitore" className="h-9 text-xs">
            Cosa vede il fornitore{reports.length ? <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground">{reports.length}</span> : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cliente" className="mt-2 space-y-2">
          <header className="rounded-lg border border-border bg-card p-2">
            <p className="text-xs font-medium uppercase text-muted-foreground">Registra arrivo merce</p>
            <h3 className="text-sm font-bold leading-5">DDT n. 1482 del 11/12</h3>
            <p className="text-xs text-muted-foreground">ORD-0231 · Ortofrutta Esempio</p>
          </header>

          {confirmed ? (
            <div role="status" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-success bg-success/10 p-2 animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none">
              <span className="flex size-5 items-center justify-center rounded-full bg-success text-success-foreground"><PackageCheck className="size-5" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="font-semibold">Ricezione confermata</p>
                <p className="text-xs text-muted-foreground">
                  {loadedCount} righe caricate
                  {outcome.notLoaded.length ? ` · ${outcome.notLoaded.length} non caricata` : ""}
                  {outcome.waiting.length ? ` · ${outcome.waiting.length} da confermare` : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <Button className="h-10 w-full text-sm font-bold" onClick={() => setConfirmed(true)}>
                <PackageCheck className="mr-2 size-5" aria-hidden="true" />Conferma ricezione merci
              </Button>
              <p className="text-center text-xs text-muted-foreground">Un tocco: tutte le righe alla quantità del documento.</p>
            </div>
          )}

          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Button variant="outline" size="sm" className="h-9 min-w-0 justify-start whitespace-normal px-2 text-xs leading-4" disabled={!canReport} onClick={() => openProblem(null)}>
              <CircleAlert className="mr-2 size-4" aria-hidden="true" />
              {deliveryProblem ? `Consegna: ${PROBLEM_LABEL[deliveryProblem.kind]}` : "Problema sulla consegna"}
            </Button>
            <Button variant="outline" size="sm" className="h-9 min-w-0 justify-start whitespace-normal px-2 text-xs leading-4" aria-expanded={noteOpen} onClick={() => setNoteOpen((v) => !v)}>
              <StickyNote className="mr-2 size-4" aria-hidden="true" />{note.trim() ? "Nota scritta" : "Nota"}
              <ChevronDown className={cn("ml-auto size-4 transition-transform motion-reduce:transition-none", noteOpen && "rotate-180")} aria-hidden="true" />
            </Button>
          </div>
          {noteOpen ? (
            <label className="block text-sm font-medium animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
              Nota sulla consegna (facoltativa)
              <Textarea className="mt-1" rows={3} maxLength={1000} value={note} placeholder="Es. consegna arrivata alle 11, mancava il secondo bancale" onChange={(e) => setNote(e.target.value)} />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">Visibile al fornitore</span>
            </label>
          ) : null}
          {!canReport ? <p className="text-xs font-medium">Sono passati più di {PROBLEM_WINDOW_DAYS} giorni dalla conferma: non si può più segnalare un problema.</p> : null}

          <ul className="divide-y divide-border rounded-lg border border-border bg-card" data-testid="problem-mock-rows">
            {ROWS.map((row) => {
              const problem = problems[row.id];
              const waiting = outcome.waiting.includes(row.id);
              const loaded = outcome.loaded[row.id] != null;
              const skipped = outcome.notLoaded.includes(row.id);
              const correction = corrections[row.id];
              return (
                <li key={row.id} data-testid={`problem-row-${row.id}`} className="space-y-1 px-2 py-1.5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1">
                    <Button variant="ghost" className="grid h-auto min-h-9 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1.5 whitespace-normal rounded-none p-0 text-left" onClick={() => openDetail(row)} aria-label={`Dettaglio ${row.name}`}>
                      <span aria-hidden="true" className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-all duration-300 motion-reduce:transition-none",
                        confirmed && loaded ? "border-success bg-success text-success-foreground" : waiting || problem ? "border-warning text-foreground" : "border-success text-success",
                      )}>
                        {confirmed && loaded ? <Check className="size-3.5" /> : waiting || problem ? <TriangleAlert className="size-3.5" /> : <Check className="size-3.5" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold leading-5">{row.name} <span className="text-xs font-normal text-muted-foreground">{row.code}</span></span>
                        <span className="block text-xs font-normal text-muted-foreground">Richiesto {qty(row.ordered, row.orderedUnit)} · Documento {qty(row.ddt, row.unit)}</span>
                        {confirmed && loaded ? <span className="block text-xs font-medium">{correction ? `Corretta: ${qty(correction.to, row.unit)} in magazzino · ${correction.reason}` : `Confermata: ${qty(loadedOf(row), row.unit)} in magazzino`}</span> : null}
                        {confirmed && skipped ? <span className="block text-xs font-medium">Non caricata a magazzino</span> : null}
                      </span>
                      <ChevronRight className="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Button>
                    <Button size="icon" variant="ghost" className="size-9 shrink-0" disabled={!canReport} onClick={() => openProblem(row.id)} aria-label={`${problem ? "Modifica il problema" : "Segnala un problema"}: ${row.name}`} title={problem ? "Modifica il problema" : "Segnala un problema"}>
                      <CircleAlert className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                  {problem ? <Badge variant="outline" className="ml-7 max-w-full whitespace-normal border-warning bg-warning/15 text-xs text-foreground">{PROBLEM_LABEL[problem.kind]}{problem.kind === "quantita_diversa" && problem.writtenQty != null ? `: ${qty(problem.writtenQty, row.unit)}` : ""}</Badge> : null}
                  {waiting ? (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 pl-7">
                      <span className="min-w-0 text-xs text-muted-foreground">Da confermare · non blocca le altre</span>
                      <Button size="sm" variant="secondary" className="h-9 px-2 text-xs" onClick={() => setManual((prev) => ({ ...prev, [row.id]: true }))}>Conferma {qty(row.ddt, row.unit)}</Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <Collapsible className="rounded-lg border border-border bg-card">
            <CollapsibleTrigger className="group flex min-h-10 w-full items-center justify-between gap-2 px-2 text-left text-sm font-medium">
              Prove e spiegazioni
              <ChevronDown className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 px-2 pb-2">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-9" disabled={!confirmed || daysLater > 0} onClick={() => setDaysLater(8)}>Simula: passati 8 giorni</Button>
                <Button variant="outline" className="h-9" onClick={reset}>Ricomincia</Button>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                <li>Un problema non blocca mai la conferma delle altre righe.</li>
                <li>«Non arrivato» segnalato prima della conferma: la riga non viene caricata.</li>
                <li>«Quantità diversa» segnalata prima della conferma: la riga viene caricata alla quantità che scrivi.</li>
                <li>Reso, Merce rovinata e Prodotto diverso: la riga resta alla quantità del documento; il reso si decide dopo.</li>
                <li>Dopo la conferma si può segnalare per {PROBLEM_WINDOW_DAYS} giorni; la segnalazione non cambia la giacenza, per quello c'è «Correggi» dentro la riga.</li>
                <li>Se non tocchi nulla, dopo un'ora dalla consegna le righe sicure si confermano da sole come oggi.</li>
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </TabsContent>

        <TabsContent value="fornitore" className="mt-2 space-y-2">
          {reports.length ? (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-lg border border-border bg-card p-2 animate-in fade-in slide-in-from-top-1 duration-300 motion-reduce:animate-none" role="status">
              <span className="flex size-9 items-center justify-center rounded-full bg-muted"><Bell className="size-4" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase text-muted-foreground">Notifica nella campanella</p>
                <p className="font-semibold">Problema segnalato su ORD-0231</p>
                <p className="text-xs text-muted-foreground">Da Ristorante Esempio · {reports.length} {reports.length === 1 ? "segnalazione" : "segnalazioni"}</p>
              </div>
            </div>
          ) : null}
          <article className="space-y-2 rounded-lg border border-border bg-card p-2">
            <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex">
              <h3 className="min-w-0 flex-1 break-words text-sm font-bold">ORD-0231 · Ristorante Esempio</h3>
              {reports.length ? <Badge variant="destructive">Problema segnalato</Badge> : null}
            </header>
            <p className="text-xs text-muted-foreground">Ordini clienti · DDT n. 1482 del 11/12 · {confirmed ? "merce ricevuta dal cliente" : "consegnato"}</p>
            {note.trim() ? (
              <section className="rounded-md border border-border bg-muted/40 p-2 text-sm">
                <h4 className="font-semibold">Nota del cliente sulla consegna</h4>
                <p className="whitespace-pre-wrap break-words">{note.trim()}</p>
              </section>
            ) : null}
            <section className="space-y-2">
              <h4 className="text-sm font-semibold">Problemi segnalati dal cliente</h4>
              {reports.length ? (
                <ul className="divide-y divide-border rounded-md border border-border" data-testid="supplier-problems">
                  {reports.map(({ key, name, report }) => (
                    <li key={key} className="space-y-0.5 p-2 text-sm">
                      <p className="break-words text-sm font-semibold leading-5">{name}</p>
                      <p className="font-medium">{PROBLEM_LABEL[report.kind]}{report.writtenQty != null ? ` · arrivati ${num(report.writtenQty)}` : ""}</p>
                      {report.description ? <p className="whitespace-pre-wrap break-words text-muted-foreground">{report.description}</p> : null}
                      <p className="text-xs text-muted-foreground">Segnalato l'11/12 da Antonio</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-muted-foreground">Nessun problema segnalato. Prova a segnalarne uno nell'altra scheda.</p>}
            </section>
            <p className="text-xs text-muted-foreground">Solo lettura: il fornitore legge righe, motivo e descrizione. Documento corretto o nota di credito restano fuori dall'app.</p>
          </article>
        </TabsContent>
      </Tabs>

      <Sheet open={target != null} onOpenChange={(open) => { if (!open) setTarget(null); }}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-xl p-3 pt-3">
          {target ? (
            <div className="mx-auto max-w-md space-y-2">
              <SheetHeader className="p-0 text-left">
                <SheetTitle className="text-base">Segnala un problema</SheetTitle>
                <SheetDescription className="text-xs">{targetRow ? `${targetRow.name} · documento ${qty(targetRow.ddt, targetRow.unit)}` : "Sull'intera consegna"}</SheetDescription>
              </SheetHeader>
              <div className="grid gap-2" role="radiogroup" aria-label="Tipo di problema">
                {PROBLEM_KINDS.map((p) => (
                  <button key={p.kind} type="button" role="radio" aria-checked={kind === p.kind} onClick={() => setKind(p.kind)}
                    className={cn("grid min-h-10 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border px-2 py-2 text-left transition-colors motion-reduce:transition-none", kind === p.kind ? "border-primary bg-primary/10" : "border-border bg-card")}>
                    <span className={cn("flex size-5 items-center justify-center rounded-full border-2", kind === p.kind ? "border-primary bg-primary text-primary-foreground" : "border-border")} aria-hidden="true">{kind === p.kind ? <Check className="size-3" /> : null}</span>
                    <span className="min-w-0"><span className="block text-sm font-semibold">{p.label}</span><span className="block text-xs text-muted-foreground">{p.hint}</span></span>
                  </button>
                ))}
              </div>
              {kind === "quantita_diversa" && targetRow ? (
                <label className="block text-sm font-medium">
                  Quantità arrivata davvero ({targetRow.unit})
                  <Input className="mt-1 h-9" inputMode="decimal" value={written} onChange={(e) => setWritten(e.target.value)} />
                </label>
              ) : null}
              <label className="block text-sm font-medium">
                Descrizione{kind === "altro" ? "" : " (facoltativa)"}
                <Textarea className="mt-1" rows={3} maxLength={PROBLEM_DESCRIPTION_MAX} value={description} placeholder="Scrivi cosa è successo" onChange={(e) => setDescription(e.target.value)} />
              </label>
              {kind && targetRow ? (
                <p className="rounded-md bg-muted/60 px-2 py-1.5 text-xs">
                  {confirmed ? "La riga è già caricata: la segnalazione avvisa il fornitore e non cambia la giacenza. Per cambiare la quantità usa «Correggi» dentro la riga."
                    : kind === "non_arrivato" ? "Alla conferma questa riga non verrà caricata a magazzino."
                    : kind === "quantita_diversa" ? "Alla conferma questa riga verrà caricata alla quantità che scrivi."
                    : `Alla conferma la riga resta caricata a ${qty(targetRow.ddt, targetRow.unit)}; il reso a magazzino si decide dopo.`}
                </p>
              ) : null}
              {kind && !targetRow ? <p className="rounded-md bg-muted/60 px-2 py-1.5 text-xs">Avvisa il fornitore su tutta la consegna. Non cambia quello che viene caricato: per una riga precisa usa «Segnala un problema» sulla riga.</p> : null}
              <Button className="h-10 w-full font-bold" disabled={!canSave} onClick={saveProblem}>Segnala al fornitore</Button>
              {(target.rowId ? problems[target.rowId] : deliveryProblem) ? <Button variant="ghost" className="h-9 w-full" onClick={removeProblem}>Togli la segnalazione</Button> : null}
              <p className="text-xs text-muted-foreground">Anteprima: non viene inviato nulla.</p>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={detail != null} onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-xl p-3 pt-3">
          {detail ? (() => {
            const loaded = confirmed && outcome.loaded[detail.id] != null;
            return (
              <div className="mx-auto max-w-md space-y-2">
                <SheetHeader className="p-0 text-left">
                  <SheetDescription className="text-xs">{detail.code} · DDT n. 1482 del 11/12</SheetDescription>
                  <SheetTitle className="text-base">{detail.name}</SheetTitle>
                </SheetHeader>
                <dl className="grid grid-cols-3 gap-1.5">
                  {([["Richiesto", qty(detail.ordered, detail.orderedUnit)], ["Documento", qty(detail.ddt, detail.unit)], ["In magazzino", loaded ? qty(loadedOf(detail), detail.unit) : "—"]] as const).map(([label, value]) => (
                    <div key={label} className="min-w-0 rounded-md border border-border bg-muted/40 px-1.5 py-1"><dt className="text-[11px] text-muted-foreground">{label}</dt><dd className="break-words text-xs font-semibold leading-tight">{value}</dd></div>
                  ))}
                </dl>
                <Button variant="outline" className="h-9 w-full" disabled={!canReport} onClick={() => openProblem(detail.id)}>
                  <CircleAlert className="mr-2 size-4" aria-hidden="true" />{problems[detail.id] ? "Modifica il problema segnalato" : "Segnala un problema"}
                </Button>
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
