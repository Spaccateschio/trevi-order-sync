import { useEffect, useRef, type ReactNode } from "react";
import { Pencil, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QUANTITY_LOOK_CLASS, type QuantityLook } from "./card-quantity-look";
import { openedCardScrollDelta } from "@/lib/opened-card-scroll";

/** One mounted set of existing controls. Opening/closing never invokes a persistence callback. */
export function ShoppingMobileCard({ id, name, open, onToggle, header, summary, supplier, suggested, warnings, children, locked, recheck, busy, extras, look = "vuota" }: {
  /** Aspetto «con quantità» (bordo e fascia verdi): sola presentazione. */
  look?: QuantityLook;
  id: string; name: string; open: boolean; onToggle: () => void;
  /** Voci scelte nel menu «Cosa vedere» visibili anche a card chiusa (es. tasti rapidi): solo bozza locale, nessun salvataggio. */
  extras?: ReactNode;
  header: ReactNode; summary: ReactNode; supplier: ReactNode; suggested: ReactNode;
  warnings: ReactNode; children: ReactNode; locked: boolean; recheck: boolean; busy: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const reveal = () => {
      const card = ref.current;
      if (!card) return;
      const box = card.getBoundingClientRect();
      const toolbar = document.querySelector('[data-tour="spesa.barra"]')?.getBoundingClientRect();
      const top = Math.max((viewport?.offsetTop ?? 0) + 76, (toolbar?.bottom ?? 0) + 8);
      // Leave space for the existing fixed navigation and the inline Confirm control.
      const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 160;
      const delta = openedCardScrollDelta(box.top, box.bottom, top, bottom);
      if (delta) window.scrollBy({ top: delta, behavior: "smooth" });
    };
    const element = ref.current;
    const frame = requestAnimationFrame(() => {
      element?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus({ preventScroll: true });
      reveal();
      viewport?.addEventListener("resize", reveal);
      element?.addEventListener("focusin", reveal);
    });
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", reveal);
      element?.removeEventListener("focusin", reveal);
    };
  }, [open]);

  return <article ref={ref} id={`item-${id}`} data-mobile-card data-open={open} className={cn("min-w-0 scroll-mt-20 rounded-md border-2 border-border bg-card p-2", locked && "border-primary/60 bg-primary/15", QUANTITY_LOOK_CLASS[look], recheck && "border-warning bg-warning/10", open && look === "vuota" && "border-primary")} data-quantity-look={look}>
    {header}
    {warnings}
    <Button type="button" variant="ghost" disabled={busy} onClick={onToggle} aria-expanded={open} aria-controls={`mobile-details-${id}`} aria-label={`${open ? "Chiudi" : "Apri"} quantità di ${name}`}
      className="mt-1 h-auto min-h-8 w-full justify-between gap-2 rounded-sm bg-muted px-2 py-1 text-left whitespace-normal">
      <span className="min-w-0 flex-1">{summary}</span>
      {open ? <ChevronUp className="size-4 shrink-0 text-muted-foreground" /> : <Pencil className="size-4 shrink-0 text-muted-foreground" />}
    </Button>
    {extras ? <div className="mt-1 space-y-1 empty:hidden">{extras}</div> : null}
    <div className="mt-1 flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-xs text-muted-foreground empty:hidden">{supplier}{suggested}</div>
    {open ? <div id={`mobile-details-${id}`} className="mt-2 space-y-2">{children}</div> : null}
  </article>;
}