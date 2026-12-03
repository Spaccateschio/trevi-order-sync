import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronsUpDown, Copy, KeyRound, Pencil, Plus, Search } from "lucide-react";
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
import { HOPPER_ENDPOINT_PATH, HOPPER_RATE_PER_MINUTE, searchArticles } from "@/lib/hoppers";
import { createHopperReadKey, revokeHopperReadKey } from "@/lib/hoppers.functions";

const CARD = "rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4";
const CARD_TITLE = "font-display text-sm font-semibold sm:text-base";
const LIVE_URL = `https://suitefficio.com${HOPPER_ENDPOINT_PATH}`;
const PREVIEW_URL = `https://project--c19c798b-28ff-477b-b966-6d54b0d84389-dev.lovable.app${HOPPER_ENDPOINT_PATH}`;
const SAMPLE = `{
  "ordine": { "id": "…", "numero": "ORD-2026-00004", "consegna": "2026-12-04" },
  "cliente": { "ragione_sociale": "RIPOSATI GIOVANNI SRL", "breve": "RIPOSATI GIOVANNI" },
  "righe": [
    { "codice": "…", "descrizione": "LIMONI SPAGNA", "quantita": 2, "unita": "kg", "nota": null,
      "tramoggia": { "codice_scheda": "T2", "nome": "Limoni" }, "manuale": null },
    { "codice": "…", "descrizione": "…", "quantita": 1, "unita": "cassa", "nota": "mature",
      "tramoggia": null, "manuale": "unità diversa da quella di vendita dell'articolo" }
  ]
}`;

type Article = { id: string; code: string | null; description: string | null; danea_um: string | null; publish_status: string };
type Draft = { id: string | null; name: string; productId: string; boardCode: string };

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
            {selected ? `${selected.code ?? "—"} · ${selected.description ?? ""} · ${selected.danea_um ?? "U.M. non indicata"}` : "Cerca per codice o descrizione"}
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
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-hidden"
                onClick={() => { onChange(a.id); setOpen(false); setQuery(""); }}
              >
                <span className="font-mono text-xs text-muted-foreground">{a.code ?? "—"}</span>
                <span className="min-w-0">
                  <span className="block truncate">{a.description ?? "Senza descrizione"}</span>
                  {a.publish_status !== "pubblicato" ? <span className="text-xs text-muted-foreground">non pubblicato</span> : null}
                </span>
                <span className="text-xs text-muted-foreground">{a.danea_um ?? ""}</span>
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
  const [fresh, setFresh] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"rigenera" | "revoca" | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const keyQuery = useQuery({
    queryKey: ["hoppers", "key", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("hopper_read_key_status", { _company_id: companyId });
      if (error) throw new Error(error.message);
      return data?.[0] ?? null;
    },
  });
  const hoppersQuery = useQuery({
    queryKey: ["hoppers", "list", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("hoppers")
        .select("id, name, product_id, board_code, is_active, products(code, description, danea_um, publish_status)")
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

  const refreshHoppers = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: ["hoppers", "list", companyId] }),
      cache.invalidateQueries({ queryKey: ["order-item-hoppers"] }),
    ]);

  const rotate = useMutation({
    mutationFn: () => createKey({ data: { companyId } }),
    onSuccess: async (result) => {
      setFresh(result.key);
      await cache.invalidateQueries({ queryKey: ["hoppers", "key", companyId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const revoke = useMutation({
    mutationFn: () => revokeKey({ data: { companyId } }),
    onSuccess: async () => {
      setFresh(null);
      await cache.invalidateQueries({ queryKey: ["hoppers", "key", companyId] });
      toast.success("Chiave revocata");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const { error } = await supabase.rpc("manage_hopper", {
        _company_id: companyId,
        _action: d.id ? "update" : "create",
        ...(d.id ? { _hopper_id: d.id } : {}),
        _name: d.name,
        _product_id: d.productId,
        _board_code: d.boardCode,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setDraft(null);
      await refreshHoppers();
      toast.success("Tramoggia salvata");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const setActive = useMutation({
    mutationFn: async (v: { id: string; active: boolean }) => {
      const { error } = await supabase.rpc("manage_hopper", { _company_id: companyId, _action: "set_active", _hopper_id: v.id, _is_active: v.active });
      if (error) throw new Error(error.message);
    },
    onSuccess: refreshHoppers,
    onError: (e: Error) => toast.error(e.message),
  });

  const key = keyQuery.data;
  const active = key?.status === "attivo";
  const hoppers = hoppersQuery.data ?? [];

  function confirmAction() {
    if (confirm === "rigenera") rotate.mutate();
    if (confirm === "revoca") revoke.mutate();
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
      <section className={CARD} aria-labelledby="porta-titolo">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 shrink-0 text-muted-foreground" />
          <h2 id="porta-titolo" className={CARD_TITLE}>Porta di lettura per tramogge</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Sola lettura: con questa chiave la scheda legge gli ordini da preparare della tua azienda, non può modificare nulla.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {keyQuery.isLoading ? (
            <span className="text-sm text-muted-foreground">Carico…</span>
          ) : keyQuery.error ? (
            <span className="text-sm text-destructive">Stato della chiave non disponibile: ricarica la pagina.</span>
          ) : !active ? (
            <Button onClick={() => rotate.mutate()} disabled={rotate.isPending}>Crea chiave</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setConfirm("rigenera")} disabled={rotate.isPending}>Rigenera</Button>
              <Button variant="destructive" onClick={() => setConfirm("revoca")} disabled={revoke.isPending}>Revoca</Button>
            </>
          )}
          {key ? (
            <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={active ? "default" : "secondary"}>{active ? "Attiva" : "Revocata"}</Badge>
              <span className="font-mono">{key.key_prefix}…</span>
              <span>creata il {when(key.created_at)}</span>
              <span>· ultimo uso: {when(key.last_used_at)}</span>
            </span>
          ) : keyQuery.isSuccess ? (
            <span className="text-sm text-muted-foreground">Nessuna chiave creata.</span>
          ) : null}
        </div>

        {fresh ? (
          <div className="mt-3 rounded-lg border border-primary/40 bg-primary/10 p-3">
            <p className="text-sm font-medium">Copia la chiave adesso: non verrà più mostrata.</p>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <code className="min-w-0 break-all rounded bg-background px-2 py-1 text-xs">{fresh}</code>
              <Button size="sm" variant="outline" onClick={() => copy(fresh, "Chiave")}>
                <Copy className="size-4" /> Copia
              </Button>
            </div>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setFresh(null)}>Ho copiato la chiave</Button>
          </div>
        ) : null}

        <div className="mt-4 space-y-3">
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
            {HOPPER_RATE_PER_MINUTE} richieste al minuto. Per passare all'ordine successivo: <code>?dopo=</code> seguito dall'<code>id</code> dell'ordine già servito.
          </p>
        </div>
      </section>

      <section className={CARD} aria-labelledby="tramogge-titolo">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 id="tramogge-titolo" className={CARD_TITLE}>Tramogge</h2>
          <Button size="sm" onClick={() => setDraft({ id: null, name: "", productId: "", boardCode: "" })}>
            <Plus className="size-4" /> Aggiungi tramoggia
          </Button>
        </div>
        {hoppersQuery.error ? <p className="mt-3 text-sm text-destructive">Elenco non disponibile: ricarica la pagina.</p> : null}
        <ul className="mt-3 divide-y divide-border">
          {hoppers.map((h) => (
            <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{h.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  Articolo {h.products?.code ?? "—"} · {h.products?.description ?? "—"} · Scheda {h.board_code}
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
                  onClick={() => setDraft({ id: h.id, name: h.name, productId: h.product_id, boardCode: h.board_code })}
                >
                  <Pencil className="size-4" />
                </Button>
              </div>
            </li>
          ))}
          {hoppersQuery.isSuccess && hoppers.length === 0 ? <li className="py-3 text-sm text-muted-foreground">Nessuna tramoggia.</li> : null}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Le righe degli ordini con un articolo associato a una tramoggia attiva mostrano una lampadina in «Ordini clienti» e in «Preparazione».
        </p>
      </section>

      <section className={CARD} aria-labelledby="esempio-titolo">
        <h2 id="esempio-titolo" className={CARD_TITLE}>Esempio di risposta</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Un ordine alla volta, il più vecchio fra quelli ricevuti e non ancora «Pronti» in Preparazione. Ogni riga indica la tramoggia oppure «manuale».
          La nota resta una nota: non viene interpretata. Nessun prezzo.
        </p>
        <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs">{SAMPLE}</pre>
      </section>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => (open ? null : setConfirm(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "rigenera" ? "Rigenerare la chiave?" : "Revocare la chiave?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "rigenera"
                ? "La chiave attuale smette subito di funzionare. Dovrai inserire quella nuova nella scheda delle tramogge."
                : "La scheda delle tramogge non potrà più leggere gli ordini finché non crei una nuova chiave."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAction}>{confirm === "rigenera" ? "Rigenera" : "Revoca"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
