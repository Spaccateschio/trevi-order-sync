import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronsUpDown, Copy, KeyRound, Pencil, Plus, Search, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { HOPPER_ENDPOINT_PATH, HOPPER_RATE_PER_MINUTE, boardConnection, searchArticles } from "@/lib/hoppers";
import { createHopperReadKey, revokeHopperReadKey } from "@/lib/hoppers.functions";
import { readStations, stationsKey, type StationOverview } from "./station-bar";

const CARD = "rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4";
const CARD_TITLE = "font-display text-sm font-semibold sm:text-base";
const LIVE_URL = `https://suitefficio.com${HOPPER_ENDPOINT_PATH}`;
const PREVIEW_URL = `https://project--c19c798b-28ff-477b-b966-6d54b0d84389-dev.lovable.app${HOPPER_ENDPOINT_PATH}`;
const SAMPLE = `{
  "postazione": { "id": "…", "nome": "Postazione 1", "preparatore": "Mario Rossi" },
  "ordine": { "id": "…", "numero": "ORD-2026-00004", "consegna": "2026-12-04",
              "assegnazione": "…", "aperto_alle": "2026-12-04T07:10:00+00:00" },
  "cliente": { "ragione_sociale": "RIPOSATI GIOVANNI SRL", "breve": "RIPOSATI GIOVANNI" },
  "righe": [
    { "codice": "0250", "descrizione": "LIMONI SPAGNA", "quantita": 2, "unita": "kg", "nota": null,
      "tramoggia": { "codice_scheda": "T1", "nome": "Limoni" }, "manuale": null, "da_preparare": true },
    { "codice": "…", "descrizione": "…", "quantita": 1, "unita": "cassa", "nota": "mature",
      "tramoggia": null, "manuale": "unità diversa da quella di vendita dell'articolo", "da_preparare": true }
  ],
  "tramogge": [
    { "codice_scheda": "T1", "nome": "Limoni", "accesa": true },
    { "codice_scheda": "T2", "nome": "Cipolle", "accesa": false }
  ],
  "riepilogo": { "tramogge_da_preparare": 1, "manuali_da_preparare": 1 }
}`;

type Article = { id: string; code: string | null; description: string | null; danea_um: string | null; publish_status: string };
type Draft = { id: string | null; stationId: string; name: string; productId: string; boardCode: string; shortName: string; sortOrder: string };
type KeyAction = { kind: "rigenera" | "revoca"; station: StationOverview };

function when(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString("it-IT") : "mai";
}

async function copy(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copiato`);
  } catch {
    toast.error("Copia non riuscita: seleziona il testo e copialo a mano.");
  }
}

/** Ricerca articolo sui prodotti reali dell'azienda (gli stessi della pagina Prodotti), per codice o descrizione. */
function ArticlePicker({ id, articles, loading, value, onChange }: { id: string; articles: Article[]; loading: boolean; value: string; onChange: (productId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = articles.find((a) => a.id === value);
  const results = searchArticles(articles, query);
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }} modal>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
          <span className="min-w-0 truncate">
            {selected ? `${selected.code ?? "—"} · ${selected.description ?? ""}${selected.publish_status !== "pubblicato" ? " · non pubblicato" : ""}` : "Cerca per codice o descrizione"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Codice o descrizione"
            aria-label="Cerca articolo"
            className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <p className="px-3 pt-2 text-xs text-muted-foreground">{loading ? "Carico gli articoli…" : `${results.length} di ${articles.length} articoli`}</p>
        <ul role="listbox" aria-label="Articoli" className="max-h-64 overflow-y-auto overscroll-contain p-1">
          {results.map((a) => (
            <li key={a.id} role="option" aria-selected={a.id === value}>
              <button
                type="button"
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-hidden"
                onClick={() => { onChange(a.id); setOpen(false); setQuery(""); }}
              >
                <span className="font-mono text-xs text-muted-foreground">{a.code ?? "—"}</span>
                <span className="min-w-0">
                  <span className="block truncate">{a.description ?? "Senza descrizione"}</span>
                  {a.publish_status !== "pubblicato" ? <span className="text-xs text-muted-foreground">non pubblicato</span> : null}
                </span>
                <Check className={a.id === value ? "size-4" : "size-4 opacity-0"} />
              </button>
            </li>
          ))}
          {!loading && results.length === 0 ? <li className="px-2 py-3 text-sm text-muted-foreground">Nessun articolo trovato.</li> : null}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function HoppersPanel({ companyId }: { companyId: string }) {
  const cache = useQueryClient();
  const createKey = useServerFn(createHopperReadKey);
  const revokeKey = useServerFn(revokeHopperReadKey);
  const [fresh, setFresh] = useState<{ stationId: string; key: string } | null>(null);
  const [confirm, setConfirm] = useState<KeyAction | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [stationDraft, setStationDraft] = useState<{ id: string | null; name: string } | null>(null);

  const stationsQuery = useQuery({ queryKey: stationsKey(companyId), queryFn: () => readStations(companyId), refetchInterval: 15000 });
  const hoppersQuery = useQuery({
    queryKey: ["hoppers", "list", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("hoppers")
        .select("id, name, product_id, board_code, is_active, station_id, short_name, sort_order, products(code, description, danea_um, publish_status)")
        .eq("company_id", companyId)
        .order("board_code", { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const articlesQuery = useQuery({
    queryKey: ["hoppers", "articles", companyId],
    queryFn: async (): Promise<Article[]> => {
      const { data, error } = await supabase
        .from("products")
        .select("id, code, description, danea_um, publish_status")
        .eq("company_id", companyId)
        .order("description", { ascending: true })
        .range(0, 4999);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const refreshStations = () => cache.invalidateQueries({ queryKey: stationsKey(companyId) });
  const refreshHoppers = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: ["hoppers", "list", companyId] }),
      cache.invalidateQueries({ queryKey: ["order-item-hoppers"] }),
    ]);
  const fail = (e: Error) => toast.error(e.message);

  const rotate = useMutation({
    mutationFn: async (stationId: string) => ({ stationId, ...(await createKey({ data: { companyId, stationId } })) }),
    onSuccess: async (result) => {
      setFresh({ stationId: result.stationId, key: result.key });
      await refreshStations();
    },
    onError: fail,
  });
  const revoke = useMutation({
    mutationFn: (stationId: string) => revokeKey({ data: { companyId, stationId } }),
    onSuccess: async () => {
      setFresh(null);
      await refreshStations();
      toast.success("Chiave revocata");
    },
    onError: fail,
  });
  const saveStation = useMutation({
    mutationFn: async (d: { id: string | null; name: string }) => {
      const { error } = await supabase.rpc("manage_hopper_station", {
        _company_id: companyId,
        _action: d.id ? "rename" : "create",
        ...(d.id ? { _station_id: d.id } : {}),
        _name: d.name,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setStationDraft(null);
      await refreshStations();
      toast.success("Postazione salvata");
    },
    onError: fail,
  });
  const setStationActive = useMutation({
    mutationFn: async (v: { id: string; active: boolean }) => {
      const { error } = await supabase.rpc("manage_hopper_station", { _company_id: companyId, _action: "set_active", _station_id: v.id, _is_active: v.active });
      if (error) throw new Error(error.message);
    },
    onSuccess: refreshStations,
    onError: fail,
  });
  const freeStation = useMutation({
    mutationFn: async (stationId: string) => {
      const { error } = await supabase.rpc("free_hopper_station", { _station_id: stationId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refreshStations();
      toast.success("Postazione liberata");
    },
    onError: fail,
  });
  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const { data: hopperId, error } = await supabase.rpc("manage_hopper", {
        _company_id: companyId,
        _action: d.id ? "update" : "create",
        ...(d.id ? { _hopper_id: d.id } : {}),
        _name: d.name,
        _product_id: d.productId,
        _board_code: d.boardCode,
        _station_id: d.stationId,
      });
      if (error) throw new Error(error.message);
      // Nome corto e ordine del pulsante nel popup della Preparazione: comando separato, la tramoggia resta com'è.
      const order = Number.parseInt(d.sortOrder, 10);
      const { error: buttonError } = await supabase.rpc("set_hopper_button", {
        _hopper_id: hopperId,
        _short_name: d.shortName,
        _sort_order: Number.isFinite(order) ? order : 0,
      });
      if (buttonError) throw new Error(buttonError.message);
    },
    onSuccess: async () => {
      setDraft(null);
      await refreshHoppers();
      toast.success("Tramoggia salvata");
    },
    onError: fail,
  });
  const setActive = useMutation({
    mutationFn: async (v: { id: string; active: boolean }) => {
      const { error } = await supabase.rpc("manage_hopper", { _company_id: companyId, _action: "set_active", _hopper_id: v.id, _is_active: v.active });
      if (error) throw new Error(error.message);
    },
    onSuccess: refreshHoppers,
    onError: fail,
  });

  const stations = stationsQuery.data?.stations ?? [];
  const hoppers = hoppersQuery.data ?? [];

  function confirmAction() {
    if (confirm?.kind === "rigenera") rotate.mutate(confirm.station.id);
    if (confirm?.kind === "revoca") revoke.mutate(confirm.station.id);
    setConfirm(null);
  }

  function saveDraft() {
    if (!draft) return;
    if (!draft.name.trim() || !draft.boardCode.trim() || !draft.productId) {
      toast.error("Compila nome, articolo e codice scheda.");
      return;
    }
    save.mutate(draft);
  }

  return (
    <div className="space-y-4">
      <section className={CARD} aria-labelledby="postazioni-titolo">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 id="postazioni-titolo" className={CARD_TITLE}>Postazioni</h2>
          <Button size="sm" onClick={() => setStationDraft({ id: null, name: "" })}>
            <Plus className="size-4" /> Nuova postazione
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Ogni scheda è una postazione con la sua chiave e le sue tramogge. La tiene una persona alla volta: la sceglie dal proprio dispositivo in
          Preparazione e resta sua finché non la lascia, passano 2 minuti senza segnale o la liberi tu.
        </p>
        {stationsQuery.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Carico…</p> : null}
        {stationsQuery.error ? <p className="mt-3 text-sm text-destructive">Postazioni non disponibili: ricarica la pagina.</p> : null}
        {stationsQuery.isSuccess && stations.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nessuna postazione: creane una per collegare la scheda.</p> : null}
      </section>

      {stations.map((s) => {
        const keyActive = s.keyStatus === "attivo";
        const link = boardConnection(keyActive ? s.lastReadAt : null);
        const own = hoppers.filter((h) => h.station_id === s.id);
        return (
          <section key={s.id} className={CARD} aria-label={s.name}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <div className="min-w-0">
                <h3 className={`${CARD_TITLE} truncate`}>{s.name}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant={link.online ? "default" : "secondary"} className="gap-1">
                    {link.online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
                    {link.label}
                  </Badge>
                  <span>{!s.isActive ? "Disattivata" : s.holderName ? `In uso da ${s.holderName}` : "Libera"}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Switch
                  checked={s.isActive}
                  disabled={setStationActive.isPending}
                  aria-label={`${s.isActive ? "Disattiva" : "Attiva"} ${s.name}`}
                  onCheckedChange={(next) => setStationActive.mutate({ id: s.id, active: next })}
                />
                <Button size="icon" variant="ghost" aria-label={`Rinomina ${s.name}`} onClick={() => setStationDraft({ id: s.id, name: s.name })}>
                  <Pencil className="size-4" />
                </Button>
              </div>
            </div>
            {s.holderName ? (
              <Button size="sm" variant="outline" className="mt-3" disabled={freeStation.isPending} onClick={() => freeStation.mutate(s.id)}>
                Libera postazione
              </Button>
            ) : null}

            <div className="mt-4 border-t border-border pt-3">
              <div className="flex items-center gap-2">
                <KeyRound className="size-4 shrink-0 text-muted-foreground" />
                <h4 className="text-sm font-medium">Chiave di sola lettura</h4>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {!keyActive ? (
                  <Button size="sm" onClick={() => rotate.mutate(s.id)} disabled={rotate.isPending}>Crea chiave</Button>
                ) : (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setConfirm({ kind: "rigenera", station: s })} disabled={rotate.isPending}>Rigenera</Button>
                    <Button size="sm" variant="destructive" onClick={() => setConfirm({ kind: "revoca", station: s })} disabled={revoke.isPending}>Revoca</Button>
                  </>
                )}
                {s.keyStatus ? (
                  <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant={keyActive ? "default" : "secondary"}>{keyActive ? "Attiva" : "Revocata"}</Badge>
                    <span className="font-mono">{s.keyPrefix}…</span>
                    <span>creata il {when(s.keyCreatedAt)}</span>
                    <span>· ultimo uso: {when(s.lastReadAt)}</span>
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">Nessuna chiave creata.</span>
                )}
              </div>
              {fresh?.stationId === s.id ? (
                <div className="mt-3 rounded-lg border border-primary/40 bg-primary/10 p-3">
                  <p className="text-sm font-medium">Copia la chiave adesso: non verrà più mostrata.</p>
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <code className="min-w-0 break-all rounded bg-background px-2 py-1 text-xs">{fresh.key}</code>
                    <Button size="sm" variant="outline" onClick={() => copy(fresh.key, "Chiave")}>
                      <Copy className="size-4" /> Copia
                    </Button>
                  </div>
                  <Button size="sm" variant="ghost" className="mt-2" onClick={() => setFresh(null)}>Ho copiato la chiave</Button>
                </div>
              ) : null}
            </div>

            <div className="mt-4 border-t border-border pt-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <h4 className="text-sm font-medium">Tramogge</h4>
                <Button size="sm" variant="outline" onClick={() => setDraft({ id: null, stationId: s.id, name: "", productId: "", boardCode: "", shortName: "", sortOrder: "0" })}>
                  <Plus className="size-4" /> Aggiungi tramoggia
                </Button>
              </div>
              <ul className="mt-2 divide-y divide-border">
                {own.map((h) => (
                  <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{h.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        Articolo {h.products?.code ?? "—"} · {h.products?.description ?? "—"} · Scheda {h.board_code}
                        {h.short_name ? ` · Pulsante «${h.short_name}»` : ""}
                        {h.products && h.products.publish_status !== "pubblicato" ? " · non pubblicato" : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden text-xs text-muted-foreground sm:inline">{h.is_active ? "Attiva" : "Disattivata"}</span>
                      <Switch
                        checked={h.is_active}
                        disabled={setActive.isPending}
                        aria-label={`${h.is_active ? "Disattiva" : "Attiva"} ${h.name}`}
                        onCheckedChange={(next) => setActive.mutate({ id: h.id, active: next })}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Modifica ${h.name}`}
                        onClick={() => setDraft({ id: h.id, stationId: s.id, name: h.name, productId: h.product_id, boardCode: h.board_code, shortName: h.short_name ?? "", sortOrder: String(h.sort_order ?? 0) })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </div>
                  </li>
                ))}
                {hoppersQuery.isSuccess && own.length === 0 ? <li className="py-3 text-sm text-muted-foreground">Nessuna tramoggia.</li> : null}
              </ul>
              {hoppersQuery.error ? <p className="mt-2 text-sm text-destructive">Elenco non disponibile: ricarica la pagina.</p> : null}
            </div>
          </section>
        );
      })}

      <section className={CARD} aria-labelledby="porta-titolo">
        <h2 id="porta-titolo" className={CARD_TITLE}>Indirizzo della porta di lettura</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Sola lettura: con la chiave della postazione la scheda legge l'ordine aperto da chi la tiene, non può modificare nulla. L'articolo di una
          tramoggia si cambia da qui, senza riprogrammare la scheda.
        </p>
        <div className="mt-3 space-y-3">
          {[
            { label: "Indirizzo della porta (sito, attivo dopo la pubblicazione)", url: LIVE_URL },
            { label: "Indirizzo di prova (anteprima)", url: PREVIEW_URL },
          ].map((row) => (
            <div key={row.url}>
              <Label className="text-xs text-muted-foreground">{row.label}</Label>
              <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <code className="min-w-0 break-all rounded bg-muted px-2 py-1 text-xs">GET {row.url}</code>
                <Button size="sm" variant="outline" onClick={() => copy(row.url, "Indirizzo")}>
                  <Copy className="size-4" /> Copia
                </Button>
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            La chiave va nell'intestazione <code>Authorization: Bearer …</code> (oppure <code>X-Tramogge-Key</code>), mai nell'indirizzo. Al massimo{" "}
            {HOPPER_RATE_PER_MINUTE} richieste al minuto: una lettura ogni 3–5 secondi.
          </p>
        </div>
      </section>

      <section className={CARD} aria-labelledby="esempio-titolo">
        <h2 id="esempio-titolo" className={CARD_TITLE}>Esempio di risposta</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Con un ordine aperto arriva l'ordine intero: ogni riga indica la tramoggia oppure «manuale» e se è ancora da preparare; «tramogge» dice
          quali lampadine accendere. Senza ordine aperto «ordine» è null e tutte le lampadine sono spente. Quando «assegnazione» cambia, la scheda
          suona. La nota resta una nota: non viene interpretata. Nessun prezzo.
        </p>
        <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs">{SAMPLE}</pre>
      </section>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => (open ? null : setConfirm(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === "rigenera" ? "Rigenerare la chiave?" : "Revocare la chiave?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "rigenera"
                ? `La chiave attuale di ${confirm.station.name} smette subito di funzionare. Dovrai inserire quella nuova nella scheda.`
                : `La scheda di ${confirm?.station.name ?? "questa postazione"} non potrà più leggere gli ordini finché non crei una nuova chiave.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAction}>{confirm?.kind === "rigenera" ? "Rigenera" : "Revoca"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={stationDraft !== null} onOpenChange={(open) => (open ? null : setStationDraft(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{stationDraft?.id ? "Rinomina postazione" : "Nuova postazione"}</DialogTitle>
            <DialogDescription>Una postazione per ogni scheda: avrà la sua chiave e le sue tramogge.</DialogDescription>
          </DialogHeader>
          {stationDraft ? (
            <div className="space-y-1">
              <Label htmlFor="postazione-nome">Nome</Label>
              <Input id="postazione-nome" value={stationDraft.name} maxLength={40} placeholder="es. Postazione 2" onChange={(e) => setStationDraft({ ...stationDraft, name: e.target.value })} />
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setStationDraft(null)}>Annulla</Button>
            <Button onClick={() => (stationDraft ? saveStation.mutate(stationDraft) : null)} disabled={saveStation.isPending || !stationDraft?.name.trim()}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={draft !== null} onOpenChange={(open) => (open ? null : setDraft(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Modifica tramoggia" : "Nuova tramoggia"}</DialogTitle>
            <DialogDescription>Associa la tramoggia a un articolo del tuo catalogo: sono gli stessi articoli e codici della pagina Prodotti.</DialogDescription>
          </DialogHeader>
          {draft ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="tramoggia-nome">Nome</Label>
                <Input id="tramoggia-nome" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tramoggia-articolo">Articolo</Label>
                <ArticlePicker
                  id="tramoggia-articolo"
                  articles={articlesQuery.data ?? []}
                  loading={articlesQuery.isLoading}
                  value={draft.productId}
                  onChange={(productId) => setDraft({ ...draft, productId })}
                />
                {articlesQuery.error ? <p className="text-xs text-destructive">Articoli non disponibili: ricarica la pagina.</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="tramoggia-scheda">Codice scheda</Label>
                <Input id="tramoggia-scheda" value={draft.boardCode} maxLength={20} placeholder="es. T2" onChange={(e) => setDraft({ ...draft, boardCode: e.target.value })} />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
                <div className="space-y-1">
                  <Label htmlFor="tramoggia-corto">Nome corto del pulsante</Label>
                  <Input id="tramoggia-corto" value={draft.shortName} maxLength={12} placeholder="es. Tramoggia 1" onChange={(e) => setDraft({ ...draft, shortName: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tramoggia-ordine">Ordine</Label>
                  <Input id="tramoggia-ordine" inputMode="numeric" value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Facoltativi: massimo 12 caratteri, compare nel popup della Preparazione. Se vuoto si usa il codice scheda.</p>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>Annulla</Button>
            <Button onClick={saveDraft} disabled={save.isPending}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
