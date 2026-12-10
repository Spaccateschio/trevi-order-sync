import { useState } from "react";
import { Check, ChevronDown, Clock, FilePlus2, Pencil, TriangleAlert, Zap } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Anteprima con dati finti: solo stato React, nessuna lettura o scrittura di ordini, DDT o giacenze. */
type Kind = "sicura" | "differenza" | "mancante" | "extra";
type MockRow = {
  id: string; code: string; name: string; unit: string;
  ordered: number | null; ddt: number | null; kind: Kind; note?: string;
};
type Decision = { label: string; tone: "ok" | "off" };
type Correction = { from: number; to: number; reason: string };

const ROWS: MockRow[] = [
  { id: "r1", code: "POM01", name: "Pomodoro ciliegino", unit: "kg", ordered: 9, ddt: 9, kind: "sicura" },
  { id: "r2", code: "ZUC02", name: "Zucchine romanesche", unit: "kg", ordered: 5, ddt: 5, kind: "sicura" },
  { id: "r3", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: 10, ddt: 10, kind: "sicura", note: "Stesso codice, 1ª riga" },
  { id: "r4", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: 4, ddt: 4, kind: "sicura", note: "Stesso codice, 2ª riga" },
  { id: "r5", code: "INS03", name: "Insalata gentile", unit: "casse", ordered: 6, ddt: 5, kind: "differenza" },
  { id: "r6", code: "BAS04", name: "Basilico", unit: "mazzi", ordered: 3, ddt: null, kind: "mancante" },
  { id: "r7", code: "LIM01", name: "Limoni di Sorrento", unit: "kg", ordered: null, ddt: 6, kind: "extra", note: "Stesso codice, 3ª riga del documento" },
];
const AUTO_AT = "10/12 alle 11:42";
const num = (v: number) => v.toLocaleString("it-IT", { maximumFractionDigits: 3 });
const qty = (v: number | null, unit: string) => (v == null ? "—" : `${num(v)} ${unit}`);
const parse = (text: string) => {
  const v = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(v) && v >= 0 ? v : null;
};

export function ReceiveAutoConfirmMockup() {
  const [passed, setPassed] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [corrections, setCorrections] = useState<Record<string, Correction>>({});
  const [editing, setEditing] = useState<MockRow | null>(null);
  const [newQty, setNewQty] = useState("");
  const [reason, setReason] = useState("");

  const safe = ROWS.filter((r) => r.kind === "sicura");
  const waiting = ROWS.filter((r) => r.kind !== "sicura" && !decisions[r.id]);
  const decide = (id: string, label: string, tone: Decision["tone"]) => setDecisions((prev) => ({ ...prev, [id]: { label, tone } }));
  const openCorrection = (row: MockRow) => {
    setEditing(row);
    setNewQty(String(corrections[row.id]?.to ?? row.ddt ?? "").replace(".", ","));
    setReason(corrections[row.id]?.reason ?? "");
  };
  const parsed = parse(newQty);
  const current = editing ? corrections[editing.id]?.to ?? editing.ddt ?? 0 : 0;
  const canSave = editing != null && parsed != null && parsed !== current && reason.trim().length > 0;
  const saveCorrection = () => {
    if (!editing || parsed == null || !canSave) return;
    setCorrections((prev) => ({ ...prev, [editing.id]: { from: editing.ddt ?? 0, to: parsed, reason: reason.trim() } }));
    setEditing(null);
  };
  const reset = () => { setPassed(false); setDecisions({}); setCorrections({}); };

  return (
    <section className="mx-auto max-w-2xl space-y-4 pb-6" aria-label="Anteprima conferma automatica">
      <p className="rounded-lg border border-warning bg-warning/15 px-3 py-2 text-sm font-medium">
        Anteprima con dati finti: nessun ordine, DDT o giacenza viene toccato.
      </p>

      <header className="rounded-lg border border-border bg-card p-3">
        <p className="text-xs font-medium uppercase text-muted-foreground">Registra arrivo merce</p>
        <h3 className="text-lg font-bold">DDT n. 1482 del 10/12</h3>
        <p className="text-xs text-muted-foreground">ORD-0231 · Ortofrutta Esempio · consegnato alle 10:42</p>
      </header>

      <div
        className={cn(
          "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border p-3 transition-colors duration-500 motion-reduce:transition-none",
          passed ? "border-success bg-success/10" : "border-border bg-card",
        )}
        role="status"
      >
        <span className={cn("flex size-10 items-center justify-center rounded-full", passed ? "bg-success text-success-foreground" : "bg-muted text-foreground")}>
          {passed ? <Zap className="size-5" aria-hidden="true" /> : <Clock className="size-5 animate-pulse motion-reduce:animate-none" aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <p className="font-semibold">
            {passed ? `${safe.length} righe confermate da sole` : "Conferma automatica tra 38 minuti"}
          </p>
          <p className="text-sm text-muted-foreground">
            {passed
              ? waiting.length ? `${waiting.length} righe aspettano te.` : "Tutte le righe sono chiuse."
              : `Si confermeranno da sole solo le ${safe.length} righe sicure, alla quantità del documento.`}
          </p>
        </div>
        <div className="col-span-2 grid grid-cols-2 gap-2">
          <Button className="h-11" disabled={passed} onClick={() => setPassed(true)}>Simula: è passata un'ora</Button>
          <Button className="h-11" variant="outline" onClick={reset}>Ricomincia</Button>
        </div>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border bg-card" data-testid="mock-receive-rows">
        {ROWS.map((row) => {
          const decision = decisions[row.id];
          const correction = corrections[row.id];
          const auto = row.kind === "sicura" && passed;
          return (
            <li key={row.id} data-testid={`mock-row-${row.id}`} className="space-y-2 px-3 py-3">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex size-7 items-center justify-center rounded-full border-2 transition-all duration-300 motion-reduce:transition-none",
                    auto || decision?.tone === "ok" ? "scale-100 border-success bg-success text-success-foreground"
                      : row.kind === "extra" ? "border-warning text-foreground"
                      : row.kind === "sicura" ? "border-border text-muted-foreground"
                      : "border-warning text-foreground",
                  )}
                >
                  {auto || decision?.tone === "ok" ? <Check className="size-4" /> : row.kind === "extra" ? <FilePlus2 className="size-3.5" /> : row.kind === "sicura" ? null : <TriangleAlert className="size-3.5" />}
                </span>
                <div className="min-w-0">
                  <p className="break-words font-semibold">{row.name} <span className="text-xs font-normal text-muted-foreground">{row.code}</span></p>
                  <p className="text-xs text-muted-foreground">
                    {row.kind === "extra" ? `Non richiesto in questo ordine · Documento ${qty(row.ddt, row.unit)}` : `Richiesto ${qty(row.ordered, row.unit)} · Documento ${qty(row.ddt, row.unit)}`}
                  </p>
                  {row.note ? <p className="text-xs text-muted-foreground">{row.note}</p> : null}
                </div>
              </div>

              {row.kind === "sicura" ? (
                auto ? (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pl-10">
                    <div className="min-w-0 space-y-1">
                      {correction ? (
                        <>
                          <Badge variant="outline" className="w-fit border-primary text-xs">Corretta da Antonio</Badge>
                          <p className="text-xs text-muted-foreground">
                            {qty(correction.from, row.unit)} → {qty(correction.to, row.unit)} · {correction.reason}. Il carico di prima resta scritto; si aggiunge una rettifica di {correction.to - correction.from > 0 ? "+" : "−"}{qty(Math.abs(correction.to - correction.from), row.unit)}.
                          </p>
                        </>
                      ) : (
                        <>
                          <Badge className="w-fit bg-success text-xs text-success-foreground">Confermata automaticamente</Badge>
                          <p className="text-xs text-muted-foreground">{AUTO_AT} · {qty(row.ddt, row.unit)} in magazzino</p>
                        </>
                      )}
                    </div>
                    <Button variant="outline" className="h-11" onClick={() => openCorrection(row)} aria-label={`Correggi ${row.name} ${qty(row.ordered, row.unit)}`}>
                      <Pencil className="mr-1 size-4" aria-hidden="true" />Correggi
                    </Button>
                  </div>
                ) : (
                  <p className="pl-10 text-xs text-muted-foreground">Sicura: quantità uguale al documento, si confermerà da sola.</p>
                )
              ) : decision ? (
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pl-10">
                  <Badge variant="outline" className={cn("w-fit text-xs", decision.tone === "ok" ? "border-success" : "border-border")}>{decision.label}</Badge>
                  <Button variant="ghost" className="h-11" onClick={() => setDecisions((prev) => { const next = { ...prev }; delete next[row.id]; return next; })}>Cambia</Button>
                </div>
              ) : (
                <div className="space-y-2 pl-10">
                  <Badge variant="outline" className="border-warning bg-warning/15 text-xs text-foreground">
                    {row.kind === "differenza" ? "Quantità diversa: decidi tu" : row.kind === "mancante" ? "Non è nel documento: decidi tu" : "Riga in più nel documento: decidi tu"}
                  </Badge>
                  {row.kind === "extra" ? <p className="text-xs text-muted-foreground">Può essere una richiesta di ieri fatturata oggi. Non viene mai sommata alle altre righe.</p> : null}
                  <div className="grid grid-cols-2 gap-2">
                    {row.kind === "differenza" ? (
                      <>
                        <Button className="h-11" onClick={() => decide(row.id, `Arrivate ${qty(row.ddt, row.unit)}`, "ok")}>Arrivate {qty(row.ddt, row.unit)}</Button>
                        <Button className="h-11" variant="outline" onClick={() => decide(row.id, `Arrivate ${qty(row.ordered, row.unit)}`, "ok")}>Arrivate {qty(row.ordered, row.unit)}</Button>
                      </>
                    ) : row.kind === "mancante" ? (
                      <>
                        <Button className="h-11" variant="outline" onClick={() => decide(row.id, "Non arrivato", "off")}>Non arrivato</Button>
                        <Button className="h-11" onClick={() => decide(row.id, `Arrivati ${qty(row.ordered, row.unit)}`, "ok")}>È arrivato</Button>
                      </>
                    ) : (
                      <>
                        <Button className="h-11" onClick={() => decide(row.id, `Caricata a parte: ${qty(row.ddt, row.unit)}`, "ok")}>Carica a parte</Button>
                        <Button className="h-11" variant="outline" onClick={() => decide(row.id, "Non caricata", "off")}>Non caricare</Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Collapsible className="rounded-lg border border-border bg-card">
        <CollapsibleTrigger className="group flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left text-sm font-medium">
          Come funziona
          <ChevronDown className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="list-disc space-y-1 px-3 pb-3 pl-8 text-sm text-muted-foreground">
            <li>L'ora parte dalla consegna segnata sul documento.</li>
            <li>Dopo un'ora si confermano da sole solo le righe con quantità uguale al documento.</li>
            <li>Lo stesso articolo può comparire più volte: ogni riga del documento va a una sola riga dell'ordine.</li>
            <li>Quantità diverse, righe mancanti e righe in più restano sempre a una persona.</li>
            <li>«Correggi» non cancella il carico: aggiunge una rettifica con il motivo.</li>
          </ul>
        </CollapsibleContent>
      </Collapsible>

      <Sheet open={editing != null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-xl p-4 pt-5">
          {editing ? (
            <div className="mx-auto max-w-md space-y-3">
              <SheetHeader className="p-0 text-left">
                <SheetTitle>Correggi {editing.name}</SheetTitle>
                <SheetDescription>Confermata automaticamente con {qty(current, editing.unit)}. Indica la quantità arrivata davvero.</SheetDescription>
              </SheetHeader>
              <label className="block text-sm font-medium">
                Quantità arrivata ({editing.unit})
                <Input className="mt-1 h-11" inputMode="decimal" value={newQty} onChange={(e) => setNewQty(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">
                Motivo
                <Input className="mt-1 h-11" value={reason} maxLength={120} placeholder="Es. una cassetta in meno" onChange={(e) => setReason(e.target.value)} />
              </label>
              <Button className="h-12 w-full font-bold" disabled={!canSave} onClick={saveCorrection}>Salva correzione</Button>
              <p className="text-xs text-muted-foreground">Anteprima: non viene salvato nulla.</p>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </section>
  );
}
