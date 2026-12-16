import { useState } from "react";
import { ImageIcon, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALL_CATEGORIES, searchLibrary, suggestLibraryImages } from "@/lib/image-library";
import { useSharedImageChoices } from "./shared-image-choices";
import type { SharedImage } from "./shared-image-gallery";
import { ImageRequestPreview } from "./image-request-preview";

export function SharedImagePicker({ onChoose, disabled, productName }: { onChoose: (image: SharedImage) => void; disabled: boolean; productName: string }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [subcategory, setSubcategory] = useState("");
  const query = useSharedImageChoices();
  const items = query.data ?? [];
  const categories = [...new Set(items.map(image => image.category))].sort((a, b) => a.localeCompare(b, "it"));
  const inCategory = searchLibrary(items, "", category);
  const subcategories = category === ALL_CATEGORIES ? [] : [...new Set(inCategory.map(image => image.subcategory).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "it"));
  const filtered = subcategory ? inCategory.filter(image => image.subcategory === subcategory) : inCategory;
  const matches = searchLibrary(filtered, search, ALL_CATEGORIES);
  const visible = search.trim() && !matches.length ? suggestLibraryImages(filtered, search, filtered.length) : matches;
  const suggestions = !search.trim() && category === ALL_CATEGORIES ? suggestLibraryImages(items, productName) : [];
  const renderImages = (images: SharedImage[]) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{images.map(image => <Button key={image.id} type="button" variant="outline" disabled={disabled} onClick={() => onChoose(image)} aria-label={`Scegli ${image.name}`} className="h-auto min-w-0 flex-col items-stretch gap-2 overflow-hidden p-2 text-left whitespace-normal"><img src={image.url} alt={image.name} width={512} height={512} className="aspect-square w-full rounded-md object-contain animate-in fade-in duration-300 motion-reduce:animate-none" /><span className="break-words font-semibold">{image.name}</span><span className="break-words text-xs text-muted-foreground">{[image.category, image.subcategory].filter(Boolean).join(" › ")}</span></Button>)}</div>;
  return <div className="space-y-4">
    <label className="relative block"><Search aria-hidden className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Cerca immagini" placeholder="Scrivi un nome, es. ananas…" className="pl-9" value={search} onChange={event => setSearch(event.target.value)} /></label>
    <ImageRequestPreview suggestedName={search.trim() || productName} />
    {query.isPending ? <div role="status" className="flex min-h-32 items-center justify-center gap-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Caricamento…</div> : query.isError ? <div role="alert" className="space-y-2 text-destructive"><p>Impossibile aprire la galleria.</p><Button type="button" variant="outline" onClick={() => void query.refetch()}>Riprova</Button></div> : <>
      <div className="flex flex-wrap gap-2" aria-label="Categorie immagini">{[ALL_CATEGORIES, ...categories].map(value => <Button key={value} type="button" size="sm" variant={category === value ? "default" : "outline"} aria-pressed={category === value} onClick={() => { setCategory(value); setSubcategory(""); }}>{value === ALL_CATEGORIES ? "Tutte" : value}</Button>)}</div>
      {subcategories.length ? <div className="flex flex-wrap gap-2" aria-label="Sottocategorie immagini">{subcategories.map(value => <Button key={value} type="button" size="sm" variant={subcategory === value ? "secondary" : "ghost"} aria-pressed={subcategory === value} onClick={() => setSubcategory(subcategory === value ? "" : value)}>{value}</Button>)}</div> : null}
      {suggestions.length ? <section className="space-y-2" aria-label="Immagini suggerite"><h3 className="text-sm font-semibold">Suggerite per questo prodotto</h3>{renderImages(suggestions)}</section> : null}
      {!visible.length ? <div className="grid min-h-32 place-content-center gap-2 text-center text-muted-foreground"><ImageIcon className="mx-auto h-8 w-8" /><p>{search || category !== ALL_CATEGORIES ? "Nessuna immagine corrisponde alla ricerca." : "La galleria non contiene ancora immagini."}</p></div> : <section className="space-y-2">{suggestions.length ? <h3 className="text-sm font-semibold">Tutte le immagini</h3> : null}{renderImages(visible.filter(image => !suggestions.some(suggestion => suggestion.id === image.id)))}</section>}
    </>}
  </div>;
}