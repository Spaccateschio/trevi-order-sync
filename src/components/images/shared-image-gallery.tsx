import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, ImageIcon, Loader2, Pencil, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listSharedImages } from "@/lib/shared-images.functions";
import { SharedImagePicker } from "./shared-image-picker";

export type SharedImage = { id: string; name: string; sector: string | null; category: string; subcategory: string | null; keywords: string[]; byteSize: number; url: string };
export function SharedImageGallery({ onChoose, editing = false, disabled = false, productName = "" }: { onChoose: (image: SharedImage) => void; editing?: boolean; disabled?: boolean; productName?: string }) {
 if (!editing) return <SharedImagePicker onChoose={onChoose} disabled={disabled} productName={productName} />;
 return <SharedImageEditor onChoose={onChoose} disabled={disabled} />;
}
function SharedImageEditor({ onChoose, disabled }: { onChoose: (image: SharedImage) => void; disabled: boolean }) {
 const editing = true;
 const [search, setSearch] = useState(""); const [category, setCategory] = useState(""); const [page, setPage] = useState(0);
 const read = useServerFn(listSharedImages);
 const query = useQuery({ queryKey: ["shared-images", search, category, page], queryFn: () => read({ data: { search, category, page } }), staleTime: 8 * 60 * 1000 });
 return <div className="space-y-4">
  <div className="grid gap-2 sm:grid-cols-2"><label className="relative"><Search aria-hidden className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Cerca immagini" placeholder="Cerca immagini…" className="pl-9" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></label><Input aria-label="Filtra categoria" placeholder="Settore, categoria o sottocategoria…" value={category} onChange={e => { setCategory(e.target.value); setPage(0); }} /></div>
  {query.isPending ? <div role="status" className="flex min-h-32 items-center justify-center gap-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Caricamento…</div> : query.isError ? <div role="alert" className="space-y-2 text-destructive"><p>Impossibile aprire la galleria.</p><Button variant="outline" onClick={() => void query.refetch()}>Riprova</Button></div> : <>
   {!query.data.items.length ? <div className="grid min-h-32 place-content-center gap-2 text-center text-muted-foreground"><ImageIcon className="mx-auto h-8 w-8" /><p>{search || category ? "Nessuna immagine corrisponde alla ricerca." : "La galleria non contiene ancora immagini."}</p></div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{query.data.items.map(image => <Button key={image.id} variant="outline" disabled={disabled} onClick={() => onChoose(image)} aria-label={`${editing ? "Modifica" : "Scegli"} ${image.name}`} className="h-auto min-w-0 flex-col items-stretch gap-2 overflow-hidden p-2 text-left whitespace-normal"><img src={image.url} alt={image.name} width={512} height={512} className="aspect-square w-full rounded-md object-cover animate-in fade-in duration-300 motion-reduce:animate-none" /><span className="flex min-w-0 items-center justify-between gap-2"><span className="break-words font-semibold">{image.name}</span>{editing ? <Pencil className="h-4 w-4 shrink-0" /> : null}</span><span className="break-words text-xs text-muted-foreground">{[image.sector, image.category, image.subcategory].filter(Boolean).join(" › ")}</span></Button>)}</div>}
   {query.data.total > 24 ? <div className="flex items-center justify-center gap-3"><Button variant="outline" size="icon" aria-label="Pagina precedente" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft /></Button><span className="text-sm">{page + 1} / {Math.ceil(query.data.total / 24)}</span><Button variant="outline" size="icon" aria-label="Pagina successiva" disabled={(page + 1) * 24 >= query.data.total} onClick={() => setPage(p => p + 1)}><ChevronRight /></Button></div> : null}
  </>}
 </div>;
}
