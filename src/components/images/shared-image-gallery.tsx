import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, ImageIcon, Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listSharedImages } from "@/lib/shared-images.functions";
import { SharedImagePicker } from "./shared-image-picker";

export type SharedImage = { id: string; name: string; sector: string | null; category: string; subcategory: string | null; keywords: string[]; byteSize: number; url: string; hasPrevious?: boolean };
/** `onArchive` (solo Galleria del super amministratore) aggiunge il cestino accanto alla matita: chiede conferma chi lo riceve. */
export function SharedImageGallery({ onChoose, onArchive, editing = false, disabled = false, productName = "" }: { onChoose: (image: SharedImage) => void; onArchive?: (image: SharedImage) => void; editing?: boolean; disabled?: boolean; productName?: string }) {
 if (!editing) return <SharedImagePicker onChoose={onChoose} disabled={disabled} productName={productName} />;
 return <SharedImageEditor onChoose={onChoose} onArchive={onArchive} disabled={disabled} />;
}
function SharedImageEditor({ onChoose, onArchive, disabled }: { onChoose: (image: SharedImage) => void; onArchive: ((image: SharedImage) => void) | undefined; disabled: boolean }) {
 const [search, setSearch] = useState(""); const [category, setCategory] = useState(""); const [page, setPage] = useState(0);
 const read = useServerFn(listSharedImages);
 const query = useQuery({ queryKey: ["shared-images", search, category, page], queryFn: () => read({ data: { search, category, page } }), staleTime: 8 * 60 * 1000 });
 return <div className="space-y-4">
  <div className="grid gap-2 sm:grid-cols-2"><label className="relative"><Search aria-hidden className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Cerca immagini" placeholder="Cerca immagini…" className="pl-9" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></label><Input aria-label="Filtra categoria" placeholder="Settore, categoria o sottocategoria…" value={category} onChange={e => { setCategory(e.target.value); setPage(0); }} /></div>
  {query.isPending ? <div role="status" className="flex min-h-32 items-center justify-center gap-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Caricamento…</div> : query.isError ? <div role="alert" className="space-y-2 text-destructive"><p>Impossibile aprire la galleria.</p><Button variant="outline" onClick={() => void query.refetch()}>Riprova</Button></div> : <>
   {!query.data.items.length ? <div className="grid min-h-32 place-content-center gap-2 text-center text-muted-foreground"><ImageIcon className="mx-auto h-8 w-8" /><p>{search || category ? "Nessuna immagine corrisponde alla ricerca." : "La galleria non contiene ancora immagini."}</p></div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{query.data.items.map(image => <div key={image.id} className="flex min-w-0 flex-col gap-2 rounded-md border border-input bg-background p-2 shadow-xs">
     <Button variant="ghost" disabled={disabled} onClick={() => onChoose(image)} aria-label={`Modifica ${image.name}`} className="h-auto min-w-0 flex-col items-stretch gap-2 overflow-hidden p-0 text-left whitespace-normal hover:bg-transparent hover:opacity-90"><img src={image.url} alt={image.name} width={512} height={512} className="aspect-square w-full rounded-md object-cover animate-in fade-in duration-300 motion-reduce:animate-none" /><span className="break-words font-semibold">{image.name}</span><span className="break-words text-xs font-normal text-muted-foreground">{[image.sector, image.category, image.subcategory].filter(Boolean).join(" › ")}</span></Button>
     <div className="mt-auto flex justify-end gap-1">
      <Button variant="outline" size="icon" disabled={disabled} tabIndex={-1} aria-hidden onClick={() => onChoose(image)} title="Modifica"><Pencil /></Button>
      {onArchive ? <Button variant="outline" size="icon" disabled={disabled} aria-label={`Togli ${image.name} dalla galleria`} title="Togli dalla galleria" onClick={() => onArchive(image)}><Trash2 /></Button> : null}
     </div>
    </div>)}</div>}
   {query.data.total > 24 ? <div className="flex items-center justify-center gap-3"><Button variant="outline" size="icon" aria-label="Pagina precedente" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft /></Button><span className="text-sm">{page + 1} / {Math.ceil(query.data.total / 24)}</span><Button variant="outline" size="icon" aria-label="Pagina successiva" disabled={(page + 1) * 24 >= query.data.total} onClick={() => setPage(p => p + 1)}><ChevronRight /></Button></div> : null}
  </>}
 </div>;
}
