import { Link } from "@tanstack/react-router";
import { Package, Pencil, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HopperLight, type ItemHopper } from "@/components/hoppers/hopper-light";
import {
  preparationCardStatus,
  preparationCardTone,
  type PreparationCardTone,
  type PreparationLine,
} from "@/lib/preparation";
import { cn } from "@/lib/utils";

/** Colori pieni e bordi netti per riconoscere lo stato anche all'aperto, in chiaro e in scuro. */
const TONE: Record<PreparationCardTone, { card: string; status: string }> = {
  todo: {
    card: "border-stage-working bg-stage-working/25 dark:bg-stage-working/20",
    status: "border-stage-working/60 text-foreground",
  },
  partial: {
    card: "border-warning bg-warning/35 dark:bg-warning/25",
    status: "border-warning/70 text-foreground",
  },
  done: {
    card: "border-success bg-success/25 dark:bg-success/20",
    status: "border-success/60 text-foreground",
  },
  finished: {
    card: "border-muted-foreground/70 bg-muted/90",
    status: "border-muted-foreground/40 text-foreground",
  },
  unavailable: {
    card: "border-dashed border-muted-foreground/70 bg-muted/90",
    status: "border-muted-foreground/40 text-muted-foreground",
  },
};
const fmt = (value: number | null) =>
  value === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(value);

/**
 * Card verticale di un prodotto: il tocco apre il dettaglio, la X segna o annulla
 * «Non disponibile», la matita apre la pagina del prodotto.
 */
export function PreparationLineCard({
  line,
  photoUrl,
  hopper,
  previous,
  locked,
  busy,
  priority,
  onOpen,
  onToggleUnavailable,
}: {
  line: PreparationLine;
  photoUrl: string | null;
  hopper: ItemHopper | undefined;
  previous: { before: number; after: number } | null;
  locked: boolean;
  busy: boolean;
  priority: boolean;
  onOpen: () => void;
  onToggleUnavailable: () => void;
}) {
  const tone = preparationCardTone(line);
  const unavailable = tone === "unavailable";
  const closed = unavailable || line.outcome === "finished";
  const name = line.name ?? "Prodotto";
  return (
    <article
      data-tone={tone}
      style={{ borderWidth: 1.5 }}
      className={cn("relative h-full overflow-hidden rounded-lg", TONE[tone].card)}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Apri ${name}`}
        className="flex h-full w-full min-w-0 flex-col rounded-md text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {photoUrl ? (
          <img
            src={photoUrl}
            alt=""
            width={320}
            height={128}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className={cn(
              "h-16 w-full shrink-0 object-cover sm:h-20",
              unavailable && "opacity-50 grayscale",
            )}
          />
        ) : (
          <span className="flex h-16 w-full shrink-0 items-center justify-center bg-background/45 sm:h-20">
            <Package className="size-8 text-muted-foreground" aria-hidden />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 p-1.5">
          <span
            className={cn(
              "block break-words text-xs font-semibold leading-4 text-foreground",
              unavailable && "text-muted-foreground line-through",
            )}
          >
            {name} <HopperLight hopper={hopper} />
          </span>
          {line.added && (
            <span className="w-fit rounded-sm border border-primary bg-background/80 px-1 text-[10px] font-bold uppercase leading-4 text-foreground">
              Aggiunto
            </span>
          )}
          <span className="block break-words text-xs leading-4 text-foreground">
            {line.added ? "Da dare" : "Ordinato"}:{" "}
            <strong>
              {fmt(line.requested)} {line.orderUnit ?? line.unit ?? "U.M. non indicata"}
            </strong>
          </span>
          {line.notes && (
            <span className="block whitespace-pre-wrap break-words text-xs leading-4 text-foreground/85">
              Nota: {line.notes}
            </span>
          )}
          {line.state === "confirmed" && line.weight !== null && (
            <span className="block text-xs leading-4 text-foreground/85">
              Peso: {fmt(line.weight)} kg
            </span>
          )}
          {previous && !unavailable && (
            <span className="block text-xs leading-4 text-foreground/85">
              Prima: {fmt(previous.before)} → {fmt(previous.after)}
            </span>
          )}
          {line.sourceChanged && (
            <span role="alert" className="block text-xs font-medium leading-4 text-foreground">
              L'ordine del cliente è cambiato: controlla questo prodotto.
            </span>
          )}
          <span
            className={cn(
              "mt-auto block border-t pt-1 text-xs font-bold leading-4",
              TONE[tone].status,
            )}
          >
            {preparationCardStatus(line)}
          </span>
        </span>
      </button>
      <div className="absolute right-1.5 top-1.5 z-10 flex gap-1">
        {!locked && (
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={busy}
            aria-pressed={closed}
            aria-label={
              closed
                ? `Annulla «Non disponibile» per ${name}`
                : `Segna ${name} come non disponibile`
            }
            title={closed ? "Annulla «Non disponibile»" : "Non disponibile"}
            className="size-[26px] border-foreground/25 bg-background/90 p-0 shadow-sm [&_svg]:size-3.5"
            onClick={onToggleUnavailable}
          >
            {closed ? <Undo2 /> : <X />}
          </Button>
        )}
        {line.sellerProductId && (
          <Button
            asChild
            size="icon"
            variant="outline"
            title="Apri la pagina del prodotto"
            className="size-[26px] border-foreground/25 bg-background/90 p-0 shadow-sm [&_svg]:size-3.5"
          >
            <Link
              to="/vendite/prodotti"
              search={{ prodotto: line.sellerProductId }}
              aria-label={`Apri la pagina del prodotto ${name}`}
            >
              <Pencil />
            </Link>
          </Button>
        )}
      </div>
    </article>
  );
}
