import { useState, type ReactNode } from "react";
import { Check, MoreVertical, Plus, Star } from "lucide-react";
import { toast } from "sonner";

import arancia from "@/assets/image-library/arancia.webp.asset.json";
import insalata from "@/assets/image-library/insalata.webp.asset.json";
import mozzarella from "@/assets/image-library/mozzarella.webp.asset.json";
import olio from "@/assets/image-library/olio.webp.asset.json";
import patate from "@/assets/image-library/patate.webp.asset.json";
import pomodoro from "@/assets/image-library/pomodoro.webp.asset.json";
import zucchina from "@/assets/image-library/zucchina.webp.asset.json";
import { ProductPlaceholderIcon } from "@/components/products/product-placeholder-icon";
import { QUANTITY_LOOK_CLASS, quantityLook } from "@/components/shopping/card-quantity-look";
import { SupplierTintFrame } from "@/components/suppliers/supplier-color";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  addQuickQuantity,
  cardVisibleInFavorites,
  countDifference,
  formatCardQuantity,
  parseCardQuantity,
  siteCards,
  type OverviewSite,
  type SiteCard,
} from "@/lib/admin-overview-preview";
import { cn } from "@/lib/utils";

const IMAGES: Record<string, string> = {
  arancia: arancia.url,
  insalata: insalata.url,
  mozzarella: mozzarella.url,
  olio: olio.url,
  patate: patate.url,
  pomodoro: pomodoro.url,
  zucchina: zucchina.url,
};
const QUICK_STEPS = [1, 3, 5, 10] as const;
type Mode = "lista" | "inventario";

function CardImage({ card, className }: { card: SiteCard; className: string }) {
  const url = card.product.image ? IMAGES[card.product.image] : undefined;
  return url ? (
    <img src={url} alt="" loading="lazy" className={cn("shrink-0 rounded-sm border border-border object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-sm border border-border bg-muted", className)}>
      <ProductPlaceholderIcon category={card.product.category} />
    </span>
  );
}

/**
 * Card di Lista della Spesa e Inventario di un solo locale, con lo stesso aspetto delle pagine vere.
 * Le card vere leggono e scrivono il database riga per riga, quindi qui c'è una copia visiva che ne riusa i pezzi
 * di sola presentazione (cornice del fornitore, colori di stato, icona senza foto).
 * Versione compatta, uguale su computer e telefono: intestazione su una riga, informazioni su una riga,
 * quantità + U.M. + tasti rapidi in fila (a capo solo se non c'è spazio); tasti alti 40 px su telefono.
 * Tutto resta nello stato del componente: nessuna lettura e nessuna scrittura.
 */
export function SiteCardsPreview({ site, mode, showPrices }: { site: OverviewSite; mode: Mode; showPrices: boolean }) {
  const cards = siteCards(site.id);
  const start = (card: SiteCard) => (mode === "lista" ? card.list : card.counted);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(cards.flatMap((card) => (start(card) === null ? [] : [[card.product.id, formatCardQuantity(start(card) ?? 0)]]))),
  );
  const [saved, setSaved] = useState<Record<string, number | null>>(() => Object.fromEntries(cards.map((card) => [card.product.id, start(card)])));
  const [units, setUnits] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<Record<string, boolean>>(() => Object.fromEntries(cards.map((card) => [card.product.id, card.product.favorite])));
  const [onlyFavorites, setOnlyFavorites] = useState(true);

  const quantityOf = (card: SiteCard) => parseCardQuantity(values[card.product.id]);
  const isSaved = (card: SiteCard) => quantityOf(card) === (saved[card.product.id] ?? null);
  const drafts = cards.filter((card) => !isSaved(card));
  const shown = cards.filter((card) => !onlyFavorites || cardVisibleInFavorites(favorites[card.product.id] ?? false, quantityOf(card)));
  const setValue = (id: string, value: string) => setValues((current) => ({ ...current, [id]: value }));
  const unitOf = (card: SiteCard) => units[card.product.id] ?? card.product.unit;

  function confirmAll() {
    setSaved((current) => ({ ...current, ...Object.fromEntries(drafts.map((card) => [card.product.id, quantityOf(card)])) }));
    toast.success(mode === "lista" ? `Quantità di ${site.name} confermate nella demo` : `Conteggio di ${site.name} confermato nella demo`);
  }

  const actions = (card: SiteCard) => {
    const name = card.product.name;
    const favorite = favorites[card.product.id] ?? false;
    return (
      <>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn("h-7 w-7 px-0 max-md:h-10 max-md:w-10", favorite && "text-primary")}
          aria-label={favorite ? `Rimuovi ${name} dai preferiti` : `Aggiungi ${name} ai preferiti`}
          aria-pressed={favorite}
          onClick={() => setFavorites((current) => ({ ...current, [card.product.id]: !favorite }))}
        >
          {favorite ? <Star className="size-3.5 fill-current" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="h-7 w-7 px-0 max-md:h-10 max-md:w-10" aria-label={`Azioni su ${name}`}>
              <MoreVertical className="size-3.5" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setValue(card.product.id, "")}>Cancella la quantità</DropdownMenuItem>
            <DropdownMenuItem onClick={() => toast.info("Solo anteprima: qui si aprirebbero i fornitori del prodotto")}>Fornitori</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>
    );
  };

  const unitSelect = (card: SiteCard, className: string, label: string) => (
    <Select value={unitOf(card)} onValueChange={(value) => setUnits((current) => ({ ...current, [card.product.id]: value }))}>
      <SelectTrigger className={className} aria-label={`${label} ${card.product.name}`}><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-60 overflow-y-auto">
        {[card.product.unit, ...card.product.otherUnits].map((unit) => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const INPUT = "h-8 w-14 shrink-0 px-1.5 text-right text-sm font-bold max-md:h-10 max-md:w-16 max-md:text-base";
  const UNIT = "h-8 w-auto min-w-14 max-w-24 shrink-0 gap-1 px-1.5 text-[11px] font-semibold max-md:h-10 max-md:text-xs";

  // Tasti rapidi in fila con campo e U.M.; il gruppo va a capo intero solo se non entra nella riga.
  const quickButtons = (card: SiteCard) => (
    <div className="flex shrink-0 items-center gap-1">
      {QUICK_STEPS.map((step) => (
        <Button
          key={step}
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 px-0 text-[11px] font-bold max-md:h-10 max-md:w-10 max-md:text-xs"
          aria-label={`Aggiungi ${step} a ${card.product.name}`}
          onClick={() => setValue(card.product.id, addQuickQuantity(values[card.product.id] ?? "", step))}
        >
          +{step}
        </Button>
      ))}
    </div>
  );

  // Intestazione comune: foto 40 px, nome con badge di stato accanto, codice e categoria su una riga, stella e ⋮ in alto a destra.
  const header = (card: SiteCard, badge: ReactNode, meta: string) => (
    <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-start gap-1.5">
      <CardImage card={card} className="size-10" />
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <p className="min-w-0 break-words font-display text-[13px] font-bold uppercase leading-tight" title={card.product.name}>{card.product.name}</p>
          {badge}
        </div>
        <p className="truncate text-[10px] leading-tight text-muted-foreground" title={meta}>{meta}</p>
      </div>
      <div className="flex shrink-0 items-center">{actions(card)}</div>
    </div>
  );
  const BADGE = "h-4 shrink-0 px-1.5 text-[10px] leading-none";

  function shoppingCard(card: SiteCard) {
    const name = card.product.name;
    const quantity = quantityOf(card);
    const look = quantityLook({ quantity, saved: isSaved(card) });
    const statusBadge = look === "salvata" ? <Badge variant="secondary" className={BADGE}>In lista</Badge> : look === "bozza" ? <Badge variant="outline" className={BADGE}>Da confermare</Badge> : null;
    const inventoryTotal = card.counted === null ? "—" : `${formatCardQuantity(card.counted)} ${card.product.unit}`;
    const price = showPrices ? `Prezzo ${card.product.price}` : "Prezzo non visibile";
    return (
      <article className={cn("flex min-w-0 flex-col gap-1 rounded-md border-2 border-border bg-card p-1.5", QUANTITY_LOOK_CLASS[look])} data-quantity-look={look}>
        {header(card, statusBadge, `Cod. ${card.product.code} · ${card.product.category}`)}
        <p className="truncate text-[11px] leading-tight text-muted-foreground">
          Totale inventario <span className="font-semibold text-foreground">{inventoryTotal}</span> · <span className="font-medium text-foreground">{price}</span>
        </p>
        <div className="flex flex-wrap items-center gap-1">
          <Input
            className={INPUT}
            inputMode="decimal"
            value={values[card.product.id] ?? ""}
            placeholder="—"
            aria-label={`Quantità da acquistare ${name}`}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setValue(card.product.id, event.target.value)}
          />
          {unitSelect(card, UNIT, "U.M. da acquistare")}
          {quickButtons(card)}
        </div>
      </article>
    );
  }

  function inventoryCard(card: SiteCard) {
    const name = card.product.name;
    const counted = quantityOf(card);
    const confirmed = counted !== null && isSaved(card);
    const difference = countDifference(counted, card.calculated);
    const hasDifference = confirmed && difference !== null && difference !== 0;
    const statusBadge = confirmed ? <Badge variant="secondary" className={BADGE}>Contato</Badge> : counted !== null ? <Badge variant="outline" className={BADGE}>Da confermare</Badge> : null;
    const last = card.counted === null ? "—" : `${formatCardQuantity(card.counted)} ${card.product.unit}`;
    return (
      <article
        data-inventory-card={card.product.id}
        className={cn(
          "flex h-full min-w-0 flex-col gap-1 rounded-md border-2 bg-card p-1.5",
          !confirmed && "border-border",
          confirmed && !hasDifference && "border-success/50 bg-success/5",
          hasDifference && "border-destructive/50 bg-destructive/5",
        )}
      >
        {header(card, statusBadge, `Cod. ${card.product.code} · ${card.product.category}`)}
        <p className="truncate text-[11px] leading-tight text-muted-foreground">
          Ultimo conteggio <span className="font-semibold text-foreground">{last}</span>
          {showPrices ? <> · <span className="font-medium text-foreground">{card.product.price}</span></> : null}
        </p>
        <div className="flex flex-wrap items-center gap-1">
          <p className="shrink-0 text-[10px] leading-tight text-muted-foreground">
            Calcolata <span className="block text-sm font-bold leading-tight text-foreground">{card.calculated === null ? "—" : formatCardQuantity(card.calculated)}</span>
          </p>
          <Input
            className={INPUT}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={values[card.product.id] ?? ""}
            placeholder="—"
            aria-label={`Quantità fisica ${name}`}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setValue(card.product.id, event.target.value)}
          />
          {unitSelect(card, UNIT, "U.M. del conteggio")}
          <p className="shrink-0 text-[10px] leading-tight text-muted-foreground">
            Differenza{" "}
            <span data-difference className={cn("block text-sm font-bold leading-tight text-foreground", difference !== null && difference < 0 && "text-destructive", difference !== null && difference > 0 && "text-success")}>
              {difference === null ? "—" : `${difference > 0 ? "+" : ""}${formatCardQuantity(difference)}`}
            </span>
          </p>
          {quickButtons(card)}
        </div>
      </article>
    );
  }

  const render: (card: SiteCard) => ReactNode = mode === "lista" ? shoppingCard : inventoryCard;

  return (
    <div className="space-y-2 pb-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="min-w-0 truncate text-xs text-muted-foreground">
          {mode === "lista" ? "Stai ordinando per" : "Stai contando"} <span className="font-semibold text-foreground">{site.name}</span> · {shown.length} di {cards.length} prodotti
        </p>
        <div role="group" aria-label="Filtro prodotti" className="grid shrink-0 grid-cols-2 rounded-md border border-border p-0.5">
          <Button type="button" size="sm" variant={onlyFavorites ? "default" : "ghost"} className="h-7 gap-1 px-2 text-xs" aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(true)}>
            <Star className="size-3.5" aria-hidden="true" /> Preferiti
          </Button>
          <Button type="button" size="sm" variant={onlyFavorites ? "ghost" : "default"} className="h-7 px-2 text-xs" aria-pressed={!onlyFavorites} onClick={() => setOnlyFavorites(false)}>
            Tutti
          </Button>
        </div>
      </div>

      <div className="@container">
        <ul
          aria-label={mode === "lista" ? `Card della Lista della Spesa di ${site.name}` : `Card dell'Inventario di ${site.name}`}
          className="grid grid-cols-1 items-stretch gap-1.5 @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3"
        >
          {shown.map((card) => (
            <li key={card.product.id} className="min-w-0">
              <SupplierTintFrame tones={[{ recordId: card.supplier.id, name: card.supplier.name, color: card.supplier.color }]} className="flex h-full flex-col">
                {render(card)}
              </SupplierTintFrame>
            </li>
          ))}
        </ul>
      </div>
      {shown.length === 0 ? <p className="py-3 text-sm text-muted-foreground">Nessun preferito in questo locale: scegli «Tutti».</p> : null}

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 rounded-lg border border-border bg-background/95 p-2 shadow-md backdrop-blur lg:bottom-3">
        <Button type="button" className="h-10 w-full gap-1.5" disabled={drafts.length === 0} onClick={confirmAll}>
          <Check className="size-4" aria-hidden="true" />
          {drafts.length === 0 ? "Niente da confermare" : `Conferma ${drafts.length} ${drafts.length === 1 ? "prodotto" : "prodotti"} · ${site.name}`}
        </Button>
      </div>
    </div>
  );
}
