import type { ReactNode } from "react";
import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDense } from "./use-display-density";

/** Shared purchase controls only: no inventory writes or unit conversions. */
export function ShoppingQuantityEditor({ input, quick, details, editable, locked = false, busy = false, ready, name, onConfirm, hideConfirm = false, compact = false }: {
  input: ReactNode; quick?: ReactNode; details?: ReactNode;
  editable: boolean; locked?: boolean; busy?: boolean; ready: boolean;
  name: string; onConfirm: () => void; hideConfirm?: boolean;
  /** Righe: niente intestazione, solo campo e U.M. */
  compact?: boolean;
}) {
  // Densità «Compatta» (scelta in «Visualizza dati»): campo, U.M., tasti rapidi e Conferma sulla stessa riga; a capo solo se serve.
  const dense = useDense() && !compact;
  if (dense) return <div data-dense-editor className="flex min-w-0 flex-wrap items-center gap-1">
    <div className="min-w-36 flex-1">{input}</div>
    {quick ? <div className="min-w-[8.5rem] flex-1">{quick}</div> : null}
    {editable && !hideConfirm ? <Button type="button" size="sm" variant={locked ? "secondary" : "default"}
      className="h-8 shrink-0 gap-1 px-2 text-xs" disabled={busy || (!locked && !ready)}
      aria-label={locked ? `Sblocca quantità di ${name}` : `Conferma quantità di ${name}`}
      title={locked ? "Modifica quantità" : "Conferma quantità"} onClick={onConfirm}>
      {locked ? <Pencil className="size-3.5" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
      {busy ? "Salvataggio…" : locked ? "Modifica" : "Conferma"}
    </Button> : null}
    <div className="w-full empty:hidden">{details}</div>
  </div>;
  return <div className="min-w-0 space-y-1.5 max-md:space-y-1">
    {compact ? null : <p className="text-[10px] font-semibold uppercase text-muted-foreground">Quantità da acquistare</p>}
    {input}
    {details}
    {editable && !hideConfirm ? <Button type="button" size="sm" variant={locked ? "secondary" : "default"}
      className="h-9 max-md:h-8 w-full gap-1 text-xs" disabled={busy || (!locked && !ready)}
      aria-label={locked ? `Sblocca quantità di ${name}` : `Conferma quantità di ${name}`}
      title={locked ? "Modifica quantità" : "Conferma quantità"} onClick={onConfirm}>
      {locked ? <Pencil className="size-3.5" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
      {busy ? "Salvataggio…" : locked ? "Modifica" : "Conferma"}
    </Button> : null}
    {quick}
  </div>;
}