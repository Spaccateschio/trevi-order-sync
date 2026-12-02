import { MessageSquareText } from "lucide-react";

import type { SupplierNote } from "@/lib/product-notes";

/** «Nota del fornitore» in sola lettura sulle card del cliente: mai modificabile da qui. */
export function SupplierNoteLine({ notes, showSupplier = true }: { notes: SupplierNote[] | undefined; showSupplier?: boolean }) {
  if (!notes?.length) return null;
  return (
    <div className="space-y-0.5">
      {notes.map((n) => (
        <p key={`${n.supplierName ?? ""}|${n.note}`} className="flex items-start gap-1 text-[11px] leading-tight text-muted-foreground">
          <MessageSquareText className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">
            <span className="font-medium text-foreground">Nota del fornitore{showSupplier && n.supplierName ? ` (${n.supplierName})` : ""}:</span> {n.note}
          </span>
        </p>
      ))}
    </div>
  );
}
