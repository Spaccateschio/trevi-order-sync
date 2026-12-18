import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, ChevronDown, ImagePlus, Loader2, RotateCcw, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SharedImageGallery, type SharedImage } from "@/components/images/shared-image-gallery";
import { getPlatformAccess } from "@/lib/platform.functions";
import { archiveSharedImage, listArchivedSharedImages, restoreSharedImagePhoto, saveSharedImage } from "@/lib/shared-images.functions";
import { suggestSharedImageDetails } from "@/lib/shared-image-suggest.functions";
import { optimizeSharedImage } from "@/lib/shared-image-optimization";
import { categoryChoiceError, parseKeywords } from "@/lib/image-library";
import { categoryChoiceFromNames, EMPTY_CATEGORY_CHOICE, ImageCategoryFields, lastCategoryChoice, rememberCategoryChoice, useImageCategories } from "./image-category-fields";

export function PlatformImageLibrary() {
 const access = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess() });
 const [open, setOpen] = useState(false); const [selected, setSelected] = useState<SharedImage | null>(null);
 const [name, setName] = useState(""); const [choice, setChoice] = useState(EMPTY_CATEGORY_CHOICE); const [keywords, setKeywords] = useState("");
 const [base64, setBase64] = useState<string | null>(null); const [optimizing, setOptimizing] = useState(false);
 const fileRef = useRef<HTMLInputElement>(null); const client = useQueryClient(); const save = useServerFn(saveSharedImage);
 const suggest = useServerFn(suggestSharedImageDetails); const [recognizing, setRecognizing] = useState(false); const [proposed, setProposed] = useState(false);
 // Ogni nuova foto o apertura invalida il riconoscimento precedente: una risposta in ritardo non tocca mai il modulo.
 const recognition = useRef(0); const lastProposal = useRef({ name: "", keywords: "" });
 const categories = useImageCategories(); const rows = categories.data ?? [];
 const nameOf = (id: string) => rows.find(row => row.id === id)?.name ?? "";
 const choiceError = categoryChoiceError(rows, choice.sectorId, choice.categoryId, choice.subcategoryId);
 const mutation = useMutation({ mutationFn: () => save({ data: { id: selected?.id ?? null, name, sector: nameOf(choice.sectorId), category: nameOf(choice.categoryId), subcategory: nameOf(choice.subcategoryId), keywords: parseKeywords(keywords), imageBase64: base64 } }), onSuccess: async () => { rememberCategoryChoice(nameOf(choice.sectorId), nameOf(choice.categoryId), nameOf(choice.subcategoryId)); await refresh(); setOpen(false); toast.success(selected && base64 ? "Foto cambiata: la precedente resta salvata" : "Immagine salvata nella galleria"); }, onError: (error: Error) => toast.error(error.message) });
 // Dopo un cambio di foto si aggiornano anche le viste dei prodotti collegati: l'identificativo resta lo stesso.
 const refresh = async () => { await client.invalidateQueries({ queryKey: ["shared-images"] }); await client.invalidateQueries({ predicate: query => query.queryKey.some(key => typeof key === "string" && key.includes("image")) }); };
 const archive = useServerFn(archiveSharedImage); const readArchived = useServerFn(listArchivedSharedImages); const restorePhoto = useServerFn(restoreSharedImagePhoto);
 const [toArchive, setToArchive] = useState<SharedImage | null>(null); const [askRestore, setAskRestore] = useState(false);
 const isSuper = access.data?.isSuper === true;
 const archived = useQuery({ queryKey: ["shared-images", "archiviate"], queryFn: () => readArchived(), enabled: isSuper });
 const archiving = useMutation({ mutationFn: (input: { id: string; archive: boolean }) => archive({ data: input }), onSuccess: async (_result, input) => { await refresh(); setToArchive(null); toast.success(input.archive ? "Immagine tolta dalla galleria: la trovi in «Archiviate»" : "Immagine ripristinata in galleria"); }, onError: (error: Error) => toast.error(error.message) });
 const restoring = useMutation({ mutationFn: (id: string) => restorePhoto({ data: { id } }), onSuccess: async () => { await refresh(); setAskRestore(false); setOpen(false); toast.success("Foto precedente ripristinata"); }, onError: (error: Error) => { setAskRestore(false); toast.error(error.message); } });
 const busy = optimizing || mutation.isPending || restoring.isPending;
 function edit(image: SharedImage | null) { setSelected(image); setName(image?.name ?? ""); setChoice(image ? categoryChoiceFromNames(rows, image.sector, image.category, image.subcategory) : lastCategoryChoice(rows)); setKeywords(image?.keywords.join(", ") ?? ""); setBase64(null); recognition.current += 1; lastProposal.current = { name: "", keywords: "" }; setRecognizing(false); setProposed(false); setOpen(true); }
 /** Propone nome, categorie e tag dalla foto: riempie solo i campi vuoti o ancora uguali alla proposta precedente; non salva nulla. */
 async function recognize(image: string) {
  const turn = ++recognition.current; const before = choice; setRecognizing(true); setProposed(false);
  try {
   const { suggestion } = await suggest({ data: { imageBase64: image } });
   if (turn !== recognition.current) return;
   if (!suggestion || !suggestion.name) { toast.info("Foto non riconosciuta: compila i campi a mano"); return; }
   const previous = lastProposal.current; const tags = suggestion.tags.join(", ");
   setName(current => current.trim() === "" || current === previous.name ? suggestion.name : current);
   setKeywords(current => current.trim() === "" || current === previous.keywords ? tags : current);
   const found = categoryChoiceFromNames(rows, suggestion.sector, suggestion.category, suggestion.subcategory);
   if (found.sectorId && found.categoryId) setChoice(current => current === before ? found : current);
   lastProposal.current = { name: suggestion.name, keywords: tags }; setProposed(true);
  } catch { if (turn === recognition.current) toast.info("Riconoscimento non disponibile: compila i campi a mano"); }
  finally { if (turn === recognition.current) setRecognizing(false); }
 }
 if (access.isPending) return <Loader2 className="h-6 w-6 animate-spin" />;
 if (access.data?.isSuper !== true) return <p role="alert">Accesso riservato al super amministratore.</p>;
 return <section className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Galleria immagini</h2><div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/cataloghi-immagini-anteprima">Cataloghi e immagini · anteprima</Link></Button><Button variant="outline" asChild><Link to="/piattaforma/caricamento-immagini">Carica più immagini</Link></Button><Button onClick={() => edit(null)}><ImagePlus />Aggiungi immagine</Button></div></header><SharedImageGallery editing onChoose={edit} onArchive={setToArchive} />
  <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle>{selected ? "Modifica immagine" : "Aggiungi immagine"}</DialogTitle></DialogHeader>
   <form className="space-y-4" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    {selected || base64 ? <img src={base64 ? `data:image/webp;base64,${base64}` : selected?.url} alt="Anteprima immagine" className="mx-auto aspect-square w-40 rounded-md object-cover" /> : null}
    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="File immagine galleria" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setOptimizing(true); try { const image = await optimizeSharedImage(file); setBase64(image); if (!selected) void recognize(image); } catch (error) { toast.error(error instanceof Error ? error.message : "Immagine non valida"); } finally { setOptimizing(false); } }} />
    <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}><ImagePlus />{selected || base64 ? "Cambia immagine" : "Scegli immagine"}</Button>
     {selected && base64 ? <Button type="button" variant="ghost" disabled={busy} onClick={() => setBase64(null)}>Tieni la foto di prima</Button> : null}
     {selected?.hasPrevious && !base64 ? <Button type="button" variant="link" className="h-auto px-0" disabled={busy} onClick={() => setAskRestore(true)}><RotateCcw />Ripristina la foto precedente</Button> : null}</div>
    {selected && base64 ? <p role="status" className="text-sm text-muted-foreground">Foto nuova pronta: sostituisce quella di prima solo con «Salva immagine». La precedente resta salvata e si può ripristinare.</p> : null}
    {!selected ? <>
     {recognizing ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Riconosco la foto e preparo nome, categorie e tag…</p> : proposed ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Sparkles className="h-4 w-4" />Campi proposti dalla foto: controllali prima di salvare.</p> : null}</> : null}
    <div className="space-y-1"><Label htmlFor="library-name">Nome</Label><Input id="library-name" required maxLength={60} value={name} disabled={busy} onChange={e => setName(e.target.value)} /></div>
    {categories.isError ? <div role="alert" className="space-y-2 text-sm text-destructive"><p>Impossibile leggere l’elenco delle categorie.</p><Button type="button" variant="outline" onClick={() => void categories.refetch()}>Riprova</Button></div> : <ImageCategoryFields rows={rows} value={choice} disabled={busy || categories.isPending} onChange={setChoice} />}
    <div className="space-y-1"><Label htmlFor="library-keywords">Tag</Label><Input id="library-keywords" placeholder="separati da virgola, es. scarola, riccia" value={keywords} disabled={busy} onChange={e => setKeywords(e.target.value)} /><p className="text-xs text-muted-foreground">Parole con cui gli utenti trovano l’immagine, al massimo 10.</p></div>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Annulla</Button><Button type="submit" disabled={busy || (!selected && !base64) || choiceError !== null}>{busy ? <Loader2 className="animate-spin" /> : <Save />}Salva immagine</Button></div>
   </form>
  </DialogContent></Dialog>
  {archived.data && archived.data.total > 0 ? <Collapsible className="border-t border-border pt-4">
   <CollapsibleTrigger asChild><Button variant="outline" className="group"><Archive />Archiviate ({archived.data.total})<ChevronDown className="transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" /></Button></CollapsibleTrigger>
   <CollapsibleContent className="pt-3"><p className="pb-2 text-sm text-muted-foreground">Immagini tolte dalla galleria, non cancellate: i prodotti già collegati continuano a mostrarle.</p>
    <ul aria-label="Immagini archiviate" className="divide-y divide-border rounded-lg border border-border">{archived.data.items.map(image => <li key={image.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 p-2">
     {image.url ? <img src={image.url} alt="" width={48} height={48} className="aspect-square w-12 rounded-md object-cover" /> : <span className="aspect-square w-12 rounded-md bg-muted" />}
     <span className="min-w-0"><span className="block break-words font-semibold">{image.name}</span><span className="block break-words text-xs text-muted-foreground">{image.path}</span></span>
     <Button variant="outline" size="sm" disabled={archiving.isPending} aria-label={`Ripristina ${image.name}`} onClick={() => archiving.mutate({ id: image.id, archive: false })}><RotateCcw />Ripristina</Button>
    </li>)}</ul>
    {archived.data.total > archived.data.items.length ? <p className="pt-2 text-xs text-muted-foreground">Mostrate le {archived.data.items.length} archiviate più recenti.</p> : null}
   </CollapsibleContent>
  </Collapsible> : null}
  <AlertDialog open={toArchive !== null} onOpenChange={value => { if (!value && !archiving.isPending) setToArchive(null); }}><AlertDialogContent>
   <AlertDialogHeader><AlertDialogTitle>Togliere questa immagine dalla galleria?</AlertDialogTitle><AlertDialogDescription>{toArchive ? `«${toArchive.name}». ` : ""}Non viene cancellata: puoi ripristinarla quando vuoi.</AlertDialogDescription></AlertDialogHeader>
   <AlertDialogFooter><AlertDialogCancel disabled={archiving.isPending}>Annulla</AlertDialogCancel><AlertDialogAction disabled={archiving.isPending} onClick={e => { e.preventDefault(); if (toArchive) archiving.mutate({ id: toArchive.id, archive: true }); }}>{archiving.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}Togli dalla galleria</AlertDialogAction></AlertDialogFooter>
  </AlertDialogContent></AlertDialog>
  <AlertDialog open={askRestore} onOpenChange={value => { if (!value && !restoring.isPending) setAskRestore(false); }}><AlertDialogContent>
   <AlertDialogHeader><AlertDialogTitle>Ripristinare la foto precedente?</AlertDialogTitle><AlertDialogDescription>Torna la foto di prima su questa immagine e sui prodotti collegati. Quella attuale resta salvata come precedente.</AlertDialogDescription></AlertDialogHeader>
   <AlertDialogFooter><AlertDialogCancel disabled={restoring.isPending}>Annulla</AlertDialogCancel><AlertDialogAction disabled={restoring.isPending} onClick={e => { e.preventDefault(); if (selected) restoring.mutate(selected.id); }}>{restoring.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}Ripristina</AlertDialogAction></AlertDialogFooter>
  </AlertDialogContent></AlertDialog>
 </section>;
}
