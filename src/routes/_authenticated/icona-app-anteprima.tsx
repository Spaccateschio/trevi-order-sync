import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ImageUp, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_NAME_MAX, checkAppIcon, checkAppName, type AppIconCheck } from "@/lib/app-icon";
import { cn } from "@/lib/utils";

const title = "Icona e nome dell’app — Anteprima";
const description = "Anteprima con dati finti della sezione per cambiare icona e nome dell’app.";

export const Route = createFileRoute("/_authenticated/icona-app-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AppIconPreview,
});

const DEFAULT_ICON = "/icon-512.png";
const DEFAULT_NAME = "Suitefficio";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Immagine non leggibile"));
    img.src = url;
  });
}

/** Porta l'immagine a un quadrato 512: se non è quadrata la centra su fondo blu notte, senza tagliarla. */
function toSquare(img: HTMLImageElement): string {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return img.src;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--sidebar").trim() || "black";
  ctx.fillRect(0, 0, size, size);
  const square = img.naturalWidth === img.naturalHeight;
  const box = square ? size : size * 0.8;
  const ratio = Math.min(box / img.naturalWidth, box / img.naturalHeight);
  const w = img.naturalWidth * ratio;
  const h = img.naturalHeight * ratio;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  return canvas.toDataURL("image/png");
}

function AppIconPreview() {
  // Solo stato locale: nulla viene caricato o salvato finché il collegamento reale non è approvato.
  const [name, setName] = useState(DEFAULT_NAME);
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [check, setCheck] = useState<AppIconCheck | null>(null);
  const [saved, setSaved] = useState({ name: DEFAULT_NAME, icon: DEFAULT_ICON });
  const fileRef = useRef<HTMLInputElement>(null);
  const nameError = checkAppName(name);
  const dirty = name.trim() !== saved.name || icon !== saved.icon;

  async function onFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const result = checkAppIcon({ type: file.type, width: img.naturalWidth, height: img.naturalHeight });
      setCheck(result);
      if (result.outcome !== "rifiutata") setIcon(toSquare(img));
    } catch {
      setCheck({ outcome: "rifiutata", message: "Non riesco a leggere questa immagine: prova con un file PNG o JPG." });
    } finally {
      URL.revokeObjectURL(url);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <AppShell title="Icona e nome dell’app" description="Anteprima con dati finti: nulla viene salvato.">
      <p className="rounded-lg border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
        Questa è un’anteprima per gli amministratori della piattaforma. Puoi provare a cambiare nome e immagine: le modifiche restano solo su questa pagina.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="dati-app" className="rounded-lg border border-border bg-card p-4">
          <h2 id="dati-app" className="text-base font-semibold">Nome e immagine</h2>
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="nome-app">Nome sotto l’icona</Label>
            <Input id="nome-app" value={name} maxLength={APP_NAME_MAX + 8} onChange={(e) => setName(e.target.value)} aria-invalid={!!nameError} aria-describedby="nome-app-aiuto" className="min-h-11" />
            <p id="nome-app-aiuto" className={cn("text-xs", nameError ? "text-destructive" : "text-muted-foreground")}>{nameError ?? `${name.trim().length}/${APP_NAME_MAX} caratteri`}</p>
          </div>

          <div className="mt-4 space-y-2">
            <Label htmlFor="icona-app">Immagine dell’icona</Label>
            <p className="text-xs text-muted-foreground">Meglio un quadrato da 512×512 o più, in PNG. Se non è quadrata la adatto io; se è troppo piccola ti avviso.</p>
            <input ref={fileRef} id="icona-app" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={() => fileRef.current?.click()}><ImageUp className="h-4 w-4" />Carica o sostituisci</Button>
              <Button type="button" variant="ghost" className="min-h-11" disabled={icon === DEFAULT_ICON} onClick={() => { setIcon(DEFAULT_ICON); setCheck(null); }}><RotateCcw className="h-4 w-4" />Usa l’icona predefinita</Button>
            </div>
            {check ? (
              <p role="status" className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-sm", check.outcome === "rifiutata" ? "border-destructive text-destructive" : "border-border text-foreground")}>
                {check.outcome === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
                <span>{check.message}</span>
              </p>
            ) : null}
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
            <Button type="button" className="min-h-11" disabled={!dirty || !!nameError} onClick={() => { setSaved({ name: name.trim(), icon }); toast.success("Anteprima: in questa prova non viene salvato nulla."); }}>Salva</Button>
            <span className="text-xs text-muted-foreground">{dirty ? "Modifiche non salvate" : "Nessuna modifica"}</span>
          </div>
        </section>

        <section aria-labelledby="come-appare" className="rounded-lg border border-border bg-card p-4">
          <h2 id="come-appare" className="text-base font-semibold">Come apparirà</h2>
          <div className="mt-4 flex flex-wrap justify-around gap-6 rounded-lg bg-muted p-6">
            <figure className="flex w-24 flex-col items-center gap-2">
              <img src={icon} alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-[22%] shadow-md" />
              <figcaption className="w-full truncate text-center text-xs font-medium">{name.trim() || "—"}</figcaption>
              <span className="text-[11px] text-muted-foreground">iPhone</span>
            </figure>
            <figure className="flex w-24 flex-col items-center gap-2">
              <img src={icon} alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-full shadow-md" />
              <figcaption className="w-full truncate text-center text-xs font-medium">{name.trim() || "—"}</figcaption>
              <span className="text-[11px] text-muted-foreground">Android</span>
            </figure>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-md border border-border px-3 py-2 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p><span className="font-semibold">Su iPhone l’icona già installata non cambia.</span> Per vedere quella nuova bisogna rimuovere l’app dalla schermata Home e installarla di nuovo. Lo stesso vale per il nome. Su Android l’aggiornamento può richiedere qualche giorno oppure la reinstallazione.</p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Se non viene caricata nessuna immagine si usa l’icona predefinita blu notte e ocra.</p>
        </section>
      </div>
    </AppShell>
  );
}
