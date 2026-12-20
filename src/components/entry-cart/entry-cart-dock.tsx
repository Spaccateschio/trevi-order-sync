import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCheck, ChevronDown, ChevronRight, Minus, Plus, ShoppingCart, Trash2, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SupplierDot, supplierToneStyle } from "@/components/suppliers/supplier-color";
import type { SupplierColorCode } from "@/lib/supplier-color";
import { parseQuantity } from "@/lib/inventory";
import { readCartSortMode, sortCartByLabel, sortCartLines, writeCartSortMode, type CartSortMode, stepCartQuantity, confirmedLinesWithoutDrafts, entryCartLinesBySupplier, entryCartReviewLines, entryCartMetrics, type EntryCartLine, type EntryCartMissing, type EntryCartProgress } from "@/lib/local-entry-cart";

export function EntryCartDock({
  areaLabel,
  cartLayout = "sezioni",
  lines,
  confirmedLines,
  reviewSignal = 0,
  openReviewSignal = 0,
  missing,
  progress,
  saving,
  confirmDisabled = false,
  secondaryAction,
  onQuantityChange,
  onRemove,
  onRevealMissing,
  onConfirm,
  onContinue,
  onRetry,
  supplierTone,
}: {
  areaLabel: string;
  /** «da-inviare» (Lista della Spesa): un elenco nell'ordine di aggiunta e i preferiti senza quantità a scomparsa. */
  cartLayout?: "sezioni" | "da-inviare";
  lines: EntryCartLine[];
  confirmedLines?: EntryCartLine[];
  reviewSignal?: number;
  /** Riapre «Cosa confermi» quando il numero cresce (usato dal pulsante Torna indietro). */
  openReviewSignal?: number;
  missing: EntryCartMissing[];
  progress: EntryCartProgress;
  saving: boolean;
  confirmDisabled?: boolean;
  /** allowWithDrafts: il comando resta attivo anche con righe non salvate (le salva chi lo riceve). */
  secondaryAction?: { label: string; disabled?: boolean; highlight?: boolean; allowWithDrafts?: boolean; onClick: () => void } | undefined;
  onQuantityChange: (id: string, quantity: string) => void;
  onRemove: (id: string) => void;
  onRevealMissing: (id: string) => void;
  onConfirm: () => void;
  /** Nessuna nuova quantità: si passa agli ordini per fornitore senza salvare nulla. */
  onContinue?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
  /** Colore del fornitore per nome (solo presentazione). */
  supplierTone?: ((name: string | null | undefined) => { color: SupplierColorCode } | null) | undefined;
}) {
  const tone = (name: string | null | undefined) => supplierTone?.(name) ?? null;
  const sendLayout = cartLayout === "da-inviare";
  /** Righe senza quantità: sfondo giallo ocra, come in «Cosa confermi» (solo presentazione). */
  const ocraLi = "rounded-md border border-accent/60 bg-accent/25 p-2";
  const toneLi = (names?: string[], withoutQuantity = false) => withoutQuantity ? ocraLi : (tone(names?.[0]) ? "supplier-tint rounded-md border border-border border-l-[6px] border-l-[var(--supplier-tone)] bg-card p-2" : "rounded-md border border-border p-2");
  const [cartOpen, setCartOpen] = useState(false);
  const [missingOpen, setMissingOpen] = useState(false);
  const wasSaving = useRef(false);
  useEffect(() => {
    if (wasSaving.current && !saving) {
      setCartOpen(false);
      setMissingOpen(false);
    }
    wasSaving.current = saving;
  }, [saving]);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const linesRef = useRef(lines);
  const retryRef = useRef(onRetry);
  linesRef.current = lines;
  retryRef.current = onRetry;
  useEffect(() => {
    const update = () => {
      const next = navigator.onLine;
      if (next && !online && linesRef.current.some((line) => line.error)) retryRef.current?.();
      setOnline(next);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, [online]);
  useEffect(() => {
    if (reviewSignal > 0) setCartOpen(true);
  }, [reviewSignal]);
  useEffect(() => {
    if (openReviewSignal > 0) setMissingOpen(true);
  }, [openReviewSignal]);
  const visibleConfirmedLines = useMemo(() => confirmedLinesWithoutDrafts(confirmedLines ?? [], lines), [confirmedLines, lines]);
  const summaryLines = lines.length ? lines : visibleConfirmedLines;
  const metrics = useMemo(() => entryCartMetrics(summaryLines), [summaryLines]);
  // «Cosa confermi»: sempre nuove quantità + quantità salvate non ancora in un ordine.
  const reviewLines = useMemo(() => entryCartReviewLines(lines, confirmedLines ?? []), [lines, confirmedLines]);
  const reviewMetrics = useMemo(() => entryCartMetrics(reviewLines), [reviewLines]);
  const draftIds = useMemo(() => new Set(lines.map((line) => line.id)), [lines]);
  // Carrello: un solo elenco «Da inviare» nell'ordine di aggiunta (nuove quantità e quantità salvate non ancora inviate).
  // L'ordine (di aggiunta o alfabetico) è una scelta del dispositivo: sola presentazione.
  const [sortMode, setSortMode] = useState<CartSortMode>("aggiunta");
  useEffect(() => { setSortMode(readCartSortMode()); }, []);
  const chooseSort = (mode: CartSortMode) => { setSortMode(mode); writeCartSortMode(mode); };
  const toSendLines = useMemo(() => sortCartLines([...visibleConfirmedLines, ...lines], sortMode), [lines, visibleConfirmedLines, sortMode]);
  const favoriteMissing = useMemo(() => {
    const favorites = missing.filter((item) => item.favorite);
    return sortMode === "alfabetico" ? sortCartByLabel(favorites) : favorites;
  }, [missing, sortMode]);
  // Preferiti senza quantità: per primi e aperti, così si vede subito cosa manca; si possono richiudere.
  const [favoritesOpen, setFavoritesOpen] = useState(true);
  // Numero in scrittura tra i preferiti: entra nel carrello solo uscendo dal campo, così il campo non si sposta mentre si digita.
  const [favoriteTyping, setFavoriteTyping] = useState<Record<string, string>>({});
  // Barra: solo i prodotti ancora da inviare (le righe già in ordini inviati non arrivano qui).
  const barMetrics = useMemo(() => entryCartMetrics([...lines, ...visibleConfirmedLines]), [lines, visibleConfirmedLines]);
  const confirmationSupplierGroups = useMemo(() => entryCartLinesBySupplier(reviewLines), [reviewLines]);
  const percentage = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;

  const requestConfirm = () => {
    if (saving || confirmDisabled) return;
    // L'avviso offline è già visibile nella barra: un toast qui coprirebbe il pulsante.
    if (!online) return;
    if (missing.length) setMissingOpen(true);
    else onConfirm();
  };

  return <>
    <div data-entry-cart={areaLabel} data-hide-on-keyboard className="fixed inset-x-0 bottom-[calc(3rem+env(safe-area-inset-bottom))] z-20 border-t border-sidebar-border bg-sidebar px-3 py-1.5 text-sidebar-foreground sm:px-5 lg:bottom-0 lg:left-60 lg:px-4">
      <div className="mx-auto grid w-full max-w-3xl gap-1.5">
        {!online ? <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-warning" role="status"><WifiOff className="size-3.5" /> Da sincronizzare · la bozza resta su questo dispositivo</p> : null}
        {progress ? <div className="space-y-1" aria-live="polite">
          <p className="text-center text-[11px]">Salvataggio {progress.done} di {progress.total}</p>
          <Progress value={percentage} className="h-1.5" aria-label="Avanzamento salvataggio" />
        </div> : null}
        <div className="flex min-w-0 items-stretch gap-2">
          <Button type="button" variant="ghost" className="h-10 min-w-0 flex-1 items-center gap-1.5 bg-sidebar-accent px-3 py-0 text-left text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-sidebar-foreground" onClick={() => { if (lines.some((line) => line.error)) setCartOpen(true); else setMissingOpen(true); }} aria-label={`Apri carrello ${areaLabel}`}>
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold"><ShoppingCart className="size-4" /> CARRELLO</span>
            <span className="min-w-0 truncate text-[11px] font-normal text-sidebar-foreground/75">{barMetrics.products} {barMetrics.products === 1 ? "prodotto" : "prodotti"} · {barMetrics.suppliers} {barMetrics.suppliers === 1 ? "fornitore" : "fornitori"}</span>
          </Button>
          <Button type="button" className={`h-10 shrink-0 px-3${sendLayout ? " bg-accent text-cart-action-foreground hover:bg-accent/90 hover:text-cart-action-foreground" : ""}`} disabled={saving || confirmDisabled || !lines.length} onClick={requestConfirm}>
            <CheckCheck /> {saving ? "Salvataggio…" : online ? (lines.length ? "CONFERMA" : visibleConfirmedLines.length ? "SALVATO" : "CONFERMA") : "RIPROVA"}
          </Button>
          {secondaryAction ? <Button type="button" variant="outline" className={`hidden h-10 shrink-0 sm:inline-flex${sendLayout ? " border-accent bg-accent font-bold text-cart-action-foreground hover:bg-accent/90 hover:text-cart-action-foreground" : secondaryAction.highlight ? " border-accent bg-accent font-bold text-accent-foreground hover:bg-accent/90" : ""}`} disabled={secondaryAction.highlight ? secondaryAction.disabled : saving || secondaryAction.disabled} onClick={secondaryAction.onClick}>{secondaryAction.label}</Button> : null}
        </div>
      </div>
    </div>

    <Dialog open={cartOpen} onOpenChange={(open) => { if (!saving) setCartOpen(open); }}>
      <DialogContent className="flex max-h-[85dvh] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden sm:max-w-2xl" overlayClassName="bg-sidebar data-[state=open]:animate-none data-[state=closed]:animate-none">
        <DialogHeader>
          <DialogTitle>Carrello · {areaLabel}</DialogTitle>
          <DialogDescription>{lines.length ? "Le modifiche restano sul dispositivo finché non premi Conferma." : "Riepilogo delle quantità salvate: puoi modificarle prima di preparare gli ordini."}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
          {sendLayout ? <>
          <div className="flex items-center gap-2" role="group" aria-label="Ordine dei prodotti nel carrello">
            <span className="text-xs text-muted-foreground">Ordine</span>
            <Button type="button" size="sm" variant={sortMode === "aggiunta" ? "default" : "outline"} className="h-8" aria-pressed={sortMode === "aggiunta"} onClick={() => chooseSort("aggiunta")}>Di aggiunta</Button>
            <Button type="button" size="sm" variant={sortMode === "alfabetico" ? "default" : "outline"} className="h-8" aria-pressed={sortMode === "alfabetico"} onClick={() => chooseSort("alfabetico")}>Alfabetico</Button>
          </div>
          <Collapsible open={favoritesOpen} onOpenChange={setFavoritesOpen} >
            <CollapsibleTrigger asChild>
              <button type="button" className="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1.5 text-left text-sm font-semibold hover:bg-muted">
                <span>Preferiti senza quantità ({favoriteMissing.length})</span>
                <ChevronDown className={`size-4 shrink-0 transition-transform ${favoritesOpen ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              {favoriteMissing.length ? <ul className="mt-2 space-y-1">{favoriteMissing.slice(0, 200).map((item) => {
                const cartId = item.cartId ?? item.id;
                const typed = favoriteTyping[cartId] ?? "";
                const commit = (raw: string) => {
                  setFavoriteTyping((current) => { const next = { ...current }; delete next[cartId]; return next; });
                  const quantity = parseQuantity(raw);
                  if (quantity !== null && quantity > 0) onQuantityChange(cartId, raw.trim());
                };
                return <li key={item.id} className="flex items-center gap-2 rounded-md border border-accent/60 bg-accent/25 px-2 py-1.5">
                  <span className="min-w-0 flex-1"><span className="block break-words text-sm">{item.label}</span>{item.detail ? <span className="block text-xs text-muted-foreground">{item.detail}</span> : null}</span>
                  <Input inputMode="decimal" placeholder="0" className="h-9 w-16 shrink-0 bg-card text-right text-base font-semibold" value={typed} disabled={saving}
                    onChange={(event) => setFavoriteTyping((current) => ({ ...current, [cartId]: event.target.value }))}
                    onBlur={(event) => commit(event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Enter") commit(event.currentTarget.value); }}
                    aria-label={`Quantità di ${item.label}`} />
                  <Button type="button" size="icon" variant="outline" className="size-9 shrink-0 bg-card" disabled={saving} onClick={() => commit(String(stepCartQuantity(parseQuantity(typed), 1)))} aria-label={`Aggiungi ${item.label} al carrello`}><Plus className="size-4" /></Button>
                  <span className="w-10 shrink-0 text-sm font-semibold">{item.unitCode ?? "—"}</span>
                </li>;
              })}</ul> : <p className="mt-2 text-sm text-muted-foreground">Tutti i preferiti hanno una quantità.</p>}
            </CollapsibleContent>
          </Collapsible>
          <section aria-label="Prodotti da inviare" className="border-t border-border pt-3">
            <h3 className="mb-2 text-sm font-semibold">Da inviare ({toSendLines.length})</h3>
            {toSendLines.length ? <ul className="space-y-2">{toSendLines.map((line) => {
              const draft = draftIds.has(line.id);
              const value = parseQuantity(line.quantity);
              return <li key={line.id} className={toneLi(line.supplierNames, !line.quantity.trim())} style={supplierToneStyle(tone(line.supplierNames?.[0]))}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{line.label}</p>{line.detail ? <p className="text-xs text-muted-foreground">{line.detail}</p> : null}</div>
                  {draft ? <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" disabled={saving} onClick={() => onRemove(line.id)} aria-label={`Togli ${line.label} dal carrello`}><Trash2 className="size-4" /></Button> : null}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Button type="button" size="icon" variant="outline" className="size-9 shrink-0" disabled={saving || value === null || value <= 1} onClick={() => onQuantityChange(line.id, String(stepCartQuantity(value, -1)))} aria-label={`Diminuisci ${line.label}`}><Minus className="size-4" /></Button>
                  <Input inputMode="decimal" className="h-9 min-w-0 text-right text-base font-semibold" value={line.quantity} disabled={saving} onFocus={(event) => event.target.select()} onChange={(event) => onQuantityChange(line.id, event.target.value)} aria-label={draft ? `Quantità nel carrello di ${line.label}` : `Modifica quantità confermata di ${line.label}`} />
                  <Button type="button" size="icon" variant="outline" className="size-9 shrink-0" disabled={saving} onClick={() => onQuantityChange(line.id, String(stepCartQuantity(value, 1)))} aria-label={`Aumenta ${line.label}`}><Plus className="size-4" /></Button>
                  <span className="w-12 shrink-0 text-sm font-semibold">{line.unitCode ?? "—"}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{line.supplierDetails?.length ? line.supplierDetails.join(" · ") : line.supplierNames?.length ? line.supplierNames.join(" · ") : null}{line.supplierDetails?.length || line.supplierNames?.length ? " · " : ""}{draft ? "da confermare" : "salvata"}</p>
                {line.error ? <p className="mt-2 flex items-start gap-1 text-xs text-destructive" role="alert"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{line.error}</p> : null}
              </li>;
            })}</ul> : <p className="text-sm text-muted-foreground">Nessun prodotto da inviare.</p>}
          </section>
          </> : <>
          {!lines.length && visibleConfirmedLines.length ? <p className="rounded-md border border-success/40 bg-success/10 p-2 text-sm font-medium" role="status">Queste sono le quantità confermate nella Lista. Nessun ordine è stato inviato.</p> : null}
          <section aria-label="Articoli mancanti">
            <h3 className="mb-2 text-sm font-semibold">Mancanti ({missing.length})</h3>
            {missing.length ? <ul className="space-y-1">{missing.slice(0, 200).map((item) => <li key={item.id}><button type="button" className="flex w-full items-center gap-2 rounded-md border border-accent/60 bg-accent/25 px-2 py-1.5 text-left hover:bg-accent/40" onClick={() => { setCartOpen(false); onRevealMissing(item.id); }}>
              <span className="min-w-0 flex-1"><span className="block break-words text-sm">{item.label}</span>{item.detail ? <span className="block text-xs text-muted-foreground">{item.detail}</span> : null}</span><ChevronRight className="size-4 shrink-0" />
            </button></li>)}</ul> : <p className="text-sm text-muted-foreground">Tutti gli articoli hanno una quantità.</p>}
          </section>
          <section aria-label="Articoli inseriti" className="border-t border-border pt-3">
            <h3 className="mb-2 text-sm font-semibold">Inseriti ({lines.length})</h3>
            {lines.length ? <ul className="space-y-2">{lines.map((line) => <li key={line.id} className={toneLi(line.supplierNames, !line.quantity.trim())} style={supplierToneStyle(tone(line.supplierNames?.[0]))}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{line.label}</p>{line.detail ? <p className="text-xs text-muted-foreground">{line.detail}</p> : null}</div>
                <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" disabled={saving} onClick={() => onRemove(line.id)} aria-label={`Togli ${line.label} dal carrello`}><Trash2 className="size-4" /></Button>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Input inputMode="decimal" className="h-9 text-right text-base font-semibold" value={line.quantity} disabled={saving} onChange={(event) => onQuantityChange(line.id, event.target.value)} aria-label={`Quantità nel carrello di ${line.label}`} />
                <span className="w-16 shrink-0 text-sm font-semibold">{line.unitCode ?? "—"}</span>
              </div>
              {line.supplierDetails?.length ? <p className="mt-1 text-xs text-muted-foreground">{line.supplierDetails.join(" · ")}</p> : null}
              {line.error ? <p className="mt-2 flex items-start gap-1 text-xs text-destructive" role="alert"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{line.error}</p> : null}
            </li>)}</ul> : <p className="text-sm text-muted-foreground">Nessuna nuova quantità inserita.</p>}
          </section>
          {visibleConfirmedLines.length ? <section aria-label="Articoli confermati" className="border-t border-border pt-3">
            <h3 className="mb-2 text-sm font-semibold">Confermati ({visibleConfirmedLines.length})</h3>
            <ul className="space-y-2">{visibleConfirmedLines.map((line) => <li key={line.id} className={toneLi(line.supplierNames)} style={supplierToneStyle(tone(line.supplierNames?.[0]))}>
              <p className="break-words text-sm font-semibold">{line.label}</p>
              {line.detail ? <p className="text-xs text-muted-foreground">{line.detail}</p> : null}
              <div className="mt-2 flex items-center gap-2">
                <Input inputMode="decimal" className="h-9 text-right text-base font-semibold" value={line.quantity} disabled={saving} onChange={(event) => onQuantityChange(line.id, event.target.value)} aria-label={`Modifica quantità confermata di ${line.label}`} />
                <span className="w-16 shrink-0 text-sm font-semibold">{line.unitCode ?? "—"}</span>
              </div>
              {line.supplierDetails?.length ? <p className="mt-1 text-xs text-muted-foreground">{line.supplierDetails.join(" · ")}</p> : null}
            </li>)}</ul>
          </section> : null}
          </>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={saving || confirmDisabled || !lines.length} onClick={() => { setCartOpen(false); requestConfirm(); }}><CheckCheck /> Conferma modifiche</Button>
          {secondaryAction ? <Button disabled={saving || secondaryAction.disabled || (lines.length > 0 && !secondaryAction.allowWithDrafts)} onClick={() => { setCartOpen(false); secondaryAction.onClick(); }}>{secondaryAction.label}</Button> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={missingOpen} onOpenChange={(open) => { if (!saving) setMissingOpen(open); }}>
      <DialogContent className="flex max-h-[85dvh] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden sm:max-w-xl" overlayClassName="bg-sidebar data-[state=open]:animate-none data-[state=closed]:animate-none">
        <DialogHeader><DialogTitle>Cosa confermi</DialogTitle><DialogDescription>Controlla le quantità da salvare. I {missing.length} articoli mancanti restano vuoti e nessun ordine viene inviato.</DialogDescription></DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto">
          <section aria-label="Articoli che restano senza quantità">
            <h3 className="mb-2 text-sm font-semibold">Restano senza quantità ({missing.length})</h3>
            <ul className="space-y-1">{missing.slice(0, 200).map((item) => <li key={item.id}><button type="button" className="flex w-full items-center gap-2 rounded-md border border-accent/60 bg-accent/25 px-3 py-2 text-left hover:bg-accent/40" onClick={() => { setMissingOpen(false); onRevealMissing(item.id); }}><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{item.label}</span>{item.detail ? <span className="block text-xs text-muted-foreground">{item.detail}</span> : null}</span><ChevronRight className="size-4 shrink-0" /></button></li>)}</ul>
          </section>
          <section aria-label="Quantità da confermare">
            <h3 className="mb-2 text-sm font-semibold">Prodotti con quantità ({reviewLines.length})</h3>
            {!reviewLines.length ? <p className="text-sm text-muted-foreground">Nessun prodotto con quantità.</p> : null}
            <Accordion type="multiple" defaultValue={confirmationSupplierGroups.map((group) => group.supplier)} className="space-y-2">
              {confirmationSupplierGroups.map((group) => <AccordionItem key={group.supplier} value={group.supplier} className={tone(group.supplier) ? "supplier-tint rounded-md border border-border border-l-[6px] border-l-[var(--supplier-tone)] bg-card px-3" : "rounded-md border border-border px-3"} style={supplierToneStyle(tone(group.supplier))}>
                <AccordionTrigger className="gap-2 py-3 hover:no-underline">
                  {tone(group.supplier) ? <SupplierDot color={tone(group.supplier)!.color} className="size-3" /> : null}<span className="min-w-0 flex-1"><span className="block break-words font-semibold">{group.supplier}</span><span className="block text-xs font-normal text-muted-foreground">{group.lines.length} {group.lines.length === 1 ? "prodotto" : "prodotti"}</span></span>
                </AccordionTrigger>
                <AccordionContent>
                  <ul className="space-y-2">{group.lines.map((line) => <li key={line.id} className="rounded-md bg-muted/40 p-2">
                    <p className="break-words text-sm font-semibold">{line.label}</p>
                    {line.detail ? <p className="text-xs text-muted-foreground">{line.detail}</p> : null}
                    <p className="text-sm">Quantità: <strong>{line.quantity} {line.unitCode ?? ""}</strong>{draftIds.has(line.id) ? <span className="ml-2 text-xs text-muted-foreground">nuova</span> : <span className="ml-2 text-xs text-muted-foreground">già salvata · modificabile</span>}</p>
                  </li>)}</ul>
                </AccordionContent>
              </AccordionItem>)}
            </Accordion>
          </section>
        </div>
        <DialogFooter className="gap-2"><Button variant="outline" disabled={saving} onClick={() => { setMissingOpen(false); setCartOpen(true); }}>Modifica o togli</Button><Button variant="outline" disabled={saving} onClick={() => setMissingOpen(false)}>Torna a inserire</Button><Button disabled={saving || confirmDisabled || (!lines.length && (!onContinue || !reviewLines.length))} onClick={() => { if (lines.length) onConfirm(); else { setMissingOpen(false); onContinue?.(); } }}>{saving ? "Salvataggio…" : lines.length ? `Conferma ${reviewMetrics.products} ${reviewMetrics.products === 1 ? "prodotto" : "prodotti"}` : "Vai agli ordini per fornitore"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
