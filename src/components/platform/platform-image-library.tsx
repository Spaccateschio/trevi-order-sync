import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, Loader2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SharedImageGallery, type SharedImage } from "@/components/images/shared-image-gallery";
import { getPlatformAccess } from "@/lib/platform.functions";
import { saveSharedImage } from "@/lib/shared-images.functions";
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
 const mutation = useMutation({ mutationFn: () => save({ data: { id: selected?.id ?? null, name, sector: nameOf(choice.sectorId), category: nameOf(choice.categoryId), subcategory: nameOf(choice.subcategoryId), keywords: parseKeywords(keywords), imageBase64: base64 } }), onSuccess: async () => { rememberCategoryChoice(nameOf(choice.sectorId), nameOf(choice.categoryId), nameOf(choice.subcategoryId)); await client.invalidateQueries({ queryKey: ["shared-images"] }); setOpen(false); toast.success("Immagine salvata nella galleria"); }, onError: (error: Error) => toast.error(error.message) });
 const busy = optimizing || mutation.isPending;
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
 return <section className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Galleria immagini</h2><div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/cataloghi-immagini-anteprima">Cataloghi e immagini · anteprima</Link></Button><Button variant="outline" asChild><Link to="/caricamento-immagini-anteprima">Carica più immagini · anteprima</Link></Button><Button onClick={() => edit(null)}><ImagePlus />Aggiungi immagine</Button></div></header><SharedImageGallery editing onChoose={edit} />
  <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle>{selected ? "Modifica immagine" : "Aggiungi immagine"}</DialogTitle></DialogHeader>
   <form className="space-y-4" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    {selected || base64 ? <img src={selected?.url ?? `data:image/webp;base64,${base64}`} alt="Anteprima immagine" className="mx-auto aspect-square w-40 rounded-md object-cover" /> : null}
    {!selected ? <><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="File immagine galleria" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setOptimizing(true); try { const image = await optimizeSharedImage(file); setBase64(image); void recognize(image); } catch (error) { toast.error(error instanceof Error ? error.message : "Immagine non valida"); } finally { setOptimizing(false); } }} /><Button type="button" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}><ImagePlus />{base64 ? "Cambia immagine" : "Scegli immagine"}</Button>
     {recognizing ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Riconosco la foto e preparo nome, categorie e tag…</p> : proposed ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Sparkles className="h-4 w-4" />Campi proposti dalla foto: controllali prima di salvare.</p> : null}</> : null}
    <div className="space-y-1"><Label htmlFor="library-name">Nome</Label><Input id="library-name" required maxLength={60} value={name} disabled={busy} onChange={e => setName(e.target.value)} /></div>
    {categories.isError ? <div role="alert" className="space-y-2 text-sm text-destructive"><p>Impossibile leggere l’elenco delle categorie.</p><Button type="button" variant="outline" onClick={() => void categories.refetch()}>Riprova</Button></div> : <ImageCategoryFields rows={rows} value={choice} disabled={busy || categories.isPending} onChange={setChoice} />}
    <div className="space-y-1"><Label htmlFor="library-keywords">Tag</Label><Input id="library-keywords" placeholder="separati da virgola, es. scarola, riccia" value={keywords} disabled={busy} onChange={e => setKeywords(e.target.value)} /><p className="text-xs text-muted-foreground">Parole con cui gli utenti trovano l’immagine, al massimo 10.</p></div>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Annulla</Button><Button type="submit" disabled={busy || (!selected && !base64) || choiceError !== null}>{busy ? <Loader2 className="animate-spin" /> : <Save />}Salva immagine</Button></div>
   </form>
  </DialogContent></Dialog>
 </section>;
}
