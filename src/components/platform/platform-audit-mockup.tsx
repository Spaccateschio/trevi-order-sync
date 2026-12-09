import { ShieldCheck, Store, CircleHelp } from "lucide-react";
import { useState } from "react";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AUDIT_KIND_LABELS, describeAuditEvent, type AuditKind } from "@/lib/platform-audit-labels";
import { cn } from "@/lib/utils";
import { DEMO_AUDIT } from "./platform-control-demo-data";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";
const KINDS: AuditKind[] = ["team", "vendita", "altro"];
const KIND_STYLE: Record<AuditKind, { icon: typeof Store; tone: string }> = {
  team: { icon: ShieldCheck, tone: "bg-stage-working text-background" },
  vendita: { icon: Store, tone: "bg-accent text-accent-foreground" },
  altro: { icon: CircleHelp, tone: "bg-muted text-muted-foreground" },
};
const when = (iso: string) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Anteprima del Registro: frasi dalla tabella unica di traduzione, dati finti. */
export function PlatformAuditMockup() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"tutti" | AuditKind>("tutti");
  const rows = DEMO_AUDIT.map((row) => ({ row, d: describeAuditEvent(row, row.names) }));
  const q = query.trim().toLowerCase();
  const filtered = rows.filter(({ d }) =>
    (kind === "tutti" || d.kind === kind) &&
    (q === "" || d.text.toLowerCase().includes(q) || (d.reason ?? "").toLowerCase().includes(q) || d.technical.toLowerCase().includes(q)));
  const count = (k: AuditKind) => rows.filter(({ d }) => d.kind === k).length;
  const pill = (active: boolean) => cn(
    "min-h-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none", FOCUS,
    active ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="font-display text-xl font-semibold">Registro</h1>
        <Badge variant="outline">Anteprima · dati finti</Badge>
      </div>
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca nel registro…" aria-label="Cerca nel registro" className="min-h-11" />
      <ul className="flex flex-wrap gap-2" aria-label="Filtra per tipo">
        <li><button type="button" aria-pressed={kind === "tutti"} className={pill(kind === "tutti")} onClick={() => setKind("tutti")}>Tutti ({rows.length})</button></li>
        {KINDS.map((k) => (
          <li key={k}><button type="button" aria-pressed={kind === k} className={pill(kind === k)} onClick={() => setKind(k)}>{AUDIT_KIND_LABELS[k]} ({count(k)})</button></li>
        ))}
      </ul>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nessun evento trovato con questi filtri.</p>
      ) : (
        <Accordion key={`${kind}-${q}`} type="single" collapsible className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          {filtered.map(({ row, d }) => {
            const style = KIND_STYLE[d.kind];
            return (
              <AccordionItem key={row.id} value={row.id} className="rounded-xl border border-border bg-card px-3 data-[state=open]:shadow-sm">
                <AccordionTrigger className={cn("min-h-14 gap-3 rounded-md py-3 hover:no-underline", FOCUS)}>
                  <span className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", style.tone)}><style.icon className="h-4 w-4" aria-hidden /></span>
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold">{d.text}</span>
                      <span className="block text-xs font-normal text-muted-foreground">{when(row.createdAt)}</span>
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 text-sm">
                  {d.reason && <p><span className="text-muted-foreground">Motivo: </span>{d.reason}</p>}
                  {!d.translated && <p className="text-muted-foreground">Azione non ancora tradotta: è mostrato il suo nome tecnico.</p>}
                  {d.note && <p className="text-muted-foreground">{d.note}</p>}
                  <p className="text-xs text-muted-foreground">Tipo: {AUDIT_KIND_LABELS[d.kind]} · Nome tecnico: <span className="break-all font-mono">{d.technical}</span></p>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}
    </div>
  );
}
