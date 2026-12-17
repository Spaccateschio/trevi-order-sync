import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const LINK_PREVIEW_NOTICE = "Anteprima: il collegamento reale non è ancora attivo";

export type LinkPreviewCustomer = {
  id: string;
  legal_name: string;
  vat_number: string | null;
  internal_reference: string | null;
};

function CustomerList({ customers }: { customers: LinkPreviewCustomer[] }) {
  return (
    <ul className="max-h-56 space-y-1.5 overflow-y-auto">
      {customers.map((customer) => (
        <li key={customer.id} className="rounded-lg border border-border bg-card px-3 py-2">
          <p className="truncate text-sm font-semibold">{customer.legal_name}</p>
          <p className="truncate text-xs text-muted-foreground">
            P.IVA {customer.vat_number || "—"} · Codice Danea {customer.internal_reference || "—"}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Notice() {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Badge variant="outline">Anteprima</Badge>
      <span>{LINK_PREVIEW_NOTICE.replace("Anteprima: ", "")}</span>
    </div>
  );
}

/** Anteprima isolata: le finestre restituiscono solo la scelta, non leggono né scrivono dati. */
export function AssociateCompaniesDialog({
  customers,
  onClose,
  onConfirm,
}: {
  customers: LinkPreviewCustomer[] | null;
  onClose: () => void;
  onConfirm: (email: string) => void;
}) {
  const [email, setEmail] = useState("");
  useEffect(() => {
    if (customers) setEmail("");
  }, [customers]);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const many = (customers?.length ?? 0) > 1;
  return (
    <Dialog open={Boolean(customers)} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{many ? "Associa aziende" : "Associa azienda"}</DialogTitle>
          <DialogDescription>
            Il titolare riceve un solo invito e, dopo l'accettazione, vede queste aziende sotto un unico accesso. Ogni
            azienda resta separata (ordini, prezzi, dati).
          </DialogDescription>
        </DialogHeader>
        <CustomerList customers={customers ?? []} />
        <div className="space-y-1">
          <Label htmlFor="link-owner-email">Email del titolare</Label>
          <Input
            id="link-owner-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            placeholder="titolare@esempio.it"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <Notice />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button disabled={!valid} onClick={() => onConfirm(email.trim())}>
            Conferma
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function UnlinkCompaniesDialog({
  customers,
  selectedCount,
  onClose,
  onConfirm,
}: {
  customers: LinkPreviewCustomer[] | null;
  /** Quanti clienti erano selezionati: se sono più dei collegati, la finestra lo dice. */
  selectedCount: number;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const count = customers?.length ?? 0;
  return (
    <Dialog open={Boolean(customers)} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{count > 1 ? "Scollega aziende" : "Scollega azienda"}</DialogTitle>
          <DialogDescription>
            Toglie solo il collegamento: nessun cliente e nessun dato viene cancellato.
          </DialogDescription>
        </DialogHeader>
        {selectedCount > count ? (
          <p className="text-xs text-muted-foreground">
            {count} dei {selectedCount} selezionati {count === 1 ? "è collegato: scollego solo questo" : "sono collegati: scollego solo questi"}.
          </p>
        ) : null}
        <CustomerList customers={customers ?? []} />
        <Notice />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            Scollega
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
