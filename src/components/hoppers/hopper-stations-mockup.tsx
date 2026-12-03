import { useMemo, useState } from "react";
import { ArrowLeft, BellOff, BellRing, Lightbulb, Pencil, Plus, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  DEMO_USERS, HEARTBEAT_SECONDS, SESSION_TIMEOUT_SECONDS, STATION_ARTICLES, adminFreeStation, advanceTime, articleOf, buildStationResponse,
  buzzerRings, chooseStation, confirmLine, connectionOf, deviceOf, enterOrder, exitOrder, initialStationState, leaveStation, lineHopper, markReady,
  orderBlock, releaseOrder, saveStation, sessionOfStation, sessionOfUser, setDeviceOnline, setHopperArticle, setStationActive, userName,
  type Outcome, type StationOrder, type StationState,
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
  ["postazione.preparatore", "testo oppure null", "Nome di chi ha scelto la postazione; null se è libera."],
  ["ordine", "oggetto oppure null", "null quando nessun ordine è aperto sullo schermo del preparatore: la scheda spegne tutto e resta in attesa."],
  ["ordine.id", "testo (uuid)", "Identificativo dell'ordine."],
  ["ordine.numero", "testo", "Numero dell'ordine del cliente, es. ORD-2026-0412."],
  ["ordine.consegna", "testo AAAA-MM-GG oppure null", "Data di consegna scelta dal cliente. È il campo da mostrare sul display."],
  ["ordine.assegnazione", "testo", "Cambia a ogni nuovo arrivo, anche a un rientro nello stesso ordine: quando è diversa dall'ultima vista, la scheda fa suonare il buzzer."],
  ["ordine.aperto_alle", "testo data e ora (ISO)", "Momento in cui il preparatore è entrato nell'ordine."],
  ["cliente.ragione_sociale / .breve", "testo", "Nome completo e forma breve (20 caratteri) per il display."],
  ["righe[]", "elenco", "Tutte le righe dell'ordine, comprese quelle manuali."],
  ["righe[].codice / .descrizione", "testo oppure null", "Articolo del venditore."],
  ["righe[].quantita", "numero oppure null", "Quantità ordinata."],
  ["righe[].unita", "testo oppure null", "Unità della riga (kg, ct, pz…)."],
  ["righe[].nota", "testo oppure null", "Nota del cliente, mai interpretata."],
  ["righe[].tramoggia", "oggetto { codice_scheda, nome } oppure null", "Tramoggia della riga; null = riga manuale."],
  ["righe[].manuale", "testo oppure null", "Motivo per cui la riga si prepara a mano."],
  ["righe[].da_preparare", "vero/falso", "Falso quando l'articolo è stato confermato in Preparazione."],
  ["tramogge[]", "elenco { codice_scheda, nome, accesa }", "Tutte le tramogge della postazione. «accesa» è già calcolata: vera finché resta almeno una riga da preparare su quella tramoggia."],
  ["riepilogo.tramogge_da_preparare", "numero", "Righe su tramoggia ancora da fare."],
  ["riepilogo.manuali_da_preparare", "numero", "Righe a mano ancora da fare (solo display)."],
];

const STATES: [string, string][] = [
  ["Postazione libera o preparatore sulla lista", "ordine null: lampadine spente, buzzer fermo, display «In attesa di un ordine»."],
  ["Il preparatore entra in un ordine", "ordine con una nuova «assegnazione»: buzzer una volta, lampadine come in tramogge[].accesa."],
  ["Rilettura dello stesso ordine", "stessa «assegnazione»: il buzzer non riparte, si aggiornano solo le lampadine."],
  ["Articolo confermato in Preparazione", "la riga passa a da_preparare falso; la lampadina si spegne solo se sulla tramoggia non restano altre righe."],
  ["Il preparatore torna alla lista", "ordine null: tutto spento. La postazione resta sua."],
  ["Rientro nello stesso ordine", "nuova «assegnazione» con le righe aggiornate: il buzzer suona di nuovo."],
  ["Articoli su tramoggia finiti, «Pronto» o rilascio", "ordine null: la scheda torna in attesa."],
  ["Nessun segnale dal telefono per 2 minuti", "la postazione si libera da sola: ordine null, preparatore null."],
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
  const [announced, setAnnounced] = useState<Record<string, string>>({});
  const [shown, setShown] = useState("s1");
  const [stationDraft, setStationDraft] = useState<{ id: string | null; name: string } | null>(null);
  const [hopperDraft, setHopperDraft] = useState<{ stationId: string; boardCode: string; articleCode: string; query: string } | null>(null);

  const user = DEMO_USERS.find((u) => u.id === userId) ?? DEMO_USERS[0]!;
  const device = deviceOf(state, user.id);
  const mySession = sessionOfUser(state, user.id);
  const myStation = state.stations.find((s) => s.id === mySession?.stationId);
  const openOrder = state.orders.find((o) => o.id === device.openOrderId);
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
  function pickStation(stationId: string) {
    if (apply(chooseStation(state, stationId, user))) setShown(stationId);
  }

  const onStation = Boolean(openOrder && mySession?.orderId === openOrder.id);
  const openMine = Boolean(openOrder && openOrder.takenBy === user.id && !openOrder.ready);
  const openMessage = !openOrder ? null
    : onStation ? `Sulle tramogge di ${myStation?.name}.`
    : myStation ? orderBlock(openOrder, myStation, user.id)
    : device.stationId ? "Collegamento con la postazione perso."
    : "Nessuna postazione scelta: l'ordine si prepara senza tramogge.";

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        <strong className="text-foreground">Anteprima con dati finti.</strong> Postazioni, ordini e clienti sono inventati: nulla viene salvato, la scheda vera e la
        pagina Preparazione continuano a funzionare come oggi.
        <div className="mt-3 max-w-sm space-y-1">
          <Label htmlFor="prova-utente" className="text-xs">Prova come (ogni persona ha il suo dispositivo)</Label>
          <Select value={userId} onValueChange={setUserId}>
            <SelectTrigger id="prova-utente" className="bg-background"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DEMO_USERS.map((u) => <SelectItem key={u.id} value={u.id}>{u.name} · {u.admin ? "amministratore" : "preparatore"}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <section className={CARD} aria-labelledby="dispositivo-titolo">
        <h2 id="dispositivo-titolo" className={CARD_TITLE}>Il dispositivo di {user.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Scegli la postazione una volta, a inizio lavoro: resta tua finché non la lasci. Non è un'assegnazione fissa.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Postazione">
          {state.stations.filter((s) => s.active).map((s) => {
            const holder = sessionOfStation(state, s.id);
            const mine = holder?.userId === user.id;
            const busy = Boolean(holder) && !mine;
            return (
              <Button key={s.id} size="sm" variant={mine ? "default" : "outline"} disabled={busy} aria-pressed={mine} onClick={() => pickStation(s.id)}>
                {s.name}{busy ? ` · in uso da ${userName(holder?.userId ?? null)}` : mine ? " · tua" : ""}
              </Button>
            );
          })}
          {mySession ? <Button size="sm" variant="ghost" onClick={() => apply(leaveStation(state, user), "Postazione lasciata")}>Lascia postazione</Button> : null}
        </div>
        {device.notice ? <p role="status" className="mt-2 border-l-2 border-destructive pl-3 text-sm">{device.notice}</p> : null}
        <p className="mt-2 text-xs text-muted-foreground">
          {mySession
            ? `Segnale di presenza ogni ${HEARTBEAT_SECONDS} secondi. Con un ordine sulle tramogge lo schermo resta acceso, quando il telefono lo consente.`
            : "Senza postazione la Preparazione funziona come oggi, senza lampadine."}
        </p>

        <div className="mt-3 rounded-lg border border-dashed border-border p-3">
          <p className="text-xs font-medium text-muted-foreground">Prova di guasto (solo anteprima)</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={!device.online} onCheckedChange={(off) => apply(setDeviceOnline(state, user.id, !off))} aria-label="Browser chiuso o rete persa" />
              Browser chiuso o rete persa
            </label>
            <Button size="sm" variant="outline" disabled={device.online} onClick={() => apply(advanceTime(state, 30))}>Passano 30 secondi</Button>
          </div>
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {device.online ? "Il telefono manda i segnali: la postazione resta tua."
              : mySession ? `Segnali fermi da ${mySession.silentSeconds} s: la postazione si libera tra ${SESSION_TIMEOUT_SECONDS - mySession.silentSeconds} s.`
              : "Segnali fermi. Quando torna il collegamento, la postazione si riprende da sola solo se è ancora libera."}
          </p>
        </div>

        <h3 className="mt-4 text-sm font-semibold">Preparazione</h3>
        {openOrder ? (
          <div className="mt-2 rounded-lg border border-border p-3" data-testid="ordine-aperto">
            <Button size="sm" variant="ghost" className="-ml-2" onClick={() => apply(exitOrder(state, user))}><ArrowLeft className="size-4" /> Torna alla lista</Button>
            <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{shortCustomerName(openOrder.legalName)}</p>
                <p className="text-xs text-muted-foreground">{openOrder.number} · consegna {formatDate(openOrder.deliveryDate)} · {openOrder.takenBy ? `preso da ${userName(openOrder.takenBy)}` : "non preso"}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant="outline" className={stageOf(openOrder).badge}>{stageOf(openOrder).label}</Badge>
                {openOrder.daneaExported ? <Badge variant="secondary">Scaricato da Danea</Badge> : null}
              </div>
            </div>
            <p role="status" className={cn("mt-2 border-l-2 pl-3 text-sm", onStation ? "border-stage-working" : "border-border text-muted-foreground")}>{openMessage}</p>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {openOrder.lines.map((l) => {
                const { hopper } = lineHopper(l, myStation);
                return (
                  <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1.5 text-sm">
                    <span className={cn("min-w-0", l.done ? "text-muted-foreground line-through" : "")}>
                      {articleOf(l.code)?.description} · {l.quantity} {l.unit}{l.note ? ` · ${l.note}` : ""}{" "}
                      {hopper ? <Lamp code={hopper.boardCode} lit={onStation && !l.done} /> : <span className="text-xs text-muted-foreground">a mano</span>}
                    </span>
                    {l.done ? <span className="text-xs text-muted-foreground">Confermato</span>
                      : openMine ? <Button size="sm" variant="outline" onClick={() => apply(confirmLine(state, openOrder.id, l.id, user))}>Conferma</Button> : null}
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {openMine ? <Button size="sm" onClick={() => apply(markReady(state, openOrder.id, user), "Ordine pronto")}>Pronto</Button> : null}
              {openOrder.takenBy && !openOrder.ready && (openMine || user.admin) ? <Button size="sm" variant="ghost" onClick={() => apply(releaseOrder(state, openOrder.id, user), "Ordine rilasciato")}>Rilascia</Button> : null}
            </div>
          </div>
        ) : (
          <ul className="mt-2 grid gap-2 lg:grid-cols-2" data-testid="lista-ordini">
            {state.orders.map((o) => {
              const stage = stageOf(o);
              return (
                <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border p-3" data-testid={`ordine-${o.id}`}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{shortCustomerName(o.legalName)}</p>
                    <p className="truncate text-xs text-muted-foreground">{o.number} · {o.takenBy ? `preso da ${userName(o.takenBy)}` : "non preso"}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge variant="outline" className={stage.badge}>{stage.label}</Badge>
                      {o.daneaExported ? <Badge variant="secondary">Scaricato da Danea</Badge> : null}
                    </div>
                  </div>
                  <Button size="sm" onClick={() => apply(enterOrder(state, o.id, user))}>Entra</Button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Entrando in un ordine «Da preparare» lo prendi, come oggi. Se hai scelto una postazione, la scheda lo riceve da sola; tornando alla lista si spegne tutto.</p>
      </section>

      <section className={CARD} aria-labelledby="postazioni-titolo">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 id="postazioni-titolo" className={CARD_TITLE}>Postazioni</h2>
          <Button size="sm" onClick={() => setStationDraft({ id: null, name: "" })}><Plus className="size-4" /> Nuova postazione</Button>
        </div>
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {state.stations.map((s) => {
            const connection = connectionOf(s);
            const holder = sessionOfStation(state, s.id);
            const order = holder?.orderId ? state.orders.find((o) => o.id === holder.orderId) : undefined;
            const lit = buildStationResponse(state, s.id).tramogge;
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
                <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="min-w-0 text-sm">
                    {!s.active ? <span className="text-muted-foreground">Disattivata: non si può scegliere.</span>
                      : !holder ? <span className="text-muted-foreground">Libera.</span>
                      : <>
                          In uso da <strong>{userName(holder.userId)}</strong> ·{" "}
                          {order ? `${order.number} ${shortCustomerName(order.legalName)}` : "in attesa di un ordine"}
                          {holder.silentSeconds > 0 ? <span className="text-destructive"> · senza segnale da {holder.silentSeconds} s</span> : null}
                        </>}
                  </p>
                  {holder && user.admin ? <Button size="sm" variant="outline" onClick={() => apply(adminFreeStation(state, s.id, user), "Postazione liberata")}>Libera postazione</Button> : null}
                </div>
                <ul className="mt-2 divide-y divide-border border-t border-border">
                  {s.hoppers.map((h) => (
                    <li key={h.boardCode} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-1.5 text-sm">
                      <Lamp code={h.boardCode} lit={lit.find((t) => t.codice_scheda === h.boardCode)?.accesa ?? false} />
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
        <p className="mt-2 text-xs text-muted-foreground">
          Ogni postazione avrà la sua chiave e le sue tramogge; gli articoli si cambiano da qui. «Libera postazione» è solo per l'amministratore (prova come «Andrea»):
          chi la teneva deve sceglierla di nuovo.
        </p>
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
                      <li key={i} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2", r.da_preparare ? "" : "line-through opacity-60")}>
                        <span className="min-w-0 truncate">{r.tramoggia ? `${r.tramoggia.codice_scheda} ` : "MAN "}{r.descrizione}</span>
                        <span>{r.quantita} {r.unita}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>{response.messaggio}</p>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="lampadine">
              <span className="text-xs text-muted-foreground">Lampadine:</span>
              {response.tramogge.map((t) => <Lamp key={t.codice_scheda} code={t.codice_scheda} lit={t.accesa} />)}
              {response.tramogge.length === 0 ? <span className="text-xs text-muted-foreground">nessuna tramoggia</span> : null}
            </div>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <p role="status" className={cn("flex items-center gap-2 text-sm", ringing ? "font-semibold text-destructive" : "text-muted-foreground")}>
                {ringing ? <BellRing className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
                {ringing ? "Buzzer: suona (nuovo arrivo)" : "Buzzer: fermo"}
              </p>
              <Button size="sm" variant="outline" disabled={!ringing} onClick={() => response.ordine && setAnnounced((a) => ({ ...a, [shownStation.id]: response.ordine.assegnazione }))}>
                Pulsante fisico
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Il pulsante silenzia solo il buzzer: non conferma articoli e non cambia l'ordine. Il buzzer riparte a ogni nuovo arrivo, anche a un rientro.</p>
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
        <p className="mt-2 text-xs text-muted-foreground">I campi di oggi restano identici; si aggiungono postazione, assegnazione, aperto_alle, da_preparare, tramogge e riepilogo. Mai prezzi né dati interni.</p>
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
