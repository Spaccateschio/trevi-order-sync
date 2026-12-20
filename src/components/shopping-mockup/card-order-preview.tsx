import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpToLine, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CARD_ORDER_MODES, cardGroup, moveCard, sortCards, type CardOrderMode, type OrderableCard } from "@/lib/card-order";

// Prodotti inventati: l'anteprima non legge né salva dati reali.
const PRODUCTS: readonly (OrderableCard & { code: string; unit: string })[] = [
  { id: "p1", code: "00-013", name: "AGLIO SPAGNA", category: "Verdura", sector: "Cucina", supplier: "trevi srl", unit: "kg" },
  { id: "p2", code: "00-021", name: "ARANCE TAROCCO", category: "Frutta", sector: "Bar", supplier: "trevi srl", unit: "kg" },
  { id: "p3", code: "00-027", name: "BASILICO VASO", category: "Aromi", sector: "Cucina", supplier: "Ortofrutta Rossi", unit: "pz" },
  { id: "p4", code: "00-039", name: "CIPOLLE ORO IT", category: "Verdura", sector: "Cucina", supplier: "trevi srl", unit: "kg" },
  { id: "p5", code: "00-044", name: "FRAGOLE", category: "Frutta", sector: "Pasticceria", supplier: "Ortofrutta Rossi", unit: "cassetta" },
  { id: "p6", code: "00-047", name: "KIWI EST CL", category: "Frutta", sector: "Bar", supplier: "trevi srl", unit: "kg" },
  { id: "p7", code: "00-050", name: "LIMONI", category: "Frutta", sector: "Bar", supplier: "trevi srl", unit: "kg" },
  { id: "p8", code: "00-058", name: "MENTA MAZZO", category: "Aromi", sector: "Bar", supplier: "Acquisto diretto", unit: "pz" },
  { id: "p9", code: "00-063", name: "PATATE GIALLE", category: "Verdura", sector: "Cucina", supplier: "Ortofrutta Rossi", unit: "kg" },
  { id: "p10", code: "00-071", name: "ZUCCHINE ROMANESCHE", category: "Verdura", sector: "Cucina", supplier: "trevi srl", unit: "kg" },
];

type Page = "inventario" | "lista";

export function CardOrderPreview() {
  const [page, setPage] = useState<Page>("lista");
  const [mode, setMode] = useState<CardOrderMode>("alfabetico");
  const [custom, setCustom] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  const shown = useMemo(() => sortCards(PRODUCTS, mode, custom), [mode, custom]);
  const personal = mode === "personalizzata";
  const modeLabel = CARD_ORDER_MODES.find((item) => item.value === mode)?.label ?? "";

  // Passando alla posizione personalizzata si parte da ciò che si vede, così non si ricomincia da zero.
  const chooseMode = (next: CardOrderMode) => {
    if (next === "personalizzata" && !custom.length) setCustom(shown.map((item) => item.id));
    setMode(next);
  };
  const move = (id: string, step: -1 | 1 | "top") => setCustom(moveCard(shown.map((item) => item.id), id, step));
  const reset = () => { setCustom([]); setMode("alfabetico"); };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-3 pb-6">
      <p className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-xs text-foreground/80">
        Anteprima con prodotti di esempio: niente viene salvato. La sequenza scelta vale allo stesso modo in Inventario e in Lista della Spesa, ed è uguale per tutte le persone dell&apos;azienda.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={page} onValueChange={(value) => setPage(value as Page)} className="min-w-0 flex-1">
          <TabsList className="grid h-11 w-full grid-cols-2">
            <TabsTrigger value="lista" className="h-9">Lista della Spesa</TabsTrigger>
            <TabsTrigger value="inventario" className="h-9">Inventario</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button type="button" variant="outline" className="h-11" onClick={() => setOpen(true)}>
          <ArrowUpDown className="h-4 w-4" aria-hidden="true" />Ordine card
        </Button>
      </div>

      <p className="text-xs text-foreground/75" aria-live="polite">
        Ordine attuale: <span className="font-semibold text-foreground">{modeLabel}</span>
        {personal ? " — usa le frecce sulle card per spostarle." : null}
      </p>

      <ul className="space-y-2">
        {shown.map((item, index) => {
          const group = cardGroup(item, mode);
          const previous = shown[index - 1];
          const newGroup = group !== null && (!previous || cardGroup(previous, mode) !== group);
          return (
            <li key={item.id}>
              {newGroup ? <h3 className="px-1 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-foreground/70">{group}</h3> : null}
              <article className="rounded-xl border border-border/70 bg-card px-3 py-2 shadow-xs">
                <p className="text-[10px] font-semibold text-foreground/70">{item.supplier}</p>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="truncate text-xs text-foreground/70">{item.code} · {item.category} · {item.sector}</p>
                  </div>
                  {personal ? (
                    <div className="flex shrink-0 items-center">
                      <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === 0} aria-label={`Porta in cima ${item.name}`} onClick={() => move(item.id, "top")}><ArrowUpToLine className="h-4 w-4" /></Button>
                      <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === 0} aria-label={`Sposta su ${item.name}`} onClick={() => move(item.id, -1)}><ArrowUp className="h-4 w-4" /></Button>
                      <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === shown.length - 1} aria-label={`Sposta giù ${item.name}`} onClick={() => move(item.id, 1)}><ArrowDown className="h-4 w-4" /></Button>
                    </div>
                  ) : (
                    <Badge variant="outline" className="shrink-0">{page === "lista" ? `Da ordinare · ${item.unit}` : `Da contare · ${item.unit}`}</Badge>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col gap-0 rounded-t-2xl p-0">
          <SheetHeader className="shrink-0 space-y-0.5 border-b px-4 py-3 pr-12 text-left">
            <SheetTitle className="font-display text-base">Ordine card</SheetTitle>
            <SheetDescription className="text-xs text-foreground/75">Cambia solo la disposizione delle card: quantità, prezzi, fornitori e ordini restano uguali.</SheetDescription>
          </SheetHeader>
          <RadioGroup value={mode} onValueChange={(value) => chooseMode(value as CardOrderMode)} className="min-h-0 flex-1 gap-0 divide-y divide-border/70 overflow-y-auto px-4">
            {CARD_ORDER_MODES.map((item) => (
              <Label key={item.value} htmlFor={`ordine-${item.value}`} className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                <RadioGroupItem id={`ordine-${item.value}`} value={item.value} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="block text-xs font-normal text-foreground/70">{item.hint}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
          <div className="flex shrink-0 gap-2 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button type="button" variant="outline" className="h-11 flex-1" onClick={reset}><RotateCcw className="h-4 w-4" />Ripristina</Button>
            <Button type="button" className="h-11 flex-1" onClick={() => setOpen(false)}>Fatto</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
