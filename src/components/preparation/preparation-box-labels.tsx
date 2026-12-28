import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Minus, Plus, Settings2, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  BOX_LABEL_FIELDS,
  BOX_LABEL_MAX_MM,
  BOX_LABEL_MAX_PACKAGES,
  BOX_LABEL_MIN_MM,
  BOX_LABEL_PRESETS,
  boxLabelBaseMm,
  boxLabelCount,
  boxLabelLines,
  boxLabelPackages,
  boxLabelsHtml,
  loadBoxLabelSettings,
  sanitizeBoxLabelSettings,
  saveBoxLabelSettings,
  type BoxLabelOrder,
  type BoxLabelSettings,
} from "@/lib/preparation-labels";
import { cn } from "@/lib/utils";
import { printHtml } from "./preparation-print";

/** Stessa lettura e lo stesso salvataggio per il foglio di stampa e la pagina delle Impostazioni. */
export function useBoxLabelSettingsEditor(open = true) {
  const [settings, setSettings] = useState<BoxLabelSettings>(() => sanitizeBoxLabelSettings(null));
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  useEffect(() => {
    if (!open) return;
    const loaded = loadBoxLabelSettings();
    setSettings(loaded);
    setWidth(String(loaded.widthMm));
    setHeight(String(loaded.heightMm));
  }, [open]);

  const update = (next: BoxLabelSettings) => {
    setSettings(next);
    saveBoxLabelSettings(next);
  };
  const setSize = (w: string, h: string) => {
    setWidth(w);
    setHeight(h);
    const next = sanitizeBoxLabelSettings({ ...settings, widthMm: w, heightMm: h });
    // Mentre si scrive si salva solo una misura valida; il campo resta com'è.
    if (String(next.widthMm) === w.trim() && String(next.heightMm) === h.trim()) update(next);
  };
  const sizeValid = String(settings.widthMm) === width.trim() && String(settings.heightMm) === height.trim();
  return { settings, width, height, sizeValid, update, setSize };
}

/** Misura, contenuti e numerazione: controlli condivisi, senza anteprima né numero di colli. */
export function BoxLabelSettingsControls({
  settings,
  width,
  height,
  sizeValid,
  packages,
  onSize,
  onChange,
}: {
  settings: BoxLabelSettings;
  width: string;
  height: string;
  sizeValid: boolean;
  packages: number;
  onSize: (width: string, height: string) => void;
  onChange: (next: BoxLabelSettings) => void;
}) {
  return (
    <>
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Misura dell’etichetta (mm)</span>
            <div className="grid grid-cols-4 gap-1.5">
              {BOX_LABEL_PRESETS.map((p) => {
                const active = sizeValid && settings.widthMm === p.widthMm && settings.heightMm === p.heightMm;
                return (
                  <Button
                    key={`${p.widthMm}x${p.heightMm}`}
                    variant={active ? "default" : "outline"}
                    className="h-10 px-1 text-xs"
                    aria-pressed={active}
                    onClick={() => onSize(String(p.widthMm), String(p.heightMm))}
                  >
                    {p.widthMm}×{p.heightMm}
                  </Button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-0.5 text-xs">
                Larghezza
                <Input
                  aria-label="Larghezza in millimetri"
                  inputMode="numeric"
                  className="h-10"
                  value={width}
                  onChange={(e) => onSize(e.target.value.replace(/\D/g, ""), height)}
                />
              </label>
              <label className="space-y-0.5 text-xs">
                Altezza
                <Input
                  aria-label="Altezza in millimetri"
                  inputMode="numeric"
                  className="h-10"
                  value={height}
                  onChange={(e) => onSize(width, e.target.value.replace(/\D/g, ""))}
                />
              </label>
            </div>
            {!sizeValid && (
              <p role="alert" className="text-xs text-destructive">
                Scrivi una misura tra {BOX_LABEL_MIN_MM} e {BOX_LABEL_MAX_MM} mm.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium">Cosa stampare</span>
            <div className="grid grid-cols-2 gap-x-2">
              {BOX_LABEL_FIELDS.map((field) => (
                <label key={field.key} className="flex min-h-10 items-center gap-2 text-xs">
                  <Checkbox
                    checked={settings.fields[field.key]}
                    onCheckedChange={(v) =>
                      onChange({ ...settings, fields: { ...settings.fields, [field.key]: v === true } })
                    }
                  />
                  {field.label}
                </label>
              ))}
            </div>
            <label className="flex min-h-10 items-center gap-2 border-t border-border pt-1 text-xs">
              <Checkbox
                checked={settings.perBox}
                onCheckedChange={(v) => onChange({ ...settings, perBox: v === true })}
              />
              Un’etichetta per ogni collo («Collo 1 di {packages}»)
            </label>
          </div>
    </>
  );
}

/** Foglio dal basso: quanti colli, misura dell'etichetta e cosa stamparci. Non scrive nulla sull'ordine. */
export function PreparationBoxLabelsSheet({
  order,
  onClose,
}: {
  order: BoxLabelOrder | null;
  onClose: () => void;
}) {
  const open = order !== null;
  const { settings, width, height, sizeValid, update, setSize } = useBoxLabelSettingsEditor(open);
  const [packages, setPackages] = useState(1);
  useEffect(() => {
    if (open) setPackages(1);
  }, [open]);
  const anyField = Object.values(settings.fields).some(Boolean);
  const count = boxLabelCount(packages, settings);
  const preview = order ? boxLabelLines(order, settings, 1, packages) : [];
  const base = boxLabelBaseMm(settings, preview.length);
  // Anteprima in scala: al massimo 220 px di larghezza e 120 px di altezza.
  const scale = Math.min(220 / settings.widthMm, 120 / settings.heightMm);

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[92dvh] w-full max-w-[420px] flex-col gap-3 rounded-t-xl p-4"
      >
        <SheetHeader className="shrink-0 space-y-0 pr-8 text-left">
          <SheetTitle>Etichette box</SheetTitle>
          <SheetDescription className="truncate text-xs text-foreground">
            {order?.customer}
          </SheetDescription>
        </SheetHeader>
        <Button asChild variant="link" size="sm" className="h-7 shrink-0 self-start px-0 text-xs">
          <Link to="/impostazioni/etichette-box" search={order ? { ordine: order.id } : {}}>
            <Settings2 className="size-3.5" />
            Impostazioni etichette
          </Link>
        </Button>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">Quanti colli?</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="size-11"
                aria-label="Un collo in meno"
                disabled={packages <= 1}
                onClick={() => setPackages((n) => boxLabelPackages(n - 1))}
              >
                <Minus className="size-4" />
              </Button>
              <Input
                aria-label="Quanti colli"
                inputMode="numeric"
                className="h-11 w-16 text-center text-lg font-semibold"
                value={String(packages)}
                onChange={(e) => setPackages(boxLabelPackages(e.target.value.replace(/\D/g, "")))}
              />
              <Button
                variant="outline"
                size="icon"
                className="size-11"
                aria-label="Un collo in più"
                disabled={packages >= BOX_LABEL_MAX_PACKAGES}
                onClick={() => setPackages((n) => boxLabelPackages(n + 1))}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </div>

          <div className="flex justify-center rounded-md bg-muted p-2">
            <div
              data-testid="anteprima-etichetta"
              className="flex flex-col items-center justify-center overflow-hidden border border-foreground bg-background text-center text-foreground"
              style={{
                width: settings.widthMm * scale,
                height: settings.heightMm * scale,
                padding: 2 * scale,
                gap: base * 0.2 * scale,
              }}
            >
              {preview.map((line, i) => (
                <div
                  key={i}
                  className={cn("max-w-full break-words leading-[1.1]", line.kind === "customer" && "font-extrabold", line.kind === "packages" && "font-bold")}
                  style={{ fontSize: base * scale * (line.kind === "customer" ? 1 : line.kind === "packages" ? 0.85 : 0.6) }}
                >
                  {line.text}
                </div>
              ))}
            </div>
          </div>

          <BoxLabelSettingsControls
            settings={settings}
            width={width}
            height={height}
            sizeValid={sizeValid}
            packages={packages}
            onSize={setSize}
            onChange={update}
          />
        </div>
        <div className="shrink-0 space-y-1.5">
          <p className="text-[11px] text-muted-foreground">
            Nella finestra di stampa scegli la tua etichettatrice. Misura e scelte restano salvate su questo dispositivo.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="min-h-11" onClick={onClose}>
              Annulla
            </Button>
            <Button
              className="min-h-11"
              disabled={!order || !sizeValid || !anyField}
              onClick={() => {
                if (!order) return;
                printHtml(boxLabelsHtml(order, packages, settings));
                onClose();
              }}
            >
              <Tags className="size-4" />
              Stampa {count} {count === 1 ? "etichetta" : "etichette"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
