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
import { LINK_STATUS_LABELS, REFUSAL_REASONS, type LinkRequest, type LinkRequestCompany } from "@/lib/company-link-requests";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  LINK_GROUP_COLORS,
  existingGroupColor,
  nextFreeGroupColor,
  type LinkGroupColor,
  type LinkGroupColors,
  type OwnerEmailCandidate,
} from "@/lib/sites-preview";
import { SUPPLIER_COLOR_NAMES, supplierColorVar, type SupplierColorCode } from "@/lib/supplier-color";

/** Sfondo tenue di un gruppo: stessa formula per righe, lista su telefono e anteprima. */
export function groupTintStyle(color: SupplierColorCode): React.CSSProperties {
  return { backgroundColor: `color-mix(in oklab, ${supplierColorVar(color)} var(--supplier-tint-amount), var(--background))` };
}

/** Le otto tinte dei gruppi come pallini: unico selettore usato nella finestra e nei menu. */
export function GroupColorSwatches({
  label,
  value,
  onChange,
}: {
  label: string;
  value: LinkGroupColor | undefined;
  onChange: (color: LinkGroupColor) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {LINK_GROUP_COLORS.map((code) => (
        <button
          key={code}
          type="button"
          aria-label={SUPPLIER_COLOR_NAMES[code]}
          aria-pressed={value === code}
          title={SUPPLIER_COLOR_NAMES[code]}
          className={`size-6 rounded-full border border-border outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
            value === code ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""
          }`}
          style={{ backgroundColor: supplierColorVar(code) }}
          onClick={(event) => {
            event.stopPropagation();
            onChange(code);
          }}
        />
      ))}
    </div>
  );
}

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

function Notice({ text = LINK_PREVIEW_NOTICE.replace("Anteprima: ", "") }: { text?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Badge variant="outline">Anteprima</Badge>
      <span>{text}</span>
    </div>
  );
}

const OTHER_EMAIL = "altra";

/** Anteprima isolata: le finestre restituiscono solo la scelta, non leggono né scrivono dati. */
export function AssociateCompaniesDialog({
  customers,
  groupColors,
  candidates = [],
  needsChoice = false,
  initialEmail,
  busy = false,
  onClose,
  onConfirm,
}: {
  customers: LinkPreviewCustomer[] | null;
  busy?: boolean;
  /** Email già collegate fra i selezionati: se serve la scelta, una di queste può diventare il titolare. */
  candidates?: OwnerEmailCandidate[];
  needsChoice?: boolean;
  /** «Correggi email e reinvia»: la finestra si apre con l'email della richiesta precedente, da correggere. */
  initialEmail?: string | undefined;
  /** Colori dei gruppi già presenti: servono a proporre la prima tinta libera. */
  groupColors: LinkGroupColors;
  onClose: () => void;
  onConfirm: (email: string, color: LinkGroupColor) => void | Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const [pick, setPick] = useState(OTHER_EMAIL);
  const [color, setColor] = useState<LinkGroupColor>(() => nextFreeGroupColor(groupColors));
  useEffect(() => {
    if (customers) {
      setTyped(initialEmail ?? "");
      setPick(initialEmail ? OTHER_EMAIL : needsChoice && candidates[0] ? candidates[0].email : OTHER_EMAIL);
      setColor(nextFreeGroupColor(groupColors));
    }
    // Si azzera solo all'apertura: la scelta dell'utente non va persa mentre scrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers]);
  const other = !needsChoice || pick === OTHER_EMAIL;
  const email = other ? typed : pick;
  const existing = existingGroupColor(groupColors, email);
  const shown = existing ?? color;
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const many = (customers?.length ?? 0) > 1;
  return (
    <Dialog open={Boolean(customers)} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{many ? "Associa aziende" : "Associa azienda"}</DialogTitle>
          <DialogDescription>
            Il cliente riceve una richiesta nella sua Dashboard e un avviso email. Può confermare ogni azienda o
            rifiutarla indicando il motivo. Con la conferma questa email diventa titolare di ogni azienda;
            l’email che l’azienda usa già resta attiva come amministratore.
            Colore e gruppo restano salvati; ordini, prezzi e dati rimangono separati.
          </DialogDescription>
        </DialogHeader>
        {needsChoice ? (
          <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm font-medium">
            {candidates.length > 1
              ? "Questi clienti sono già collegati ma non associati. Quale email vuoi usare per unirli?"
              : "Uno di questi clienti è già collegato. Vuoi usare la sua email per unirli?"}
          </p>
        ) : null}
        <CustomerList customers={customers ?? []} />
        {needsChoice ? (
          <div className="space-y-2">
            <RadioGroup value={pick} onValueChange={setPick} aria-label="Email del titolare da usare" className="gap-1.5">
              {[...candidates.map((c) => ({ value: c.email, text: `${c.email} — ${c.companyName}` })), { value: OTHER_EMAIL, text: "Un'altra email" }].map(
                (option) => (
                  <label
                    key={option.value}
                    className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <RadioGroupItem value={option.value} />
                    <span className="min-w-0 break-words">{option.text}</span>
                  </label>
                ),
              )}
            </RadioGroup>
            <p className="text-xs text-muted-foreground">
              La richiesta arriva solo all'email scelta. Nessun vecchio accesso viene disattivato.
            </p>
          </div>
        ) : null}
        {other ? (
          <div className="space-y-1">
            <Label htmlFor="link-owner-email">Email del titolare</Label>
            <Input
              id="link-owner-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="titolare@esempio.it"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        ) : null}
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Colore di sfondo del gruppo</p>
          {existing ? (
            <p className="text-xs text-muted-foreground">
              Gruppo già esistente: colore invariato. Si cambia dal menu Azioni.
            </p>
          ) : (
            <GroupColorSwatches label="Colore di sfondo del gruppo" value={color} onChange={setColor} />
          )}
          <div
            className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs"
            style={groupTintStyle(shown)}
            data-testid="group-color-preview"
            data-color={shown}
          >
            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: supplierColorVar(shown) }} />
            <span className="min-w-0 truncate font-medium">{customers?.[0]?.legal_name ?? "Cliente"}</span>
            <span className="ml-auto shrink-0 text-muted-foreground">Così appare la riga</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button disabled={!valid || busy} onClick={() => void onConfirm(email.trim(), shown)}>
            {busy ? "Invio in corso…" : "Invia richiesta"}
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
  onConfirm: () => void | Promise<void>;
}) {
  const count = customers?.length ?? 0;
  return (
    <Dialog open={Boolean(customers)} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{count > 1 ? "Scollega aziende" : "Scollega azienda"}</DialogTitle>
          <DialogDescription>
            Toglie l'azienda dal gruppo: il collegamento con il cliente, l'anagrafica e i dati restano invariati.
          </DialogDescription>
        </DialogHeader>
        {selectedCount > count ? (
          <p className="text-xs text-muted-foreground">
            {count} dei {selectedCount} selezionati {count === 1 ? "è in un gruppo: tolgo solo questo" : "sono in un gruppo: tolgo solo questi"}.
          </p>
        ) : null}
        <CustomerList customers={customers ?? []} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button variant="destructive" onClick={() => void onConfirm()}>
            Togli dal gruppo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** «Vedi risposta»: ciò che il cliente o l'amministratore attuale ha risposto per quell'azienda. */
export function LinkResponseDialog({
  found,
  onClose,
}: {
  found: { request: LinkRequest; company: LinkRequestCompany } | null;
  onClose: () => void;
}) {
  const company = found?.company;
  const rows: [string, string][] = company
    ? [
        ["Stato", LINK_STATUS_LABELS[company.status]],
        ["Email del titolare", found.request.ownerEmail],
        ...(company.decidedBy ? ([["Risposta di", company.decidedBy === "titolare" ? "Nuovo titolare" : `Amministratore attuale (${company.currentAdminEmail})`]] as [string, string][]) : []),
        ...(company.refusal ? ([["Motivo", REFUSAL_REASONS.find((item) => item.key === company.refusal!.reason)?.label ?? "Altro"]] as [string, string][]) : []),
        ...(company.refusal?.note ? ([["Nota", company.refusal.note]] as [string, string][]) : []),
        ...(found.request.message ? ([["Messaggio per il fornitore", found.request.message]] as [string, string][]) : []),
      ]
    : [];
  return (
    <Dialog open={Boolean(found)} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Risposta del cliente</DialogTitle>
          <DialogDescription>{company?.name}</DialogDescription>
        </DialogHeader>
        <dl className="space-y-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-words text-sm">{value}</dd>
            </div>
          ))}
        </dl>
        {company?.status === "in_attesa" ? <p className="text-sm text-muted-foreground">Il cliente non ha ancora risposto.</p> : null}
        <Notice />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Chiudi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
