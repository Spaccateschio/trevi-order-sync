import { ChevronDown, Image as ImageIcon, ImageUp, Info, Search } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_CATEGORIES, LIBRARY_NAME_MAX, LIBRARY_SIDE, searchLibrary } from "@/lib/image-library";
import { cn } from "@/lib/utils";
import { DEMO_CATEGORIES, type DemoLibraryImage } from "./image-library-demo-data";

/** Parti condivise dalle due anteprime della libreria immagini: solo presentazione, nessun salvataggio. */
export const FOCUS = "focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";
const TONES = [
  "bg-stage-ready/25 text-stage-ready", "bg-accent/35 text-accent-foreground", "bg-stage-working/25 text-stage-working",
  "bg-primary/15 text-primary", "bg-stage-todo/30 text-foreground", "bg-destructive/15 text-destructive",
] as const;

export function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className={cn("group -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-left text-sm font-medium text-muted-foreground hover:text-foreground", FOCUS)}>
        <Info className="h-4 w-4 shrink-0" aria-hidden />
        {label}
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
        <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3 text-sm text-muted-foreground">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Immagine finta: immagine di esempio o file scelto in questa pagina; senza immagine, un simbolo neutro (mai lettere). */
export function LibraryTile({ name, tone, url, className }: { name: string; tone: number; url: string | null; className?: string }) {
  return (
    <span className={cn("@container flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl", TONES[tone % TONES.length] ?? "bg-muted", className)}>
      {url ? (
        <img key={url} src={url} alt="" width={LIBRARY_SIDE} height={LIBRARY_SIDE} className="h-full w-full object-cover animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none" />
      ) : (
        <ImageIcon aria-hidden className="h-2/5 w-2/5 opacity-60" />
      )}
    </span>
  );
}

export type OptimizedImage = { url: string; byteSize: number; sourceBytes: number; checksum: string };

/** Ottimizzazione vera nel browser: ritaglio quadrato al centro, lato fisso, formato leggero. Nulla viene inviato. */
export async function optimizeForLibrary(file: File): Promise<OptimizedImage> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Usa un'immagine JPG, PNG o WEBP.");
  if (!file.size || file.size > 12 * 1024 * 1024) throw new Error("Il file deve essere inferiore a 12 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Il file non è un'immagine valida.");
  }
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (side < 256) throw new Error("Immagine troppo piccola: servono almeno 256 punti per lato.");
    const canvas = document.createElement("canvas");
    canvas.width = LIBRARY_SIDE;
    canvas.height = LIBRARY_SIDE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossibile elaborare l'immagine.");
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, LIBRARY_SIDE, LIBRARY_SIDE);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.8));
    if (!blob) throw new Error("Il browser non riesce a creare l'immagine ottimizzata.");
    const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    const checksum = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    return { url: URL.createObjectURL(blob), byteSize: blob.size, sourceBytes: file.size, checksum };
  } finally {
    bitmap.close();
  }
}

export function FilePickButton({ label, onFile, variant = "outline", disabled = false }: { label: string; onFile: (file: File) => void; variant?: "outline" | "default" | "ghost"; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file); }} />
      <Button type="button" variant={variant} className="min-h-11" disabled={disabled} onClick={() => input.current?.click()}><ImageUp className="h-4 w-4" aria-hidden />{label}</Button>
    </>
  );
}

export type EntryDraft = { name: string; category: string; keywords: string };

export function EntryFields({ value, onChange }: { value: EntryDraft; onChange: (value: EntryDraft) => void }) {
  const id = useId();
  return (
    <div className="grid gap-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-name`}>Nome</Label>
        <Input id={`${id}-name`} className="min-h-11" maxLength={LIBRARY_NAME_MAX} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-category`}>Categoria</Label>
        <Select value={value.category} onValueChange={(category) => onChange({ ...value, category })}>
          <SelectTrigger id={`${id}-category`} className="min-h-11"><SelectValue placeholder="Scegli" /></SelectTrigger>
          <SelectContent>{DEMO_CATEGORIES.map((c) => <SelectItem key={c} value={c} className="min-h-11">{c}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-keywords`}>Parole chiave</Label>
        <Input id={`${id}-keywords`} className="min-h-11" placeholder="separate da virgola" value={value.keywords} onChange={(e) => onChange({ ...value, keywords: e.target.value })} />
      </div>
    </div>
  );
}

/** Ricerca, filtro per categoria e griglia: la scelta è sempre dell'utente, nessun suggerimento automatico. */
export function LibraryBrowser({ items, onPick, selectedId = null, usage }: {
  items: DemoLibraryImage[]; onPick: (item: DemoLibraryImage) => void; selectedId?: string | null; usage?: (item: DemoLibraryImage) => number;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);
  const id = useId();
  const found = searchLibrary(items, query, category);
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Label htmlFor={`${id}-q`} className="sr-only">Cerca nella libreria</Label>
        <Input id={`${id}-q`} type="search" className="min-h-11 pl-9" placeholder="Cerca per nome o parola chiave" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="Categorie">
        {[ALL_CATEGORIES, ...DEMO_CATEGORIES].map((c) => (
          <li key={c}>
            <button type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
              className={cn("min-h-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none", FOCUS,
                category === c ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>
              {c === ALL_CATEGORIES ? "Tutte" : c}
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nessuna immagine trovata.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {found.map((item) => (
            <li key={item.id} className="min-w-0">
              <button type="button" onClick={() => onPick(item)} aria-pressed={selectedId === item.id} aria-label={`${item.name}, ${item.category}`}
                className={cn("@container w-full cursor-pointer space-y-1 rounded-xl border border-border bg-card p-1.5 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transform-none motion-reduce:transition-none", FOCUS,
                  selectedId === item.id && "ring-2 ring-primary/60")}>
                <LibraryTile name={item.name} tone={item.tone} url={item.url} />
                <span className="block break-words text-xs font-semibold leading-tight">{item.name}</span>
                <span className="flex flex-wrap items-center gap-1">
                  <Badge variant="outline" className="px-1.5 text-[10px]">{item.category}</Badge>
                  {usage && usage(item) > 0 && <span className="text-[10px] text-muted-foreground">{usage(item)} prodotti</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
