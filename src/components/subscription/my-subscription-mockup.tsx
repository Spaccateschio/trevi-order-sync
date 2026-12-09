import { useState } from "react";
import { CreditCard, Clock } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  SELL_ACCESS_LABELS, billingProfileProblems, canManageSubscription, formatPlanAmount, monthlyEquivalent, sellAccess, showsTrialNotice,
  type BillingProfile, type SubscriptionFacts, type SubscriptionRules,
} from "@/lib/subscription";
import { DEMO_NOW, DEMO_PLANS, DEMO_RULES, type DemoPlan } from "./subscription-demo-data";
import { SubscriptionCancellationMockup } from "./subscription-cancellation-mockup";
import type { CancellationPreviewState } from "@/lib/subscription-onboarding";

// Nell'anteprima l'interruttore è acceso per mostrare anche lo stato «fermato».
const RULES: SubscriptionRules = { ...DEMO_RULES, enforcement: true };
const none: SubscriptionFacts = { exempt: false, manuallySuspended: false, trialEndsAt: null, paidUntil: null, paymentFailedAt: null };

const CASES: { key: string; label: string; facts: SubscriptionFacts; invoices: string[] }[] = [
  { key: "prova", label: "In prova, 12 giorni rimasti", facts: { ...none, trialEndsAt: "2026-12-19T09:00:00Z" }, invoices: [] },
  { key: "prova_fine", label: "In prova, ultimi 3 giorni", facts: { ...none, trialEndsAt: "2026-12-10T09:00:00Z" }, invoices: [] },
  { key: "scaduta", label: "Prova scaduta", facts: { ...none, trialEndsAt: "2026-12-02T09:00:00Z" }, invoices: [] },
  { key: "attiva", label: "Abbonamento attivo", facts: { ...none, paidUntil: "2026-12-28T09:00:00Z" }, invoices: ["2026-11-28T09:00:00Z", "2026-10-28T09:00:00Z"] },
  { key: "attiva_rimborso", label: "Attiva, pagamento entro 2 giorni", facts: { ...none, paidUntil: "2027-01-06T09:00:00Z" }, invoices: ["2026-12-06T09:00:00Z"] },
  { key: "rinnovo_rimborso", label: "Secondo pagamento entro 2 giorni", facts: { ...none, paidUntil: "2027-01-06T09:00:00Z" }, invoices: ["2026-12-06T09:00:00Z", "2026-11-06T09:00:00Z"] },
  { key: "fallito", label: "Pagamento non riuscito, in tolleranza", facts: { ...none, paidUntil: "2026-12-05T09:00:00Z", paymentFailedAt: "2026-12-05T09:00:00Z" }, invoices: ["2026-11-05T09:00:00Z"] },
  { key: "fallito_oltre", label: "Pagamento non riuscito, tolleranza finita", facts: { ...none, paymentFailedAt: "2026-11-25T09:00:00Z" }, invoices: ["2026-10-25T09:00:00Z"] },
  { key: "esente", label: "Esente", facts: { ...none, exempt: true }, invoices: [] },
];

const FIELDS: { key: keyof BillingProfile; label: string }[] = [
  { key: "legalName", label: "Ragione sociale" },
  { key: "vatNumber", label: "Partita IVA" },
  { key: "taxCode", label: "Codice fiscale" },
  { key: "address", label: "Indirizzo di fatturazione" },
  { key: "sdiCode", label: "Codice SDI" },
  { key: "pec", label: "PEC" },
];
const EMPTY_PROFILE: BillingProfile = { legalName: "", vatNumber: "", taxCode: "", address: "", sdiCode: "", pec: "" };

const day = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" });
const money = (n: number, currency: string) => new Intl.NumberFormat("it-IT", { style: "currency", currency }).format(n);
const stripeNote = (what: string) => toast.info(`Anteprima: nell'app vera qui si apre la pagina sicura di Stripe per ${what}.`);

export function MySubscriptionMockup() {
  const [caseKey, setCaseKey] = useState("prova_fine");
  const [isAdmin, setIsAdmin] = useState(true);
  const [plan, setPlan] = useState<DemoPlan | null>(null);
  const [profile, setProfile] = useState<BillingProfile>(EMPTY_PROFILE);
  const [accepted, setAccepted] = useState(false);
  const [cancellation, setCancellation] = useState<{ key: string; outcome: CancellationPreviewState } | null>(null);

  const current = CASES.find((c) => c.key === caseKey) ?? CASES[0];
  if (!current) return null;
  const access = sellAccess(current.facts, RULES, DEMO_NOW);
  const cancelled = cancellation?.key === caseKey ? cancellation.outcome : null;
  const notice = !cancelled && showsTrialNotice(access, RULES);
  const canManage = canManageSubscription(isAdmin ? ["amministratore"] : ["operatore"]);
  const canActivate = access.state === "in_prova" || access.state === "scaduta";
  const problems = billingProfileProblems(profile);

  function pay() {
    setPlan(null);
    stripeNote("pagare");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="space-y-3 rounded-md border border-dashed border-border p-3">
        <div className="space-y-2">
          <Label htmlFor="demo-case">Situazione di esempio (solo anteprima)</Label>
          <Select value={caseKey} onValueChange={(key) => { setCaseKey(key); setCancellation(null); }}>
            <SelectTrigger id="demo-case" className="min-h-11"><SelectValue /></SelectTrigger>
            <SelectContent>{CASES.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <Label htmlFor="demo-admin">Sono titolare o amministratore</Label>
          <Switch id="demo-admin" checked={isAdmin} onCheckedChange={setIsAdmin} />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">Esempi da confermare: rimborso automatico solo al primo pagamento, decisione della piattaforma dai successivi; dopo un rimborso l'accesso a Vendo termina subito. La fase reale non è approvata.</p>

      <section aria-labelledby="home-notice-title" className="space-y-2">
        <h2 id="home-notice-title" className="text-sm font-medium text-muted-foreground">Come appare nella Home</h2>
        {cancelled === "refunded" ? (
          <Alert variant="destructive"><AlertTitle>Accesso a Vendo terminato</AlertTitle><AlertDescription>Rimborso simulato completato: accesso terminato subito. I dati e gli ordini esistenti non vengono cancellati. Esempio da confermare.</AlertDescription></Alert>
        ) : notice ? (
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-accent/40 p-3">
            <Clock className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            <p className="min-w-0 text-sm">Prova gratuita: ancora <strong>{access.daysLeft} giorni</strong>.</p>
            {canManage && <Button size="sm" className="min-h-11 shrink-0" onClick={() => toast.info("Anteprima: apre «Il mio abbonamento».")}>Gestisci</Button>}
          </div>
        ) : access.blocked ? (
          <Alert variant="destructive">
            <AlertTitle>Nuovi ordini sospesi</AlertTitle>
            <AlertDescription>I tuoi dati e gli ordini già ricevuti restano disponibili. {canManage ? "Attiva l'abbonamento per ricevere di nuovo ordini." : "Chiedi al titolare o a un amministratore di attivare l'abbonamento."}</AlertDescription>
          </Alert>
        ) : (
          <p className="text-sm text-muted-foreground">Nessun avviso in Home in questa situazione.</p>
        )}
      </section>

      <Card>
        <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 space-y-0 p-4">
          <CardTitle className="text-lg">Il mio abbonamento</CardTitle>
          <Badge variant={access.blocked || access.state === "pagamento_fallito" ? "destructive" : "secondary"}>{cancelled === "trial_no_charge" ? "Prova annullata" : cancelled === "refunded" ? "Accesso terminato" : cancelled === "refund_eligible" ? "Rimborso richiesto" : cancelled ? "Rinnovo fermato" : SELL_ACCESS_LABELS[access.state]}</Badge>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0 text-sm">
          {access.state === "in_prova" && !cancelled && current.facts.trialEndsAt && <p>Prova gratuita fino al {day(current.facts.trialEndsAt)}: ancora <strong>{access.daysLeft} giorni</strong>. Nessun addebito durante la prova; poi addebito e rinnovo automatici del piano scelto.</p>}
          {access.state === "scaduta" && current.facts.trialEndsAt && <p>La prova è finita il {day(current.facts.trialEndsAt)}. Nessun dato è stato cancellato: gli ordini già ricevuti si completano, i nuovi ordini ripartono appena attivi l'abbonamento.</p>}
          {access.state === "attiva" && !cancelled && current.facts.paidUntil && <p>Prossimo rinnovo automatico il {day(current.facts.paidUntil)}.</p>}
          {access.state === "pagamento_fallito" && <p>L'ultimo rinnovo non è riuscito. {access.blocked ? "I nuovi ordini sono sospesi finché non aggiorni la carta." : `Aggiorna la carta entro ${access.daysLeft} giorni: nel frattempo tutto funziona.`}</p>}
          {access.state === "esente" && <p>La tua azienda è esente: nessun pagamento richiesto e nessun blocco.</p>}

          {!canManage && access.state !== "esente" && (
            <p className="rounded-md border border-border p-3">Solo il titolare e gli amministratori dell'azienda possono pagare, cambiare carta o annullare.</p>
          )}

          {canManage && canActivate && !cancelled && (
            <div className="space-y-2">
              <p className="font-medium">Scegli un piano</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {DEMO_PLANS.map((p) => {
                  const perMonth = monthlyEquivalent(p.amount, p.period);
                  return (
                    <li key={p.id} className="space-y-2 rounded-md border border-border p-3">
                      <p className="font-medium">{p.name}</p>
                      <p>{formatPlanAmount(p.amount, p.currency, p.period)}{p.vatIncluded ? ", IVA inclusa" : " + IVA"}</p>
                      <p className="text-muted-foreground">
                        {p.period === "annuale" ? "Un solo addebito all'anno" : "Un addebito al mese"}
                        {perMonth !== null ? `, pari a ${money(perMonth, p.currency)} al mese` : ""}
                      </p>
                      <Button className="min-h-11 w-full" onClick={() => setPlan(p)}>Attiva abbonamento</Button>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted-foreground">Il pagamento avviene sulla pagina di Stripe: l'app non vede né salva i dati della carta.</p>
            </div>
          )}

          {canManage && cancelled !== "refunded" && (access.state === "attiva" || access.state === "pagamento_fallito") && (
            <div className="flex flex-wrap gap-2">
              <Button className="min-h-11" variant={access.state === "pagamento_fallito" ? "default" : "outline"} onClick={() => stripeNote("cambiare la carta")}>
                <CreditCard className="h-4 w-4" aria-hidden /> Cambia carta
              </Button>
            </div>
          )}

          {canManage && (access.state === "attiva" || access.state === "in_prova") && <SubscriptionCancellationMockup key={caseKey} inTrial={access.state === "in_prova"} paidAt={current.invoices[0] ?? null} paidUntil={current.facts.paidUntil} paymentNumber={current.invoices.length} onCancelled={(outcome) => setCancellation({ key: caseKey, outcome })} />}

          {access.state !== "esente" && (
            <div className="space-y-2">
              <p className="font-medium">Fatture</p>
              {current.invoices.length ? (
                <ul className="divide-y divide-border">
                  {current.invoices.map((d) => (
                    <li key={d} className="flex min-h-11 items-center justify-between gap-3">
                      <span>{day(d)}</span>
                      <Button size="sm" variant="link" className="min-h-11" onClick={() => stripeNote("scaricare la fattura")}>Scarica</Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted-foreground">Ancora nessuna fattura.</p>}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={plan !== null} onOpenChange={(o) => { if (!o) setPlan(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Dati per la fattura</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Piano {plan?.name}: {plan ? formatPlanAmount(plan.amount, plan.currency, plan.period) : ""}. Serve il codice SDI oppure la PEC.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-1">
                <Label htmlFor={`bill-${f.key}`}>{f.label}</Label>
                <Input id={`bill-${f.key}`} className="min-h-11" value={profile[f.key]} onChange={(e) => setProfile((p) => ({ ...p, [f.key]: e.target.value }))} />
              </div>
            ))}
          </div>
          {problems.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground" aria-label="Dati ancora da completare">
              {problems.map((x) => <li key={x}>{x}</li>)}
            </ul>
          )}
          <div className="flex min-h-11 items-start gap-3">
            <Checkbox id="bill-terms" className="mt-1" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} />
            <Label htmlFor="bill-terms" className="leading-snug">Ho letto e accetto le condizioni dell'abbonamento (testo di esempio, da far verificare).</Label>
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setPlan(null)}>Annulla</Button>
            <Button className="min-h-11" disabled={problems.length > 0 || !accepted} onClick={pay}>Vai al pagamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
