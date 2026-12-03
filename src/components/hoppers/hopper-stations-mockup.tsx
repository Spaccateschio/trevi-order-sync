import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BellOff, BellRing, Lightbulb, Pencil, Plus, Send, Wifi, WifiOff, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  DEMO_USERS, STATION_ARTICLES, activeOf, articleOf, buildStationResponse, buzzerRings, confirmLine, connectionOf, initialStationState, lineHopper,
  markReady, moveInQueue, queueOf, releaseOrder, removeFromStation, saveStation, sendBlock, sendToStation, setHopperArticle, setStationActive,
  userName, type Outcome, type StationOrder, type StationState,
} from "@/lib/hopper-station-demo";
import { searchArticles, shortCustomerName } from "@/lib/hoppers";
import { cn } from "@/lib/utils";

const CARD = "rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4";
const CARD_TITLE = "font-display text-sm font-semibold sm:text-base";
const STAGE = {
  da_preparare: { label: "Da preparare", badge: "border-stage-todo/70 bg-stage-todo/20 text-foreground" },
  in_lavorazione: { label: "In lavorazione", badge: "border-stage-working/70 bg-stage-working/20 text-foreground" },
  pronto: { label: "Pronto", badge: "border-stage-ready/70 bg-stage-ready/20 text-foreground" },
} as const;
const stageOf = (o: StationOrder) => STAGE[o.ready ? "pronto" : o.takenBy ? "in_lavorazione" : "da_preparare"];

const FIELDS: [string, string, string][] = [
  ["postazione.id / .nome", "testo", "Postazione a cui appartiene la chiave. Sempre presente."],
  ["ordine", "oggetto oppure null", "null quando sulla postazione non c'è nessun ordine: la scheda spegne tutte le lampadine."],
  ["ordine.id", "testo (uuid)", "Identificativo dell'ordine."],
  ["ordine.numero", "testo", "Numero dell'ordine del cliente, es. ORD-2026-0412."],
  ["ordine.consegna", "testo AAAA-MM-GG oppure null", "Data di consegna scelta dal cliente. È il campo da mostrare sul display."],
  ["ordine.assegnazione", "testo", "Cambia a ogni nuovo arrivo sulla postazione: quando è diversa dall'ultima vista, la scheda fa suonare il buzzer."],
  ["ordine.inviato_alle", "testo data e ora (ISO)", "Momento di «Invia alle tramogge»."],
  ["cliente.ragione_sociale / .breve", "testo", "Nome completo e forma breve (20 caratteri) per il display."],
  ["righe[]", "elenco", "Tutte le righe dell'ordine, comprese quelle manuali."],
  ["righe[].codice / .descrizione", "testo oppure null", "Articolo del venditore."],
  ["righe[].quantita", "numero oppure null", "Quantità ordinata."],
  ["righe[].unita", "testo oppure null", "Unità della riga (kg, ct, pz…)."],
  ["righe[].nota", "testo oppure null", "Nota del cliente, mai interpretata."],
  ["righe[].tramoggia", "oggetto { codice_scheda, nome } oppure null", "Tramoggia da accendere; null = riga manuale."],
  ["righe[].manuale", "testo oppure null", "Motivo per cui la riga si prepara a mano."],
  ["righe[].da_preparare", "vero/falso", "Lampadina accesa solo se tramoggia presente e da_preparare vero."],
  ["riepilogo.tramogge_da_preparare", "numero", "Lampadine ancora accese."],
  ["riepilogo.manuali_da_preparare", "numero", "Righe a mano ancora da fare (solo display)."],
  ["riepilogo.in_coda", "numero", "Ordini in attesa sulla postazione."],
];

const STATES: [string, string][] = [
  ["Nessun ordine inviato alla postazione", "ordine null, righe vuote: lampadine spente, buzzer fermo."],
  ["Nuovo ordine attivo", "ordine con una nuova «assegnazione»: buzzer una volta, lampadine delle righe con tramoggia e da_preparare vero."],
  ["Rilettura dello stesso ordine", "stessa «assegnazione»: il buzzer non riparte, si aggiornano solo le lampadine."],
  ["Articolo confermato in Preparazione", "quella riga passa a da_preparare falso: la sua lampadina si spegne alla lettura successiva."],
  ["Articoli su tramoggia finiti", "la postazione si libera: arriva l'ordine successivo in coda, oppure ordine null."],
  ["Ordine «Pronto», rilasciato o tolto", "l'ordine lascia la postazione: come sopra."],
  ["Chiave errata o revocata", "risposta 401 con { errore }: la scheda spegne tutto."],
];

const formatDate = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "senza data");

function Lamp({ code, lit }: { code: string; lit: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium", lit ? "border-primary/50 bg-primary/15 text-foreground" : "border-border bg-muted text-muted-foreground")}>
      <Lightbulb className={cn("size-3.5", lit ? "fill-primary text-primary" : "")} aria-hidden />
      {code}
      <span className="sr-only">{lit ? "accesa" : "spenta"}</span>
    </span>
  );
}

export function HopperStationsMockup() {
  const [state, setState] = useState<StationState>(initialStationState);
  const [userId, setUserId] = useState("u1");
  const [target, setTarget] = useState<Record<string, string>>({});
  const [announced, setAnnounced] = useState<Record<string, string>>({});
  const [shown, setShown] = useState("s1");
  const [stationDraft, setStationDraft] = useState<{ id: string | null; name: string } | null>(null);
  const [hopperDraft, setHopperDraft] = useState<{ stationId: string; boardCode: string; articleCode: string; query: string } | null>(null);

  const user = DEMO_USERS.find((u) => u.id === userId) ?? DEMO_USERS[0]!;
  const activeStations = state.stations.filter((s) => s.active);
  const shownStation = state.stations.find((s) => s.id === shown) ?? state.stations[0]!;
  const response = useMemo(() => buildStationResponse(state, shownStation.id), [state, shownStation.id]);
  const ringing = buzzerRings(announced[shownStation.id] ?? null, response);

  function apply(out: Outcome, message?: string) {
    if (out.error) toast.error(out.error);
    else {
      setState(out.state);
      if (message) toast.success(message);
    }
    return !out.error;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        <strong className="text-foreground">Anteprima con dati finti.</strong> Postazioni, ordini e clienti sono inventati: nulla viene salvato, la scheda vera e la
        pagina Preparazione continuano a funzionare come oggi.
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="prova-utente" className="text-xs">Prova come</Label>
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger id="prova-utente" className="bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DEMO_USERS.map((u) => <SelectItem key={u.id} value={u.id}>{u.name} · {u.admin ? "amministratore" : "preparatore"}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-background p-2 text-foreground">
            <span className="min-w-0 text-sm">Libera la postazione quando gli articoli su tramoggia sono finiti <span className="text-muted-foreground">(l'ordine non diventa «Pronto»)</span></span>
            <Switch checked={state.autoRelease} onCheckedChange={(autoRelease) => apply({ state: { ...state, autoRelease }, error: null })} aria-label="Liberazione automatica della postazione" />
          </label>
        </div>
      </div>

      <section className={CARD} aria-labelledby="postazioni-titolo">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 id="postazioni-titolo" className={CARD_TITLE}>Postazioni</h2>
          <Button size="sm" onClick={() => setStationDraft({ id: null, name: "" })}><Plus className="size-4" /> Nuova postazione</Button>
        </div>
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {state.stations.map((s) => {
            const connection = connectionOf(s);
            const active = activeOf(state, s.id);
            const activeOrder = active ? state.orders.find((o) => o.id === active.orderId) : undefined;
            return (
              <li key={s.id} className="rounded-lg border border-border p-3" data-testid={`postazione-${s.id}`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {connection.online ? <Wifi className="size-3.5 text-stage-ready" aria-hidden /> : <WifiOff className="size-3.5" aria-hidden />}
                      <span>{connection.online ? "Collegata" : "Non collegata"} · {connection.label}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button size="icon" variant="ghost" aria-label={`Rinomina ${s.name}`} onClick={() => setStationDraft({ id: s.id, name: s.name })}><Pencil className="size-4" /></Button>
                    <Switch checked={s.active} onCheckedChange={(on) => apply(setStationActive(state, s.id, on))} aria-label={`${s.name} attiva`} />
                  </div>
                </div>
                <p className="mt-2 text-sm">
                  {!s.active ? <span className="text-muted-foreground">Disattivata: non riceve ordini.</span>
                    : activeOrder ? <>Ordine attivo: <strong>{activeOrder.number}</strong> · {shortCustomerName(activeOrder.legalName)} · {userName(activeOrder.takenBy)}</>
                    : <span className="text-muted-foreground">Libera.</span>}
                  {s.active ? <span className="text-muted-foreground"> In coda: {queueOf(state, s.id).length}.</span> : null}
                </p>
                <ul className="mt-2 divide-y divide-border border-t border-border">
                  {s.hoppers.map((h) => (
                    <li key={h.boardCode} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-1.5 text-sm">
                      <Lamp code={h.boardCode} lit={false} />
                      <span className="min-w-0 truncate"><span className="font-mono text-xs text-muted-foreground">{h.articleCode}</span> {articleOf(h.articleCode)?.description}</span>
                      <Button size="sm" variant="ghost" onClick={() => setHopperDraft({ stationId: s.id, boardCode: h.boardCode, articleCode: h.articleCode, query: "" })}>Cambia articolo</Button>
                    </li>
                  ))}
                  {s.hoppers.length === 0 ? <li className="py-2 text-sm text-muted-foreground">Nessuna tramoggia: nella versione reale si aggiungono come oggi.</li> : null}
                </ul>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Ogni postazione avrà la sua chiave e le sue tramogge. «Collegata» = la scheda ha letto negli ultimi 30 secondi.</p>
      </section>

      <section className={CARD} aria-labelledby="preparazione-titolo">
        <h2 id="preparazione-titolo" className={CARD_TITLE}>Preparazione: pulsante «Invia alle tramogge»</h2>
        <p className="mt-1 text-sm text-muted-foreground">Finché l'ordine non viene inviato a una postazione, nessuna lampadina e nessun suono.</p>
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {state.orders.map((o) => {
            const assignment = state.assignments.find((a) => a.orderId === o.id);
            const stationId = assignment?.stationId ?? target[o.id] ?? activeStations[0]?.id ?? "";
            const station = state.stations.find((s) => s.id === stationId);
            const block = station ? sendBlock(state, o, station, user) : "Nessuna postazione attiva.";
            const busy = station ? activeOf(state, station.id) : null;
            const busyOrder = busy ? state.orders.find((x) => x.id === busy.orderId) : undefined;
            const position = assignment && !assignment.active ? queueOf(state, assignment.stationId).findIndex((a) => a.id === assignment.id) + 1 : 0;
            const mine = o.takenBy === user.id && !o.ready;
            const stage = stageOf(o);
            return (
              <li key={o.id} className="rounded-lg border border-border p-3" data-testid={`ordine-${o.id}`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{shortCustomerName(o.legalName)}</p>
                    <p className="text-xs text-muted-foreground">{o.number} · consegna {formatDate(o.deliveryDate)} · {o.takenBy ? `preso da ${userName(o.takenBy)}` : "non preso"}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant="outline" className={stage.badge}>{stage.label}</Badge>
                    {o.daneaExported ? <Badge variant="secondary">Scaricato da Danea</Badge> : null}
                  </div>
                </div>
                <ul className="mt-2 divide-y divide-border border-y border-border">
                  {o.lines.map((l) => {
                    const { hopper } = lineHopper(l, station);
                    return (
                      <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1.5 text-sm">
                        <span className={cn("min-w-0", l.done ? "text-muted-foreground line-through" : "")}>
                          {articleOf(l.code)?.description} · {l.quantity} {l.unit}{l.note ? ` · ${l.note}` : ""}{" "}
                          {hopper ? <Lamp code={hopper.boardCode} lit={Boolean(assignment?.active) && !l.done} /> : <span className="text-xs text-muted-foreground">a mano</span>}
                        </span>
                        {l.done ? <span className="text-xs text-muted-foreground">Confermato</span>
                          : mine ? <Button size="sm" variant="outline" onClick={() => apply(confirmLine(state, o.id, l.id, user))}>Conferma</Button> : null}
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-2 space-y-2">
                  {assignment ? (
                    <p role="status" className="border-l-2 border-stage-working pl-3 text-sm">
                      {assignment.active ? `Sulle tramogge di ${station?.name}` : `In coda su ${station?.name}, posizione ${position}`} · inviato da {userName(assignment.sentBy)}
                    </p>
                  ) : block ? (
                    <p className="text-sm text-muted-foreground">{block}</p>
                  ) : busyOrder ? (
                    <p className="text-sm text-muted-foreground">{station?.name} occupata da {busyOrder.number} ({userName(busyOrder.takenBy)}): l'ordine va in coda.</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    {!assignment && !block && activeStations.length > 1 ? (
                      <Select value={stationId} onValueChange={(value) => setTarget((t) => ({ ...t, [o.id]: value }))}>
                        <SelectTrigger className="h-9 w-auto min-w-36" aria-label="Postazione"><SelectValue /></SelectTrigger>
                        <SelectContent>{activeStations.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                      </Select>
                    ) : null}
                    {!assignment && !block ? (
                      <Button size="sm" onClick={() => apply(sendToStation(state, o.id, stationId, user, new Date().toISOString()), busy ? "Ordine messo in coda" : "Ordine inviato alle tramogge")}>
                        <Send className="size-4" /> {busy ? "Metti in coda" : "Invia alle tramogge"}
                      </Button>
                    ) : null}
                    {assignment && (user.admin || assignment.sentBy === user.id) ? (
                      <Button size="sm" variant="outline" onClick={() => apply(removeFromStation(state, assignment.id, user), "Ordine tolto dalle tramogge")}>
                        {assignment.active ? "Togli dalle tramogge" : "Togli dalla coda"}
                      </Button>
                    ) : null}
                    {mine ? <Button size="sm" variant="outline" onClick={() => apply(markReady(state, o.id, user), "Ordine pronto")}>Pronto</Button> : null}
                    {o.takenBy && !o.ready && (mine || user.admin) ? <Button size="sm" variant="ghost" onClick={() => apply(releaseOrder(state, o.id, user), "Ordine rilasciato")}>Rilascia</Button> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={CARD} aria-labelledby="coda-titolo">
        <h2 id="coda-titolo" className={CARD_TITLE}>Coda delle postazioni</h2>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {activeStations.map((s) => {
            const rows = [activeOf(state, s.id), ...queueOf(state, s.id)].filter((a) => a !== null);
            const queueLength = queueOf(state, s.id).length;
            return (
              <div key={s.id} className="rounded-lg border border-border p-3" data-testid={`coda-${s.id}`}>
                <p className="font-semibold">{s.name}</p>
                {rows.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Nessun ordine.</p> : null}
                <ol className="mt-1 divide-y divide-border">
                  {rows.map((a) => {
                    const order = state.orders.find((o) => o.id === a.orderId);
                    const position = a.active ? 0 : queueOf(state, s.id).findIndex((q) => q.id === a.id) + 1;
                    return (
                      <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-2 text-sm">
                        <Badge variant={a.active ? "default" : "secondary"}>{a.active ? "Attivo" : `${position}°`}</Badge>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{order ? shortCustomerName(order.legalName) : ""}</span>
                          <span className="block truncate text-xs text-muted-foreground">{order?.number} · {userName(a.sentBy)}</span>
                        </span>
                        <span className="flex shrink-0 items-center">
                          {user.admin && !a.active ? (
                            <>
                              <Button size="icon" variant="ghost" disabled={position === 1} aria-label={`Sposta su ${order?.number}`} onClick={() => apply(moveInQueue(state, a.id, -1, user))}><ArrowUp className="size-4" /></Button>
                              <Button size="icon" variant="ghost" disabled={position === queueLength} aria-label={`Sposta giù ${order?.number}`} onClick={() => apply(moveInQueue(state, a.id, 1, user))}><ArrowDown className="size-4" /></Button>
                            </>
                          ) : null}
                          {user.admin || a.sentBy === user.id ? (
                            <Button size="icon" variant="ghost" aria-label={`Togli ${order?.number}`} onClick={() => apply(removeFromStation(state, a.id, user), "Ordine tolto")}><X className="size-4" /></Button>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Priorità (frecce) solo per l'amministratore; l'ordine attivo non viene mai sovrascritto. Prova come «Andrea» per vedere i comandi.</p>
      </section>

      <section className={CARD} aria-labelledby="scheda-titolo">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 id="scheda-titolo" className={CARD_TITLE}>Cosa vede la scheda Arduino</h2>
          <Select value={shownStation.id} onValueChange={setShown}>
            <SelectTrigger className="h-9 w-auto min-w-36" aria-label="Postazione mostrata"><SelectValue /></SelectTrigger>
            <SelectContent>{state.stations.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div>
            <div className="rounded-lg bg-foreground p-3 font-mono text-sm text-background" data-testid="display">
              {response.ordine && response.cliente ? (
                <>
                  <p className="font-semibold">{response.cliente.breve}</p>
                  <p className="text-xs opacity-80">{response.ordine.numero} · consegna {formatDate(response.ordine.consegna)}</p>
                  <ul className="mt-2 space-y-1">
                    {response.righe.map((r, i) => (
                      <li key={i} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2", r.da_preparare ? "" : "line-through opacity-60")}>
                        <Lightbulb className={cn("size-4", r.tramoggia && r.da_preparare ? "fill-primary text-primary" : "opacity-30")} aria-hidden />
                        <span className="min-w-0 truncate">{r.tramoggia ? `${r.tramoggia.codice_scheda} ` : "MAN "}{r.descrizione}</span>
                        <span>{r.quantita} {r.unita}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs opacity-80">In coda: {response.riepilogo.in_coda}</p>
                </>
              ) : (
                <p>{response.messaggio}. Lampadine spente.</p>
              )}
            </div>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <p role="status" className={cn("flex items-center gap-2 text-sm", ringing ? "font-semibold text-destructive" : "text-muted-foreground")}>
                {ringing ? <BellRing className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
                {ringing ? "Buzzer: suona (nuovo ordine)" : "Buzzer: fermo"}
              </p>
              <Button size="sm" variant="outline" disabled={!ringing} onClick={() => response.ordine && setAnnounced((a) => ({ ...a, [shownStation.id]: response.ordine.assegnazione }))}>
                Pulsante fisico
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Il pulsante silenzia solo il buzzer: non conferma articoli e non cambia l'ordine. Il buzzer riparte soltanto con un nuovo ordine.</p>
          </div>
          <div className="min-w-0">
            <Label className="text-xs text-muted-foreground">Risposta della porta per questa postazione (proposta)</Label>
            <pre className="mt-1 max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs" data-testid="risposta">{JSON.stringify(response, null, 2)}</pre>
          </div>
        </div>

        <h3 className="mt-4 text-sm font-semibold">Campi della risposta</h3>
        <ul className="mt-1 divide-y divide-border text-sm">
          {FIELDS.map(([field, type, meaning]) => (
            <li key={field} className="grid gap-x-3 py-1.5 sm:grid-cols-[14rem_12rem_minmax(0,1fr)]">
              <code className="break-all text-xs">{field}</code>
              <span className="text-xs text-muted-foreground">{type}</span>
              <span className="min-w-0">{meaning}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-semibold">Comportamento nei diversi stati</h3>
        <ul className="mt-1 divide-y divide-border text-sm">
          {STATES.map(([when, what]) => (
            <li key={when} className="grid gap-x-3 py-1.5 sm:grid-cols-[14rem_minmax(0,1fr)]">
              <span className="font-medium">{when}</span>
              <span className="min-w-0 text-muted-foreground">{what}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">I campi di oggi restano identici; si aggiungono postazione, assegnazione, inviato_alle, da_preparare e riepilogo. Mai prezzi né dati interni.</p>
      </section>

      <Dialog open={stationDraft !== null} onOpenChange={(open) => (open ? null : setStationDraft(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{stationDraft?.id ? "Rinomina postazione" : "Nuova postazione"}</DialogTitle>
            <DialogDescription>Una postazione è una scheda Arduino con le sue tramogge.</DialogDescription>
          </DialogHeader>
          {stationDraft ? (
            <div className="space-y-1">
              <Label htmlFor="postazione-nome">Nome</Label>
              <Input id="postazione-nome" value={stationDraft.name} maxLength={40} onChange={(e) => setStationDraft({ ...stationDraft, name: e.target.value })} />
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setStationDraft(null)}>Annulla</Button>
            <Button onClick={() => stationDraft && apply(saveStation(state, stationDraft.id, stationDraft.name)) && setStationDraft(null)}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={hopperDraft !== null} onOpenChange={(open) => (open ? null : setHopperDraft(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Articolo della tramoggia {hopperDraft?.boardCode}</DialogTitle>
            <DialogDescription>Cerca per codice o descrizione. Nella versione reale: gli articoli della tua pagina Prodotti.</DialogDescription>
          </DialogHeader>
          {hopperDraft ? (
            <div className="space-y-2">
              <Input autoFocus value={hopperDraft.query} placeholder="Codice o descrizione" aria-label="Cerca articolo" onChange={(e) => setHopperDraft({ ...hopperDraft, query: e.target.value })} />
              <ul role="listbox" aria-label="Articoli" className="max-h-56 overflow-y-auto overscroll-contain rounded-md border border-border p-1">
                {searchArticles(STATION_ARTICLES, hopperDraft.query).map((a) => (
                  <li key={a.code} role="option" aria-selected={a.code === hopperDraft.articleCode}>
                    <button
                      type="button"
                      className={cn("grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground", a.code === hopperDraft.articleCode ? "bg-accent text-accent-foreground" : "")}
                      onClick={() => setHopperDraft({ ...hopperDraft, articleCode: a.code })}
                    >
                      <span className="font-mono text-xs">{a.code}</span>
                      <span className="min-w-0 truncate">{a.description}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setHopperDraft(null)}>Annulla</Button>
            <Button onClick={() => hopperDraft && apply(setHopperArticle(state, hopperDraft.stationId, hopperDraft.boardCode, hopperDraft.articleCode), "Articolo aggiornato") && setHopperDraft(null)}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
