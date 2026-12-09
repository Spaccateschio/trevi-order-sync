import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, ArrowRight, Building2, CheckCheck, CheckCircle2, ClipboardList, KeyRound, LifeBuoy, Lock, RefreshCw, Send } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  failedSyncCompanies, openTickets, TICKET_STATUS_LABEL, unreadAlerts,
  type DaneaAuthFailure, type DaneaIssue, type DaneaRun, type IncassiArrival, type PlatformAlert, type PreviewView, type SupportTicket, type TicketStatus,
} from "./platform-home-demo-data";

/** Schermate dell'anteprima per avvisi, assistenza e sincronizzazione: solo stato in memoria, nessuna lettura o scrittura. */

const ALERT_ICONS: Record<PlatformAlert["kind"], typeof LifeBuoy> = { vendo: ClipboardList, azienda: Building2, sincronizzazione: RefreshCw, assistenza: LifeBuoy };
const CARD = "rounded-xl border border-border bg-card p-4";

function Source({ show, children }: { show: boolean; children: string }) {
  if (!show) return null;
  return <p className="mt-2 rounded-md border border-dashed border-border bg-muted/60 px-2 py-1 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold">Dato reale: </span>{children}</p>;
}

function ViewHeader({ title, sub, onBack, children }: { title: string; sub: string; onBack: () => void; children?: ReactNode }) {
  return (
    <div>
      <Button variant="ghost" className="-ml-3 min-h-11 text-base" onClick={onBack}><ArrowLeft aria-hidden />Torna al Pannello</Button>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold text-foreground">{title}</h2>
          <p className="text-base text-muted-foreground">{sub}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export function AlertsView({ alerts, showSources, onBack, onRead, onOpenView }: {
  alerts: PlatformAlert[]; showSources: boolean; onBack: () => void; onRead: (ids: string[]) => void; onOpenView: (view: PreviewView) => void;
}) {
  const unread = unreadAlerts(alerts);
  return (
    <section className="space-y-3" aria-label="Avvisi della piattaforma">
      <ViewHeader title="Avvisi" sub={unread.length === 0 ? "Nessun avviso da leggere." : `${unread.length} da leggere`} onBack={onBack}>
        {unread.length > 0 && <Button variant="outline" className="min-h-11" onClick={() => onRead(unread.map((alert) => alert.id))}><CheckCheck aria-hidden />Segna tutti letti</Button>}
      </ViewHeader>
      <ul className="space-y-2">
        {alerts.map((alert) => {
          const Icon = ALERT_ICONS[alert.kind];
          const openClass = "min-h-11 w-full sm:w-auto";
          return (
            <li key={alert.id} className={cn("rounded-xl border p-3", alert.read ? "border-border bg-card" : "border-accent/50 bg-accent/15")}>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sidebar text-sidebar-primary"><Icon className="h-5 w-5" aria-hidden /></span>
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-6 text-foreground">{alert.title}{!alert.read && <span className="ml-2 inline-block h-2.5 w-2.5 rounded-full bg-destructive align-middle"><span className="sr-only">non letto</span></span>}</p>
                  <p className="break-words text-base text-foreground">{alert.body}</p>
                  <p className="text-sm text-muted-foreground">{alert.when}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:justify-end">
                {!alert.read && <Button variant="ghost" className={openClass} onClick={() => onRead([alert.id])}>Segna letto</Button>}
                {alert.view ? (
                  <Button className={openClass} onClick={() => { onRead([alert.id]); onOpenView(alert.view ?? "pannello"); }}>Apri<ArrowRight aria-hidden /></Button>
                ) : alert.to ? (
                  <Button asChild className={openClass}><Link to={alert.to}>Apri<ArrowRight aria-hidden /></Link></Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <Source show={showSources}>Da creare: archivio degli avvisi della piattaforma (tipo, titolo, testo, pagina da aprire, riferimento, data) e archivio dei «letti» per persona. Nascono da soli quando arriva una richiesta Vendo (company_sell_requests), si registra un'azienda (companies), fallisce un invio Danea (danea_sync_runs) o arriva una richiesta di assistenza. «Letto» non cambia la richiesta.</Source>
    </section>
  );
}

function TicketBadge({ status }: { status: TicketStatus }) {
  return <Badge variant={status === "aperta" ? "destructive" : status === "in_lavorazione" ? "default" : "outline"} className="shrink-0">{TICKET_STATUS_LABEL[status]}</Badge>;
}

export function SupportView({ tickets, showSources, onBack, onReply, onStatus }: {
  tickets: SupportTicket[]; showSources: boolean; onBack: () => void; onReply: (id: string, text: string) => void; onStatus: (id: string, status: TicketStatus) => void;
}) {
  const [selectedId, setSelectedId] = useState(tickets[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;
  const open = openTickets(tickets).length;
  return (
    <section className="space-y-3" aria-label="Assistenza">
      <ViewHeader title="Assistenza" sub={open === 0 ? "Nessuna richiesta aperta." : `${open} richieste da seguire`} onBack={onBack} />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ul className="space-y-2">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <button type="button" onClick={() => { setSelectedId(ticket.id); setDraft(""); }} aria-pressed={ticket.id === selectedId}
                className={cn("grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-xl border p-3 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", ticket.id === selectedId ? "border-accent bg-accent/15" : "border-border bg-card hover:bg-muted")}>
                <span className="min-w-0">
                  <span className="block break-words text-base font-semibold leading-6 text-foreground">{ticket.subject}</span>
                  <span className="block text-sm text-muted-foreground">{ticket.company} · {ticket.author} · {ticket.openedAt}</span>
                </span>
                <TicketBadge status={ticket.status} />
              </button>
            </li>
          ))}
        </ul>
        {selected && (
          <div className={CARD}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <h3 className="break-words font-display text-xl font-bold text-foreground">{selected.subject}</h3>
              <TicketBadge status={selected.status} />
            </div>
            <p className="text-sm text-muted-foreground">{selected.company} · aperta da {selected.author}, {selected.openedAt}</p>
            <ol className="mt-3 space-y-2">
              {selected.messages.map((message) => (
                <li key={message.id} className={cn("rounded-lg p-3", message.from === "team" ? "ml-6 bg-sidebar text-sidebar-foreground" : "mr-6 bg-muted text-foreground")}>
                  <p className="text-sm font-semibold">{message.who}{message.from === "team" && " · team"} <span className="font-normal opacity-75">· {message.when}</span></p>
                  <p className="break-words text-base leading-6">{message.text}</p>
                </li>
              ))}
            </ol>
            {selected.status === "chiusa" ? (
              <Button variant="outline" className="mt-3 min-h-11 w-full sm:w-auto" onClick={() => onStatus(selected.id, "in_lavorazione")}>Riapri</Button>
            ) : (
              <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); if (draft.trim()) { onReply(selected.id, draft.trim()); setDraft(""); } }}>
                <Label htmlFor="mock-reply" className="text-base">Risposta</Label>
                <Textarea id="mock-reply" value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} className="text-base" placeholder="Scrivi la risposta all'azienda" />
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => onStatus(selected.id, "chiusa")}>Chiudi richiesta</Button>
                  <Button type="submit" className="min-h-11" disabled={!draft.trim()}><Send aria-hidden />Invia risposta</Button>
                </div>
              </form>
            )}
            <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Il team vede solo ciò che l'azienda ha scritto qui: nessun accesso in scrittura ai suoi dati.</p>
          </div>
        )}
      </div>
      <Source show={showSources}>Da creare: archivio richieste (azienda, chi l'ha aperta, oggetto, stato aperta / in lavorazione / chiusa, date) e archivio messaggi (richiesta, autore, lato azienda o team, testo, data). Aperta dagli utenti dell'azienda dall'Hub; il team risponde solo con il permesso «assistenza» in modifica; ogni risposta e cambio di stato va nel registro attività.</Source>
    </section>
  );
}

function Outcome({ outcome }: { outcome: DaneaRun["outcome"] }) {
  if (outcome === "fallito") return <Badge variant="destructive" className="shrink-0"><AlertTriangle aria-hidden />Fallito</Badge>;
  if (outcome === "in_corso") return <Badge variant="secondary" className="shrink-0">In corso</Badge>;
  return <Badge variant="outline" className="shrink-0"><CheckCircle2 aria-hidden />Completato</Badge>;
}

export function SyncView({ sync, showSources, onBack }: {
  sync: { daneaRuns: DaneaRun[]; daneaIssues: DaneaIssue[]; authFailures: DaneaAuthFailure[]; incassi: IncassiArrival[] }; showSources: boolean; onBack: () => void;
}) {
  const failed = failedSyncCompanies(sync.daneaRuns);
  return (
    <section className="space-y-4" aria-label="Problemi di sincronizzazione">
      <ViewHeader title="Sincronizzazione" sub={failed.length === 0 ? "Nessun problema aperto con Danea." : `${failed.length} azienda con l'ultimo invio Danea non riuscito`} onBack={onBack} />

      <div className={CARD}>
        <h3 className="font-display text-xl font-bold text-foreground">Danea · ultimi invii</h3>
        <ul className="mt-2 divide-y divide-border">
          {sync.daneaRuns.map((run) => (
            <li key={run.id} className="py-2.5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <p className="min-w-0 break-words text-base font-semibold text-foreground">{run.company}</p>
                <Outcome outcome={run.outcome} />
              </div>
              <p className="text-sm text-muted-foreground">{run.when} · {run.source === "postazione" ? "dalla postazione" : "caricamento a mano"}{run.issues > 0 && ` · ${run.issues} righe con avvisi`}</p>
              {run.error && <p className="mt-1 break-words text-base font-semibold text-destructive">{run.error}</p>}
            </li>
          ))}
        </ul>
        <Source show={showSources}>Esiste: danea_sync_runs (company_id → companies, outcome in_corso / completato / fallito, error_message, started_at, finished_at, source, received_count…). Il numero in «Da fare ora» conta le aziende il cui ultimo invio è «fallito».</Source>
      </div>

      <div className={CARD}>
        <h3 className="font-display text-xl font-bold text-foreground">Danea · righe con avvisi</h3>
        <ul className="mt-2 divide-y divide-border">
          {sync.daneaIssues.map((issue) => (
            <li key={issue.id} className="py-2.5">
              <p className="break-words text-base font-semibold text-foreground">{issue.company}</p>
              <p className="break-words text-base text-foreground">{issue.reason}</p>
              <p className="text-sm text-muted-foreground">Codice {issue.productCode ?? "—"} · campo {issue.field ?? "—"}</p>
            </li>
          ))}
        </ul>
        <Source show={showSources}>Esiste: danea_sync_issues (sync_run_id → danea_sync_runs, company_id, product_code, field_name, reason). Si mostrano solo quelle dell'ultimo invio di ogni azienda.</Source>
      </div>

      <div className={CARD}>
        <h3 className="flex items-center gap-2 font-display text-xl font-bold text-foreground"><KeyRound className="h-5 w-5" aria-hidden />Danea · accessi rifiutati</h3>
        <ul className="mt-2 divide-y divide-border">
          {sync.authFailures.map((failure) => (
            <li key={failure.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2.5">
              <div className="min-w-0">
                <p className="break-words text-base font-semibold text-foreground">{failure.reason}</p>
                <p className="break-words text-sm text-muted-foreground">Nome usato: {failure.username ?? "non indicato"}{failure.hint && ` · ${failure.hint}`}</p>
              </div>
              <p className="shrink-0 text-sm text-muted-foreground">{failure.when}</p>
            </li>
          ))}
        </ul>
        <Source show={showSources}>Esiste: danea_auth_failures (attempted_username, reason, remote_hint, created_at). Non ha il riferimento all'azienda: si può mostrare l'elenco, non dire con certezza di chi è il tentativo. Non entra nel numero.</Source>
      </div>

      <div className={CARD}>
        <h3 className="font-display text-xl font-bold text-foreground">Incassi · ultimi arrivi</h3>
        <ul className="mt-2 divide-y divide-border">
          {sync.incassi.map((row) => (
            <li key={row.id} className="py-2.5">
              <p className="break-words text-base font-semibold text-foreground">{row.company}</p>
              <p className="text-sm text-muted-foreground">Ultimo documento: {row.lastDocument} · ultimo aggiornamento saldi: {row.lastVersion}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-muted p-3 text-base text-foreground"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />Per Incassi si vede solo quando è arrivato l'ultimo dato. Gli invii rifiutati o mai arrivati non sono registrati, quindi qui non possono comparire.</p>
        <Source show={showSources}>Esiste: il più recente hub_contab_documenti.updated_at e hub_contab_versioni.applied_at per azienda venditrice (seller_company_id). Manca un registro degli errori e dei rifiuti: da creare, se lo vuoi, in un passo separato.</Source>
      </div>
    </section>
  );
}
