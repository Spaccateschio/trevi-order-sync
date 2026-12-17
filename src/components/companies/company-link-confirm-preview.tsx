import { Link } from "@tanstack/react-router";
import { Building2, Check, Clock, Minus, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  LINK_STATUS_LABELS,
  REFUSAL_REASONS,
  needsCurrentAdmin,
  refusalError,
  refusalText,
  submitLabel,
  validateResponse,
  type CompanyChoice,
  type LinkRequest,
  type LinkRequestCompany,
  type RefusalReason,
} from "@/lib/company-link-requests";
import { linkPreviewActions, oldEmailInfos, useLinkPreview, type LinkPreviewState, type OldEmailInfo } from "@/lib/company-link-requests-store";
import { deactivatedNotice, deactivationDate, formatDay, transitionNotice, transitionSummary } from "@/lib/old-email-transition";

const ACCEPT: CompanyChoice = { accepted: true, reason: "", note: "" };

function ReasonFields({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: Pick<CompanyChoice, "reason" | "note">;
  onChange: (patch: Partial<CompanyChoice>) => void;
}) {
  const error = refusalError(value);
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-motivo`}>Motivo</Label>
        <Select value={value.reason} onValueChange={(reason) => onChange({ reason: reason as RefusalReason })}>
          <SelectTrigger id={`${idPrefix}-motivo`}>
            <SelectValue placeholder="Scegli il motivo" />
          </SelectTrigger>
          <SelectContent>
            {REFUSAL_REASONS.map((reason) => (
              <SelectItem key={reason.key} value={reason.key}>
                {reason.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-nota`}>Nota {value.reason === "altro" ? "(obbligatoria)" : "(facoltativa)"}</Label>
        <Input id={`${idPrefix}-nota`} value={value.note} maxLength={200} onChange={(event) => onChange({ note: event.target.value })} />
      </div>
      {error ? <p className="text-xs text-destructive sm:col-span-2">{error}</p> : null}
    </div>
  );
}

function StatusBadge({ company }: { company: LinkRequestCompany }) {
  const Icon = company.status === "confermata" ? Check : company.status === "rifiutata" ? X : Clock;
  return (
    <Badge variant={company.status === "confermata" ? "secondary" : "outline"} className="shrink-0">
      <Icon className="mr-1 size-3.5" aria-hidden="true" />
      {LINK_STATUS_LABELS[company.status]}
    </Badge>
  );
}

function CompanyHead({ company, supplier }: { company: LinkRequestCompany; supplier: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Building2 className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{company.name}</span>
      </p>
      <p className="truncate text-xs text-muted-foreground">
        P.IVA {company.vat || "—"} · Fornitore: {supplier}
      </p>
    </div>
  );
}

/** Riepilogo «Email in transizione» per il titolare e per l'amministratore attuale. */
function TransitionSummary({ infos, state }: { infos: OldEmailInfo[]; state: LinkPreviewState }) {
  if (!infos.length) return null;
  return (
    <section aria-label="Email in transizione" className="space-y-2 rounded-lg border border-border bg-card p-3">
      <h3 className="text-sm font-semibold">Email in transizione</h3>
      {infos.map((info) => {
        const keep = state.oldEmails[info.email]?.keep ?? "disattiva";
        return (
          <div key={info.email} className="space-y-2 rounded-md border border-border p-2">
            <p className="break-words text-sm">
              {transitionSummary(info.email, info.status, info.left)}
              <span className="block text-xs text-muted-foreground">{info.companyName}</span>
            </p>
            <RadioGroup
              value={keep}
              onValueChange={(value) => linkPreviewActions.setOldEmail(info.email, { keep: value as "disattiva" | "collaboratore" })}
              aria-label={`Cosa fare di ${info.email}`}
              className="gap-1.5"
            >
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="disattiva" /> Disattiva alla scadenza
              </label>
              <label className="flex flex-wrap items-center gap-2 text-sm">
                <RadioGroupItem value="collaboratore" /> Mantieni come collaboratore
                <Badge variant="outline">Ruoli: fase successiva</Badge>
              </label>
            </RadioGroup>
            {info.status === "disattivata" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  linkPreviewActions.setOldEmail(info.email, { reactivated: true });
                  toast.success(`${info.email} riattivata nell'anteprima`);
                }}
              >
                Riattiva {info.email}
              </Button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

function OwnerView({ request, state }: { request: LinkRequest; state: LinkPreviewState }) {
  const [choices, setChoices] = useState<Record<string, CompanyChoice>>({});
  const [message, setMessage] = useState("");
  const choice = (id: string) => choices[id] ?? ACCEPT;
  const patch = (id: string, change: Partial<CompanyChoice>) => setChoices((all) => ({ ...all, [id]: { ...(all[id] ?? ACCEPT), ...change } }));
  const errors = validateResponse(request, choices);

  if (request.answered) {
    const group = (status: LinkRequestCompany["status"][]) => request.companies.filter((company) => status.includes(company.status));
    const blocks: [string, LinkRequestCompany[]][] = [
      ["Confermate", group(["confermata"])],
      ["Rifiutate", group(["rifiutata"])],
      ["In attesa dell'amministratore attuale", group(["in_attesa_amministratore", "in_attesa"])],
    ];
    return (
      <div className="space-y-3">
        <section aria-label="Riepilogo della risposta" className="space-y-3 rounded-lg border border-border bg-card p-3">
          <h2 className="text-base font-semibold">Risposta inviata a {request.supplierName}</h2>
          {blocks.map(([title, companies]) =>
            companies.length ? (
              <div key={title}>
                <p className="text-xs font-medium text-muted-foreground">{title}</p>
                <ul className="mt-1 space-y-1">
                  {companies.map((company) => (
                    <li key={company.id} className="text-sm">
                      <span className="font-medium">{company.name}</span>
                      {company.refusal ? <span className="text-muted-foreground"> — {refusalText(company.refusal)}</span> : null}
                      {company.status === "in_attesa_amministratore" ? <span className="text-muted-foreground"> — {company.currentAdminEmail}</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
          {request.message ? <p className="text-sm text-muted-foreground">Messaggio per il fornitore: "{request.message}"</p> : null}
        </section>
        <TransitionSummary infos={oldEmailInfos(state).filter((info) => info.ownerEmail === request.ownerEmail)} state={state} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {request.companies.map((company) => {
          const locked = needsCurrentAdmin(company, request.ownerEmail);
          const current = choice(company.id);
          return (
            <li key={company.id} className="rounded-lg border border-border bg-card p-3">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                <Checkbox
                  className="mt-0.5"
                  checked={!locked && current.accepted}
                  disabled={locked}
                  aria-label={`Collega ${company.name}`}
                  onCheckedChange={(checked) => patch(company.id, { accepted: checked === true })}
                />
                <div className="min-w-0">
                  <CompanyHead company={company} supplier={request.supplierName} />
                  {locked ? (
                    <p className="mt-1 text-xs text-muted-foreground">Richiede la conferma dell'amministratore attuale ({company.currentAdminEmail})</p>
                  ) : !current.accepted ? (
                    <ReasonFields idPrefix={`rifiuto-${company.id}`} value={current} onChange={(change) => patch(company.id, change)} />
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-1">
        <Label htmlFor="messaggio-fornitore">Messaggio per il fornitore (facoltativo)</Label>
        <Textarea id="messaggio-fornitore" rows={2} maxLength={300} value={message} onChange={(event) => setMessage(event.target.value)} />
      </div>
      <Button
        className="w-full sm:w-auto"
        disabled={Object.keys(errors).length > 0}
        onClick={() => {
          linkPreviewActions.answer(request.ownerEmail, choices, message);
          toast.success("Risposta inviata nell'anteprima");
        }}
      >
        {submitLabel(request, choices)}
      </Button>
    </div>
  );
}

function AdminView({ request, company, state }: { request: LinkRequest; company: LinkRequestCompany; state: LinkPreviewState }) {
  const [refusing, setRefusing] = useState(false);
  const [refusal, setRefusal] = useState<Pick<CompanyChoice, "reason" | "note">>({ reason: "", note: "" });
  const decided = company.status === "confermata" || company.status === "rifiutata";
  return (
    <div className="space-y-3">
      <section className="space-y-3 rounded-lg border border-border bg-card p-3">
        <p className="text-sm">
          <span className="font-semibold">{request.supplierName}</span> chiede di unire la tua azienda all'accesso{" "}
          <span className="font-semibold break-words">{request.ownerEmail}</span>.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <CompanyHead company={company} supplier={request.supplierName} />
          <StatusBadge company={company} />
        </div>
        {decided ? (
          <p className="text-sm text-muted-foreground">
            {company.status === "confermata" ? "Hai approvato l'unione." : `Hai rifiutato l'unione${company.refusal ? `: ${refusalText(company.refusal)}` : ""}.`}
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Se approvi, {request.ownerEmail} vede questa azienda nel suo accesso unico. Ordini, prezzi e dati restano dell'azienda.
            </p>
            {refusing ? <ReasonFields idPrefix={`amm-${company.id}`} value={refusal} onChange={(change) => setRefusal((value) => ({ ...value, ...change }))} /> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  linkPreviewActions.adminDecide(request.ownerEmail, company.id, { approve: true, reason: "", note: "" });
                  toast.success("Unione approvata nell'anteprima");
                }}
              >
                Approva
              </Button>
              {refusing ? (
                <Button
                  variant="destructive"
                  disabled={Boolean(refusalError(refusal))}
                  onClick={() => {
                    linkPreviewActions.adminDecide(request.ownerEmail, company.id, { approve: false, ...refusal });
                    toast.success("Unione rifiutata nell'anteprima");
                  }}
                >
                  Conferma il rifiuto
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setRefusing(true)}>
                  Rifiuta
                </Button>
              )}
            </div>
          </>
        )}
      </section>
      <TransitionSummary infos={oldEmailInfos(state).filter((info) => info.companyId === company.id)} state={state} />
    </div>
  );
}

function OldEmailView({ infos, state }: { infos: OldEmailInfo[]; state: LinkPreviewState }) {
  const [email, setEmail] = useState("");
  const [dismissed, setDismissed] = useState(false);
  const info = infos.find((item) => item.email === email) ?? infos[0];
  if (!info) {
    return (
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        Nessuna vecchia email in transizione: serve almeno un'azienda approvata dal suo amministratore attuale. Apri la vista di un amministratore e premi
        «Approva».
      </p>
    );
  }
  const sendLink = () => toast.success(`Link di accesso inviato a ${info.ownerEmail} nell'anteprima: nessuna email è partita`);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="vecchia-email">Entra con</Label>
          <Select value={info.email} onValueChange={(value) => { setEmail(value); setDismissed(false); }}>
            <SelectTrigger id="vecchia-email">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {infos.map((item) => (
                <SelectItem key={item.email} value={item.email}>
                  {item.email} — {item.companyName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">
            Giorni trascorsi: <span data-testid="giorni-trascorsi">{state.daysElapsed}</span>
          </p>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
            <Button size="icon" variant="outline" className="size-8" aria-label="Un giorno in meno" onClick={() => linkPreviewActions.setDaysElapsed(state.daysElapsed - 1)}>
              <Minus />
            </Button>
            <Slider min={0} max={12} step={1} value={[state.daysElapsed]} onValueChange={([value]) => linkPreviewActions.setDaysElapsed(value ?? 0)} />
            <Button size="icon" variant="outline" className="size-8" aria-label="Un giorno in più" onClick={() => linkPreviewActions.setDaysElapsed(state.daysElapsed + 1)}>
              <Plus />
            </Button>
          </div>
        </div>
        <Button size="sm" variant="outline" className="sm:col-span-2 sm:justify-self-start" onClick={() => setDismissed(false)}>
          Simula nuovo accesso
        </Button>
      </div>

      {info.status === "disattivata" ? (
        <section aria-label="Email non più attiva" className="space-y-3 rounded-lg border border-destructive bg-card p-6 text-center">
          <h2 className="text-lg font-semibold break-words">{deactivatedNotice(info.ownerEmail)}</h2>
          <p className="text-sm text-muted-foreground">
            Dal {formatDay(deactivationDate(info.confirmedOn))} l'accesso con {info.email} è disattivato. Nessun utente è stato cancellato: il titolare o il
            fornitore possono riattivarla.
          </p>
          <Button onClick={sendLink}>Invia il link di accesso a {info.ownerEmail}</Button>
        </section>
      ) : (
        <>
          {info.status !== "attiva" && !dismissed ? (
            <section
              role="alert"
              data-urgent={info.status === "avviso_urgente"}
              className={`space-y-2 rounded-lg border-2 p-3 ${
                info.status === "avviso_urgente" ? "border-destructive bg-destructive/10" : "border-warning bg-warning/15"
              }`}
            >
              <p className="text-sm font-semibold break-words">{transitionNotice({ confirmedOn: info.confirmedOn, today: info.today, ownerEmail: info.ownerEmail })}</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={sendLink}>
                  Invia il link di accesso a {info.ownerEmail}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDismissed(true)}>
                  Ho capito
                </Button>
              </div>
            </section>
          ) : null}
          {info.status === "attiva" ? <p className="text-sm text-muted-foreground">{info.email} è stata riattivata: entra normalmente, senza avviso.</p> : null}
          <section aria-label="Pagina d'esempio" className="space-y-2 rounded-lg border border-dashed border-border p-4">
            <p className="text-sm font-semibold">{info.companyName}</p>
            <p className="text-xs text-muted-foreground">Pagina d'esempio: chi entra con {info.email} continua a lavorare normalmente; l'avviso sta in alto in ogni pagina.</p>
            <div className="space-y-1.5" aria-hidden="true">
              <div className="h-3 w-2/3 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="h-3 w-3/5 rounded bg-muted" />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/** Anteprima isolata della conferma lato cliente: tutto resta in memoria nella scheda, nessun dato vero. */
export function CompanyLinkConfirmPreview() {
  const state = useLinkPreview();
  const [owner, setOwner] = useState<string | null>(null);
  const [view, setView] = useState("titolare");
  useEffect(() => {
    linkPreviewActions.ensureExample();
  }, []);

  const request = state.requests.find((item) => item.ownerEmail === owner) ?? state.requests.at(-1);
  if (!request) return <p className="text-sm text-muted-foreground">Preparo la richiesta d'esempio…</p>;

  const admins = request.companies.filter((company) => needsCurrentAdmin(company, request.ownerEmail));
  const adminCompany = view.startsWith("amm:") ? admins.find((company) => `amm:${company.id}` === view) : undefined;
  const shownView = view === "vecchia" || adminCompany ? view : "titolare";
  const infos = oldEmailInfos(state).filter((info) => info.ownerEmail === request.ownerEmail);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">Anteprima — nessun salvataggio, nessuna email</Badge>
        <Button asChild size="sm" variant="ghost" className="ml-auto">
          <Link to="/vendite/clienti">Torna a Clienti</Link>
        </Button>
      </div>

      <div className="grid gap-3 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-2">
        {state.requests.length > 1 ? (
          <div className="space-y-1">
            <Label htmlFor="richiesta">Richiesta</Label>
            <Select value={request.ownerEmail} onValueChange={(value) => { setOwner(value); setView("titolare"); }}>
              <SelectTrigger id="richiesta">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {state.requests.map((item) => (
                  <SelectItem key={item.ownerEmail} value={item.ownerEmail}>
                    {item.ownerEmail}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label htmlFor="guarda-come">Guarda come</Label>
          <Select value={shownView} onValueChange={setView}>
            <SelectTrigger id="guarda-come">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="titolare">Nuovo titolare ({request.ownerEmail})</SelectItem>
              {admins.map((company) => (
                <SelectItem key={company.id} value={`amm:${company.id}`}>
                  Amministratore attuale di {company.name}
                </SelectItem>
              ))}
              <SelectItem value="vecchia">Vecchia email</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {shownView === "titolare" ? (
        <>
          <h1 className="text-lg font-semibold">
            {request.supplierName} vuole collegare queste aziende al tuo accesso (email: <span className="break-words">{request.ownerEmail}</span>)
          </h1>
          <OwnerView key={request.ownerEmail} request={request} state={state} />
        </>
      ) : adminCompany ? (
        <AdminView key={adminCompany.id} request={request} company={adminCompany} state={state} />
      ) : (
        <OldEmailView infos={infos} state={state} />
      )}
    </div>
  );
}
