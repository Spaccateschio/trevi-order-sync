import { useState, type ReactNode } from "react";
import { Check, Delete, MoreVertical, Plus, Star, X } from "lucide-react";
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
import { ShoppingMobileCard } from "@/components/shopping/shopping-mobile-card";
import { ShoppingQuantityEditor } from "@/components/shopping/shopping-quantity-editor";
import { SupplierTintFrame } from "@/components/suppliers/supplier-color";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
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
 * di sola presentazione (cornice del fornitore, editor della quantità, card compatta, colori di stato, icona senza foto).
 * Tutto resta nello stato del componente: nessuna lettura e nessuna scrittura.
 */
export function SiteCardsPreview({ site, mode, showPrices }: { site: OverviewSite; mode: Mode; showPrices: boolean }) {
  const cards = siteCards(site.id);
  const start = (card: SiteCard) => (mode === "lista" ? card.list : card.counted);
  const isMobile = useIsMobile();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(cards.flatMap((card) => (start(card) === null ? [] : [[card.product.id, formatCardQuantity(start(card) ?? 0)]]))),
  );
  const [saved, setSaved] = useState<Record<string, number | null>>(() => Object.fromEntries(cards.map((card) => [card.product.id, start(card)])));
  const [units, setUnits] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<Record<string, boolean>>(() => Object.fromEntries(cards.map((card) => [card.product.id, card.product.favorite])));
  const [onlyFavorites, setOnlyFavorites] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  const quantityOf = (card: SiteCard) => parseCardQuantity(values[card.product.id]);
  const isSaved = (card: SiteCard) => quantityOf(card) === (saved[card.product.id] ?? null);
  const drafts = cards.filter((card) => !isSaved(card));
  const shown = cards.filter((card) => !onlyFavorites || cardVisibleInFavorites(favorites[card.product.id] ?? false, quantityOf(card)));
  const setValue = (id: string, value: string) => setValues((current) => ({ ...current, [id]: value }));
  const unitOf = (card: SiteCard) => units[card.product.id] ?? card.product.unit;

  function confirmAll() {
    setSaved((current) => ({ ...current, ...Object.fromEntries(drafts.map((card) => [card.product.id, quantityOf(card)])) }));
    setOpenId(null);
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
          className={cn("h-7 w-7 px-0", favorite && "text-primary")}
          aria-label={favorite ? `Rimuovi ${name} dai preferiti` : `Aggiungi ${name} ai preferiti`}
          aria-pressed={favorite}
          onClick={() => setFavorites((current) => ({ ...current, [card.product.id]: !favorite }))}
        >
          {favorite ? <Star className="size-3.5 fill-current" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="h-7 w-7 px-0" aria-label={`Azioni su ${name}`}>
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

  const quickButtons = (card: SiteCard, className: string, withUnit: boolean) => (
    <div className={withUnit ? "grid grid-cols-4 gap-1" : "mt-1.5 grid grid-cols-[repeat(4,minmax(0,1fr))_auto] gap-2"}>
      {QUICK_STEPS.map((step) => (
        <Button
          key={step}
          type="button"
          variant="outline"
          size="sm"
          className={cn("min-w-0 gap-0.5 overflow-hidden px-0 text-xs font-bold", className)}
          aria-label={`Aggiungi ${step} a ${card.product.name}`}
          onClick={() => setValue(card.product.id, addQuickQuantity(values[card.product.id] ?? "", step))}
        >
          +{step}
          {withUnit ? <span className="font-semibold">{unitOf(card)}</span> : null}
        </Button>
      ))}
      {withUnit ? null : (
        <Button type="button" variant="ghost" size="sm" className="h-8 w-11 shrink-0 justify-center px-0" aria-label={`Azzera quantità ${card.product.name}`} title="Azzera" onClick={() => setValue(card.product.id, "")}>
          <Delete className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );

  function shoppingCard(card: SiteCard) {
    const name = card.product.name;
    const quantity = quantityOf(card);
    const look = quantityLook({ quantity, saved: isSaved(card) });
    const statusBadge = look === "salvata" ? <Badge variant="secondary">In lista</Badge> : look === "bozza" ? <Badge variant="outline">Da confermare</Badge> : null;
    const inventoryTotal = card.counted === null ? "—" : `${formatCardQuantity(card.counted)} ${card.product.unit}`;
    const meta = `Cod. ${card.product.code} · ${card.product.category}`;
    const price = showPrices ? `Prezzo ${card.product.price}` : "Prezzo non visibile";
    const quantityBlock = (
      <div className="flex min-w-0 items-center gap-1.5">
        <Input
          className="h-9 min-w-0 flex-1 text-right text-base font-bold max-md:h-8 max-md:text-sm"
          inputMode="decimal"
          value={values[card.product.id] ?? ""}
          aria-label={`Quantità da acquistare ${name}`}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setValue(card.product.id, event.target.value)}
        />
        {quantity !== null ? (
          <Button type="button" variant="ghost" size="sm" className="h-9 w-7 shrink-0 px-0 text-muted-foreground max-md:h-8" aria-label={`Cancella la quantità da acquistare di ${name}`} title="Cancella la quantità" onClick={() => setValue(card.product.id, "")}>
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}
        {unitSelect(card, "h-9 max-md:h-8 w-auto min-w-16 max-w-28 shrink-0 px-2 text-xs font-semibold", "U.M. da acquistare")}
      </div>
    );
    const editor = (quickClass: string) => (
      <ShoppingQuantityEditor input={quantityBlock} editable ready={quantity !== null} name={name} onConfirm={() => undefined} hideConfirm quick={quickButtons(card, quickClass, true)} />
    );

    if (isMobile) {
      const open = openId === card.product.id;
      return (
        <ShoppingMobileCard
          id={`${site.id}-${card.product.id}`}
          name={name}
          open={open}
          onToggle={() => setOpenId(open ? null : card.product.id)}
          locked={false}
          recheck={false}
          busy={false}
          look={look}
          header={
            <div className="flex min-w-0 items-start gap-2">
              <CardImage card={card} className="size-11" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold uppercase leading-tight break-words">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{meta}</p>
                <div className="mt-0.5">{statusBadge}</div>
              </div>
              <div className="flex shrink-0 items-center">{actions(card)}</div>
            </div>
          }
          warnings={null}
          summary={
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-normal text-muted-foreground">Totale inventario {inventoryTotal}</span>
                <span className="block text-xs font-medium text-foreground">{price}</span>
              </span>
              <span data-card-quantity className="shrink-0 text-base font-bold text-foreground">{quantity === null ? "—" : `${formatCardQuantity(quantity)} ${unitOf(card)}`}</span>
            </span>
          }
          supplier={null}
          suggested={null}
          extras={open ? null : quickButtons(card, "h-7 text-[11px]", true)}
        >
          {editor("h-8 max-md:h-7")}
        </ShoppingMobileCard>
      );
    }

    return (
      <article className={cn("@container flex min-w-0 flex-col gap-1.5 rounded-md border-2 border-border bg-card p-2", QUANTITY_LOOK_CLASS[look])} data-quantity-look={look}>
        <div className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2">
          <CardImage card={card} className="size-11" />
          <div className="min-w-0">
            <p className="line-clamp-2 font-display text-sm font-bold uppercase leading-tight" title={name}>{name}</p>
            <p className="truncate text-[11px] leading-tight text-muted-foreground">{meta}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1">
          {statusBadge ?? <span />}
          <div className="flex items-center">{actions(card)}</div>
        </div>
        <dl className="grid grid-flow-col auto-cols-fr gap-1 rounded-sm bg-muted/40 px-1.5 py-1 text-[10px] leading-tight">
          <div className="min-w-0">
            <dt className="truncate text-muted-foreground">Totale inventario</dt>
            <dd className="truncate font-semibold">{inventoryTotal}</dd>
          </div>
        </dl>
        <p className="text-xs font-medium">{price}</p>
        <div className="space-y-1">{editor("h-8")}</div>
      </article>
    );
  }

  function inventoryCard(card: SiteCard) {
    const name = card.product.name;
    const counted = quantityOf(card);
    const confirmed = counted !== null && isSaved(card);
    const difference = countDifference(counted, card.calculated);
    const hasDifference = confirmed && difference !== null && difference !== 0;
    return (
      <article
        data-inventory-card={card.product.id}
        className={cn(
          "@container relative flex h-full flex-col rounded-md border-2 bg-card p-2",
          !confirmed && "border-border",
          confirmed && !hasDifference && "border-success/50 bg-success/5",
          hasDifference && "border-destructive/50 bg-destructive/5",
        )}
      >
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 gap-y-1">
          <div className="col-start-1 row-start-1 min-w-0">
            <p title={name} className="truncate font-display text-[13px] font-bold uppercase leading-tight @[340px]:text-sm">{name}</p>
          </div>
          <div className="col-start-1 row-start-2 flex min-w-0 items-start gap-2">
            <CardImage card={card} className="size-10 @[340px]:size-12" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] leading-tight text-muted-foreground">Cod. {card.product.code} · {card.product.unit} · Zona conteggio: {site.name}</p>
              <p className="truncate text-[11px] leading-tight text-muted-foreground">{card.product.category}</p>
              <p className="truncate text-[11px] leading-tight text-muted-foreground">
                {card.supplier.name}
                {showPrices ? ` · ${card.product.price}` : ""}
              </p>
              {card.counted !== null ? (
                <p className="whitespace-normal break-words text-[11px] font-semibold leading-tight text-foreground">Ultimo conteggio: {formatCardQuantity(card.counted)} {card.product.unit}</p>
              ) : null}
            </div>
          </div>
          <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-0.5">{actions(card)}</div>
        </div>

        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1.5">
          <div>
            <p className="text-[9px] leading-none text-muted-foreground">Calcolata</p>
            <p className="mt-1 text-sm font-bold leading-none">{card.calculated === null ? "—" : formatCardQuantity(card.calculated)}</p>
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[9px] font-medium leading-none text-muted-foreground">Quantità fisica</p>
              {unitSelect(card, "h-6 w-24 px-1 text-[10px]", "U.M. del conteggio")}
            </div>
            <div className="mt-1 flex items-center gap-1">
              <Input
                className="h-10 min-w-0 flex-1 px-2 text-right text-base font-bold"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={values[card.product.id] ?? ""}
                placeholder="—"
                aria-label={`Quantità fisica ${name}`}
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) => setValue(card.product.id, event.target.value)}
              />
            </div>
          </div>
          <div className="text-right">
            <p className="text-[9px] leading-none text-muted-foreground">Differenza</p>
            <p className={cn("mt-1 text-sm font-bold leading-none", difference !== null && difference < 0 && "text-destructive", difference !== null && difference > 0 && "text-success")}>
              {difference === null ? "—" : `${difference > 0 ? "+" : ""}${formatCardQuantity(difference)}`}
            </p>
          </div>
        </div>
        {quickButtons(card, "h-8 justify-center leading-none", false)}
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
          className={mode === "lista" ? "grid grid-cols-1 items-start gap-2 @min-[600px]:grid-cols-[repeat(auto-fill,minmax(max(290px,calc((100%_-_1.5rem)/4)),1fr))]" : "grid gap-2"}
          style={mode === "inventario" ? { gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))" } : undefined}
        >
          {shown.map((card) => (
            <li key={card.product.id} className="min-w-0">
              <SupplierTintFrame tones={[{ recordId: card.supplier.id, name: card.supplier.name, color: card.supplier.color }]} className={mode === "inventario" ? "flex h-full flex-col" : ""}>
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
