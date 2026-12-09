import { ChevronDown, ImageUp, Info, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Anteprima: stato solo in memoria, nessuna immagine caricata o salvata. */
type IconKey = "app" | "admin";
type IconDraft = { name: string; image: string | null; warning: string | null };

const NAME_MAX = 15;
const MIN_SIDE = 512;
const DEFAULTS: Record<IconKey, { title: string; who: string; name: string; image: string }> = {
  app: { title: "Suitefficio", who: "La vedono tutte le aziende e i loro collaboratori.", name: "Suitefficio", image: "/icon-512.png" },
  admin: { title: "Amministrazione", who: "La vede solo chi entra nell'area riservata.", name: "Amministrazione", image: "/icon-admin-512.png" },
};
const KEYS: IconKey[] = ["app", "admin"];
const FOCUS = "focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className={cn("group -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground", FOCUS)}>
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

function readSide(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("immagine non leggibile"));
    img.src = url;
  });
}

export function PlatformAppIconsMockup() {
  const [drafts, setDrafts] = useState<Record<IconKey, IconDraft>>({
    app: { name: DEFAULTS.app.name, image: null, warning: null },
    admin: { name: DEFAULTS.admin.name, image: null, warning: null },
  });
  const urls = useRef<string[]>([]);
  useEffect(() => () => { urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const patch = (key: IconKey, value: Partial<IconDraft>) => setDrafts((d) => ({ ...d, [key]: { ...d[key], ...value } }));
  const changed = KEYS.some((k) => drafts[k].image !== null || drafts[k].name.trim() !== DEFAULTS[k].name);

  async function choose(key: IconKey, file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast.error("Scegli un'immagine PNG, JPG o WebP.");
      return;
    }
    const url = URL.createObjectURL(file);
    urls.current.push(url);
    try {
      const { width, height } = await readSide(url);
      if (Math.min(width, height) < MIN_SIDE) {
        toast.error(`Immagine troppo piccola: servono almeno ${MIN_SIDE} × ${MIN_SIDE} punti.`);
        return;
      }
      patch(key, { image: url, warning: width === height ? null : "Non è quadrata: sul telefono viene ritagliata al centro." });
    } catch {
      toast.error("Non riesco a leggere questa immagine.");
    }
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-xl font-semibold">Icone dell'app</h1>
          <Badge variant="outline">Anteprima · nulla viene salvato</Badge>
        </div>
        <Hint label="Come funziona">
          <p>Qui scegli l'immagine e il nome che compaiono sulla schermata del telefono, del tablet o del computer quando qualcuno aggiunge l'app.</p>
          <p>Chi ha già l'icona sul dispositivo continua a vedere quella vecchia: per avere la nuova deve toglierla e aggiungerla di nuovo, soprattutto su iPhone.</p>
          <p>Immagine quadrata, almeno {MIN_SIDE} × {MIN_SIDE} punti, senza testo piccolo: sul telefono gli angoli vengono arrotondati.</p>
        </Hint>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
        <ul className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {KEYS.map((key) => <IconEditor key={key} iconKey={key} draft={drafts[key]} onName={(name) => patch(key, { name })} onFile={(f) => choose(key, f)} onReset={() => patch(key, { name: DEFAULTS[key].name, image: null, warning: null })} />)}
        </ul>

        <section aria-label="Come appare sul telefono" className="mx-auto w-full max-w-64 space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Come appare sul telefono</h2>
          <div className="rounded-[2rem] border-4 border-sidebar bg-linear-to-b from-stage-working/40 to-accent/40 p-4 pb-8 shadow-sm">
            <div className="mx-auto mb-5 h-1.5 w-16 rounded-full bg-sidebar/60" aria-hidden />
            <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
              {KEYS.map((key) => (
                <li key={key} className="min-w-0 text-center">
                  <img
                    key={drafts[key].image ?? "default"} src={drafts[key].image ?? DEFAULTS[key].image} alt="" width={56} height={56}
                    className="mx-auto h-14 w-14 rounded-2xl object-cover shadow-sm animate-in zoom-in-75 fade-in duration-300 motion-reduce:animate-none"
                  />
                  <span className="mt-1 block truncate text-[11px] font-medium text-foreground">{drafts[key].name.trim() || "Senza nome"}</span>
                </li>
              ))}
              {[0, 1, 2, 3].map((i) => (
                <li key={i} aria-hidden>
                  <span className="mx-auto block h-14 w-14 rounded-2xl bg-background/60" />
                  <span className="mx-auto mt-2 block h-2 w-10 rounded-full bg-background/60" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button className="min-h-11" disabled={!changed} onClick={() => toast.success("Anteprima: nulla è stato salvato.")}>Salva le icone</Button>
        {!changed && <p className="text-sm text-muted-foreground">Cambia un'immagine o un nome per provare.</p>}
      </div>
    </div>
  );
}

function IconEditor({ iconKey, draft, onName, onFile, onReset }: {
  iconKey: IconKey; draft: IconDraft; onName: (name: string) => void; onFile: (file: File | undefined) => void; onReset: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const base = DEFAULTS[iconKey];
  const isDefault = draft.image === null && draft.name.trim() === base.name;
  return (
    <li className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <img key={draft.image ?? "default"} src={draft.image ?? base.image} alt={`Icona attuale di ${base.title}`} width={64} height={64} className="h-16 w-16 rounded-2xl object-cover shadow-sm animate-in zoom-in-75 fade-in duration-300 motion-reduce:animate-none" />
        <div className="min-w-0">
          <h2 className="break-words font-semibold">{base.title}</h2>
          <p className="text-sm text-muted-foreground">{base.who}</p>
        </div>
      </div>
      {draft.warning && <p className="text-sm text-destructive" role="status">{draft.warning}</p>}
      <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>Nome sotto l'icona</Label>
        <Input id={`${id}-name`} className="min-h-11" maxLength={NAME_MAX} value={draft.name} onChange={(e) => onName(e.target.value)} />
        <p className="text-xs text-muted-foreground">{draft.name.length}/{NAME_MAX} caratteri: i nomi lunghi vengono tagliati dal telefono.</p>
      </div>
      <input ref={input} id={`${id}-file`} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={`Immagine per ${base.title}`} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => input.current?.click()}><ImageUp className="h-4 w-4" aria-hidden />Scegli immagine</Button>
        <Button variant="ghost" className="min-h-11" disabled={isDefault} onClick={onReset}><RotateCcw className="h-4 w-4" aria-hidden />Ripristina</Button>
      </div>
    </li>
  );
}
