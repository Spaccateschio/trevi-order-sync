import { useMemo, useState } from "react";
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
import {
  DEMO_ARTICLES,
  DEMO_ENDPOINT,
  DEMO_HOPPERS,
  DEMO_ORDER,
  buildSampleResponse,
  searchArticles,
  type DemoHopper,
} from "@/lib/hopper-demo-data";

const CARD = "rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4";
const CARD_TITLE = "font-display text-sm font-semibold sm:text-base";

type DemoKey = { prefix: string; createdAt: string; status: "attiva" | "revocata" };
type Draft = { id: string | null; name: string; articleCode: string; boardCode: string };

/** Chiave finta, generata solo al clic: non apre nessuna porta. */
function fakeKey() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 32; i += 1) out += chars[Math.floor(Math.random() * chars.length)] ?? "x";
  return `trm_finta_${out}`;
}

async function copy(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copiato`);
  } catch {
    toast.error("Copia non riuscita: seleziona il testo e copialo a mano.");
  }
}

/** Ricerca articolo: digita codice o descrizione; elenco scorrevole di tutto il catalogo. */
function ArticlePicker({ id, value, onChange }: { id: string; value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = DEMO_ARTICLES.find((a) => a.code === value);
  const results = searchArticles(DEMO_ARTICLES, query);
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }} modal>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
          <span className="min-w-0 truncate">{selected ? `${selected.code} · ${selected.description} · ${selected.saleUnit}` : "Cerca per codice o descrizione"}</span>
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
        <p className="px-3 pt-2 text-xs text-muted-foreground">{results.length} di {DEMO_ARTICLES.length} articoli</p>
        <ul role="listbox" aria-label="Articoli" className="max-h-64 overflow-y-auto overscroll-contain p-1">
          {results.map((a) => (
            <li key={a.code} role="option" aria-selected={a.code === value}>
              <button
                type="button"
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-hidden"
                onClick={() => { onChange(a.code); setOpen(false); setQuery(""); }}
              >
                <span className="font-mono text-xs text-muted-foreground">{a.code}</span>
                <span className="min-w-0 truncate">{a.description}</span>
                <span className="text-xs text-muted-foreground">{a.saleUnit}</span>
                <Check className={a.code === value ? "size-4" : "size-4 opacity-0"} />
              </button>
            </li>
          ))}
          {results.length === 0 ? <li className="px-2 py-3 text-sm text-muted-foreground">Nessun articolo trovato.</li> : null}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function HoppersMockup() {
  const [key, setKey] = useState<DemoKey | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"rigenera" | "revoca" | null>(null);
  const [hoppers, setHoppers] = useState<DemoHopper[]>(DEMO_HOPPERS);
  const [draft, setDraft] = useState<Draft | null>(null);

  const sample = useMemo(() => JSON.stringify(buildSampleResponse(DEMO_ORDER, hoppers, DEMO_ARTICLES), null, 2), [hoppers]);

  function createKey() {
    const value = fakeKey();
    setFresh(value);
    setKey({ prefix: value.slice(0, 14), createdAt: new Date().toLocaleString("it-IT"), status: "attiva" });
  }

  function confirmAction() {
    if (confirm === "rigenera") createKey();
    if (confirm === "revoca") {
      setFresh(null);
      setKey((k) => (k ? { ...k, status: "revocata" } : k));
    }
    setConfirm(null);
  }

  function saveDraft() {
    if (!draft) return;
    const name = draft.name.trim();
    const boardCode = draft.boardCode.trim();
    if (!name || !boardCode || !draft.articleCode) {
      toast.error("Compila nome, articolo e codice scheda.");
      return;
    }
    setHoppers((list) =>
      draft.id
        ? list.map((h) => (h.id === draft.id ? { ...h, name, boardCode, articleCode: draft.articleCode } : h))
        : [...list, { id: `h${Date.now()}`, name, boardCode, articleCode: draft.articleCode, active: true }],
    );
    setDraft(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        <strong className="text-foreground">Anteprima con dati finti.</strong> Chiave, tramogge e ordine sono inventati: nulla viene salvato e la porta non è
        ancora attiva.
      </div>

      <section className={CARD} aria-labelledby="porta-titolo">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 shrink-0 text-muted-foreground" />
          <h2 id="porta-titolo" className={CARD_TITLE}>Porta di lettura per tramogge</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Sola lettura: con questa chiave la scheda legge gli ordini da preparare della tua azienda, non può modificare nulla.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!key || key.status === "revocata" ? (
            <Button onClick={createKey}>Crea chiave</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setConfirm("rigenera")}>Rigenera</Button>
              <Button variant="destructive" onClick={() => setConfirm("revoca")}>Revoca</Button>
            </>
          )}
          {key ? (
            <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={key.status === "attiva" ? "default" : "secondary"}>{key.status === "attiva" ? "Attiva" : "Revocata"}</Badge>
              <span className="font-mono">{key.prefix}…</span>
              <span>creata il {key.createdAt}</span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">Nessuna chiave creata.</span>
          )}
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

        <div className="mt-4">
          <Label className="text-xs text-muted-foreground">Indirizzo della porta</Label>
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <code className="min-w-0 break-all rounded bg-muted px-2 py-1 text-xs">GET {DEMO_ENDPOINT}</code>
            <Button size="sm" variant="outline" onClick={() => copy(DEMO_ENDPOINT, "Indirizzo")}>
              <Copy className="size-4" /> Copia
            </Button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">La chiave va nell'intestazione della richiesta, mai nell'indirizzo. Al massimo 60 richieste al minuto.</p>
        </div>
      </section>

      <section className={CARD} aria-labelledby="tramogge-titolo">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 id="tramogge-titolo" className={CARD_TITLE}>Tramogge</h2>
          <Button size="sm" onClick={() => setDraft({ id: null, name: "", articleCode: "", boardCode: "" })}>
            <Plus className="size-4" /> Aggiungi tramoggia
          </Button>
        </div>
        <ul className="mt-3 divide-y divide-border">
          {hoppers.map((h) => {
            const article = DEMO_ARTICLES.find((a) => a.code === h.articleCode);
            return (
              <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{h.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Articolo {h.articleCode} · {article?.description ?? "—"} · Scheda {h.boardCode}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden text-xs text-muted-foreground sm:inline">{h.active ? "Attiva" : "Disattivata"}</span>
                  <Switch
                    checked={h.active}
                    aria-label={`${h.active ? "Disattiva" : "Attiva"} ${h.name}`}
                    onCheckedChange={(active) => setHoppers((list) => list.map((x) => (x.id === h.id ? { ...x, active } : x)))}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Modifica ${h.name}`}
                    onClick={() => setDraft({ id: h.id, name: h.name, articleCode: h.articleCode, boardCode: h.boardCode })}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
          {hoppers.length === 0 ? <li className="py-3 text-sm text-muted-foreground">Nessuna tramoggia.</li> : null}
        </ul>
      </section>

      <section className={CARD} aria-labelledby="esempio-titolo">
        <h2 id="esempio-titolo" className={CARD_TITLE}>Esempio di risposta</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Un ordine alla volta, il più vecchio da preparare. Ogni riga indica la tramoggia oppure «manuale». La nota resta una nota: non viene interpretata.
          Nessun prezzo. L'esempio cambia se attivi o disattivi una tramoggia qui sopra.
        </p>
        <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs" data-testid="esempio-risposta">{sample}</pre>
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
            <DialogDescription>Associa la tramoggia a un articolo del tuo catalogo.</DialogDescription>
          </DialogHeader>
          {draft ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="tramoggia-nome">Nome</Label>
                <Input id="tramoggia-nome" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tramoggia-articolo">Articolo</Label>
                <ArticlePicker id="tramoggia-articolo" value={draft.articleCode} onChange={(articleCode) => setDraft({ ...draft, articleCode })} />
                <p className="text-xs text-muted-foreground">Nella versione reale: gli stessi articoli e codici della tua pagina Prodotti.</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tramoggia-scheda">Codice scheda</Label>
                <Input id="tramoggia-scheda" value={draft.boardCode} maxLength={20} onChange={(e) => setDraft({ ...draft, boardCode: e.target.value })} />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>Annulla</Button>
            <Button onClick={saveDraft}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
