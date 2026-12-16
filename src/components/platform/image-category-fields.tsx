import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { categoryChildren, type LibraryCategory } from "@/lib/image-library";
import { addSharedImageCategory, listSharedImageCategories } from "@/lib/shared-images.functions";

export type CategoryChoice = { sectorId: string; categoryId: string; subcategoryId: string };
export const EMPTY_CATEGORY_CHOICE: CategoryChoice = { sectorId: "", categoryId: "", subcategoryId: "" };
const NONE = "__nessuna";

export function useImageCategories() {
  const read = useServerFn(listSharedImageCategories);
  return useQuery({ queryKey: ["shared-image-categories"], queryFn: () => read(), staleTime: 5 * 60 * 1000 });
}

/** Nomi salvati sull'immagine → voci dell'elenco; un nome non più in elenco lascia il menu vuoto, da scegliere di nuovo. */
export function categoryChoiceFromNames(rows: readonly LibraryCategory[], sector: string | null, category: string, subcategory: string | null): CategoryChoice {
  const pick = (parentId: string | null, name: string | null) => (name ? categoryChildren(rows, parentId).find((row) => row.name.toLowerCase() === name.toLowerCase())?.id ?? "" : "");
  const sectorId = pick(null, sector);
  const categoryId = sectorId ? pick(sectorId, category) : "";
  return { sectorId, categoryId, subcategoryId: categoryId ? pick(categoryId, subcategory) : "" };
}

const LAST_CHOICE_KEY = "platform-image-library:last-category";

/** Ultima scelta salvata su questo dispositivo: solo una comodità di compilazione, mai un dato condiviso. */
export function rememberCategoryChoice(sector: string | null, category: string | null, subcategory: string | null) {
  try { window.localStorage.setItem(LAST_CHOICE_KEY, JSON.stringify({ sector, category, subcategory })); } catch { /* memoria del browser non disponibile */ }
}

/** Da chiamare solo in un gestore di eventi (legge la memoria del browser). Voci non più in elenco restano vuote. */
export function lastCategoryChoice(rows: readonly LibraryCategory[]): CategoryChoice {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(LAST_CHOICE_KEY) ?? "null");
    if (!saved || typeof saved !== "object") return EMPTY_CATEGORY_CHOICE;
    const text = (key: string) => { const value = (saved as Record<string, unknown>)[key]; return typeof value === "string" ? value : null; };
    return categoryChoiceFromNames(rows, text("sector"), text("category") ?? "", text("subcategory"));
  } catch { return EMPTY_CATEGORY_CHOICE; }
}

type LevelProps = { id: string; label: string; addLabel: string; placeholder: string; options: LibraryCategory[]; value: string; optional?: boolean; parentId: string | null; locked: boolean; disabled: boolean; onChange: (id: string) => void };

function Level({ id, label, addLabel, placeholder, options, value, optional = false, parentId, locked, disabled, onChange }: LevelProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const client = useQueryClient();
  const add = useServerFn(addSharedImageCategory);
  const mutation = useMutation({
    mutationFn: () => add({ data: { name, parentId } }),
    onSuccess: async (result) => {
      await client.invalidateQueries({ queryKey: ["shared-image-categories"] });
      onChange(result.id);
      setAdding(false);
      setName("");
      toast.success(`${label} aggiunta all’elenco`);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const off = disabled || locked || mutation.isPending;
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}{optional ? <span className="font-normal text-muted-foreground"> · facoltativa</span> : null}</Label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Select value={value || (optional && !locked ? NONE : "")} disabled={off} onValueChange={(next) => onChange(next === NONE ? "" : next)}>
          <SelectTrigger id={id} className="min-w-0"><SelectValue placeholder={locked ? placeholder : options.length ? "Scegli" : "Nessuna voce: aggiungine una"} /></SelectTrigger>
          <SelectContent>
            {optional ? <SelectItem value={NONE}>Nessuna</SelectItem> : null}
            {options.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" size="icon" disabled={off} aria-label={addLabel} title={addLabel} onClick={() => setAdding((open) => !open)}>{adding ? <X /> : <Plus />}</Button>
      </div>
      {adding && !locked ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
          <Input autoFocus aria-label={addLabel} placeholder={addLabel} maxLength={60} value={name} disabled={mutation.isPending} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (name.trim()) mutation.mutate(); } }} />
          <Button type="button" disabled={!name.trim() || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <Check />}Aggiungi</Button>
        </div>
      ) : null}
    </div>
  );
}

/** Tre menu a tendina in cascata: cambiare un livello azzera quelli sotto; le voci nuove si aggiungono all'elenco condiviso. */
export function ImageCategoryFields({ rows, value, disabled, onChange }: { rows: readonly LibraryCategory[]; value: CategoryChoice; disabled: boolean; onChange: (value: CategoryChoice) => void }) {
  return (
    <>
      <Level id="library-sector" label="Settore" addLabel="Nuovo settore" placeholder="Scegli" options={categoryChildren(rows, null)} value={value.sectorId} parentId={null} locked={false} disabled={disabled}
        onChange={(sectorId) => onChange({ sectorId, categoryId: "", subcategoryId: "" })} />
      <Level id="library-category" label="Categoria" addLabel="Nuova categoria" placeholder="Scegli prima il settore" options={value.sectorId ? categoryChildren(rows, value.sectorId) : []} value={value.categoryId} parentId={value.sectorId || null} locked={!value.sectorId} disabled={disabled}
        onChange={(categoryId) => onChange({ ...value, categoryId, subcategoryId: "" })} />
      <Level id="library-subcategory" label="Sottocategoria" addLabel="Nuova sottocategoria" placeholder="Scegli prima la categoria" optional options={value.categoryId ? categoryChildren(rows, value.categoryId) : []} value={value.subcategoryId} parentId={value.categoryId || null} locked={!value.categoryId} disabled={disabled}
        onChange={(subcategoryId) => onChange({ ...value, subcategoryId })} />
    </>
  );
}
