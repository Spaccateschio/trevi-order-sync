import { useState } from "react";
import { Check, ImageOff, Images, ListPlus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEMO_LIBRARY, type DemoLibraryImage } from "./image-library-demo-data";
import { Hint, LibraryBrowser } from "./image-library-shared";
import { compareCatalogImages, missingCatalogNames, type CatalogImageProduct } from "./catalog-image-comparison";

const START: CatalogImageProduct[] = [
  { id: "1", name: "ZUCCHINE MAROCCO", hasImage: false },
  { id: "2", name: "MELE GOLDEN 70/75", hasImage: false },
  { id: "3", name: "PASTA PENNE 5 KG", hasImage: false },
  { id: "4", name: "LITCHI", hasImage: false },
  { id: "5", name: "MANGO KENT", hasImage: false },
  { id: "6", name: "FRAGOLE CESTINO", hasImage: true },
];

export function CatalogImagesPreview() {
  const [products, setProducts] = useState(START);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("tutti");
  const [picking, setPicking] = useState<CatalogImageProduct | null>(null);
  const [choices, setChoices] = useState<Record<string, DemoLibraryImage>>({});
  const [collected, setCollected] = useState<string[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [names, setNames] = useState("");
  const rows = compareCatalogImages(products, DEMO_LIBRARY);
  const missing = missingCatalogNames(rows);
  const visible = rows.filter(row => (filter === "tutti" || row.status === filter) && row.product.name.toLocaleLowerCase("it").includes(query.toLocaleLowerCase("it")));

  return <section className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2"><h1 className="font-display text-xl font-semibold">Cataloghi e immagini</h1><Badge variant="outline">Anteprima · catalogo di esempio · nessun salvataggio</Badge></div>
      <Button variant="outline" onClick={() => setImportOpen(true)}><ListPlus />Prova con altri nomi</Button>
    </header>
    <Hint label="Come funziona"><p>I nomi dei cataloghi vengono confrontati con la galleria. Le foto sono proposte, non assegnate: decide sempre l’utente. Le immagini già presenti restano invariate.</p><p>Qui puoi provare con nomi incollati: nessun catalogo aziendale viene letto o modificato e nessuna richiesta viene inviata.</p></Hint>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {[{ key: "suggerita", label: "Con immagini suggerite", tone: "bg-stage-ready/15 border-stage-ready/40" }, { key: "mancante", label: "Foto da creare", tone: "bg-accent/20 border-accent/40" }, { key: "presente", label: "Foto già presenti", tone: "bg-stage-working/15 border-stage-working/40" }].map(item => <Button key={item.key} variant="outline" aria-pressed={filter === item.key} onClick={() => setFilter(filter === item.key ? "tutti" : item.key)} className={`h-auto justify-start gap-3 whitespace-normal px-4 py-3 ${item.tone}`}><span className="text-2xl font-semibold tabular-nums">{rows.filter(row => row.status === item.key).length}</span>{item.label}</Button>)}
    </div>
    <div className="flex flex-wrap gap-2"><div className="relative min-w-0 flex-1 basis-56"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Cerca nel catalogo" placeholder="Cerca prodotto…" className="pl-9" value={query} onChange={e => setQuery(e.target.value)} /></div><Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-full sm:w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tutti">Tutti i prodotti</SelectItem><SelectItem value="suggerita">Immagini suggerite</SelectItem><SelectItem value="mancante">Foto da creare</SelectItem><SelectItem value="presente">Foto già presenti</SelectItem></SelectContent></Select></div>
    <ul className="divide-y divide-border">{visible.map(({ product, suggestions, status }) => {
      const choice = choices[product.id];
      const image = choice ?? suggestions[0];
      return <li key={product.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 py-4 animate-in fade-in duration-300 motion-reduce:animate-none">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">{image?.url ? <img src={image.url} alt={image.name} className="h-full w-full object-cover" /> : status === "presente" ? <Check className="text-stage-ready" /> : <ImageOff className="text-muted-foreground" />}</div>
        <div className="min-w-0 space-y-2"><h2 className="break-words font-semibold">{product.name}</h2><p className="text-sm text-muted-foreground">{choice ? `Scelta simulata: ${choice.name}` : status === "presente" ? "Foto già presente · invariata" : image ? `Anteprima suggerita: ${image.name} · non assegnata` : "Nessuna immagine adatta in galleria"}</p>
          {status !== "presente" && <Button variant="outline" onClick={() => setPicking(product)}><Images />Guarda la galleria</Button>}
        </div>
      </li>;
    })}</ul>
    {!visible.length && <p className="py-6 text-center text-muted-foreground">Nessun prodotto corrisponde ai filtri.</p>}
    <section className="space-y-3 border-t border-border pt-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Immagini da preparare</h2><Button disabled={!missing.length} onClick={() => setCollected(missing)}><ListPlus />Raccogli nomi · prova</Button></div>{collected.length ? <ul className="flex flex-wrap gap-2" aria-label="Nomi raccolti">{collected.map(name => <li key={name}><Badge variant="secondary">{name}</Badge></li>)}</ul> : <p className="text-sm text-muted-foreground">{missing.length} nomi senza suggerimenti · raccolta non ancora eseguita</p>}<p className="text-xs text-muted-foreground">Solo anteprima: nessuna richiesta reale inviata.</p></section>
    <Dialog open={picking !== null} onOpenChange={open => { if (!open) setPicking(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Guarda la galleria</DialogTitle><DialogDescription>{picking?.name} · scelta simulata, nessuna foto salvata</DialogDescription></DialogHeader><LibraryBrowser items={DEMO_LIBRARY} suggestionQuery={picking?.name ?? ""} selectedId={picking ? choices[picking.id]?.id ?? null : null} onPick={image => { if (!picking) return; setChoices(old => ({ ...old, [picking.id]: image })); setPicking(null); }} /></DialogContent></Dialog>
    <Dialog open={importOpen} onOpenChange={setImportOpen}><DialogContent><DialogHeader><DialogTitle>Prova con altri nomi</DialogTitle><DialogDescription>Un prodotto per riga. Il catalogo di esempio verrà sostituito solo in questa anteprima.</DialogDescription></DialogHeader><Textarea aria-label="Nomi dei prodotti" rows={8} placeholder="ANANAS COSTA RICA\nZUCCHINE MAROCCO" value={names} onChange={e => setNames(e.target.value)} /><Button disabled={!names.trim()} onClick={() => { setProducts(names.split(/\r?\n/).map(name => name.trim()).filter(Boolean).map((name, index) => ({ id: `p-${index}`, name, hasImage: false }))); setChoices({}); setCollected([]); setFilter("tutti"); setQuery(""); setImportOpen(false); }}>Confronta con la galleria</Button></DialogContent></Dialog>
  </section>;
}