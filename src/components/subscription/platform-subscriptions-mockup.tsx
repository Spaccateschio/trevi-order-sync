import { Building2, ChevronDown, History, Info, ReceiptText, RotateCcw, SlidersHorizontal, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  SELL_ACCESS_LABELS, addDays, billingProfileText, countToInvoice, formatPlanAmount, invoiceReminderState, monthlyEquivalent, sellAccess,
  type InvoiceReminderState, type PlanPeriod, type SellAccessState, type SubscriptionRules,
} from "@/lib/subscription";
import {
  DEMO_ACTIVATIONS, DEMO_COMPANIES, DEMO_INVOICE_ITEMS, DEMO_LOG, DEMO_NOW, DEMO_ONBOARDING_RULES, DEMO_PLANS, DEMO_REFUND_REQUESTS, DEMO_RULES, DEMO_TEMPLATES,
  type DemoCompany, type DemoLogEntry, type DemoPlan, type DemoTemplate,
} from "./subscription-demo-data";
import { cn } from "@/lib/utils";
import { PlatformOffersMockup } from "./platform-offers-mockup";

type ManualAction = "proroga" | "esenta" | "togli_esenzione" | "sospendi" | "revoca" | "riattiva";
const ACTION_LABELS: Record<ManualAction, string> = {
  proroga: "Proroga la prova", esenta: "Esenta", togli_esenzione: "Togli esenzione", sospendi: "Sospendi", revoca: "Revoca", riattiva: "Riattiva",
};
const ACTION_DONE: Record<ManualAction, string> = {
  proroga: "Prova prorogata", esenta: "Esentata", togli_esenzione: "Esenzione tolta", sospendi: "Sospesa", revoca: "Revocata", riattiva: "Riattivata",
};

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" }) : "—");
const badgeVariant = (s: SellAccessState) =>
  s === "attiva" || s === "esente" ? "secondary" : s === "in_prova" ? "outline" : "destructive";
const toNumber = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

/** Sezione visibile solo quando è quella scelta nel menu; entra con una breve animazione. */
function Panel({ when, tab, className, children }: { when: string; tab: string; className?: string; children: ReactNode }) {
  if (when !== tab) return null;
  return <section className={cn("animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none", className)}>{children}</section>;
}

/** Spiegazione nascosta: si apre solo quando serve. */
function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className={cn("group -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground", FOCUS)}>
        <Info className="h-4 w-4 shrink-0" aria-hidden />
        {label}
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
        <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3 text-sm text-muted-foreground">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function PlatformSubscriptionsMockup() {
  const [rules, setRules] = useState<SubscriptionRules>(DEMO_RULES);
  const [onboarding, setOnboarding] = useState(DEMO_ONBOARDING_RULES);
  const [revoked, setRevoked] = useState<string[]>([]);
  const [refunds, setRefunds] = useState<string[]>([]);
  const [pendingRefund, setPendingRefund] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [live, setLive] = useState(false);
  const [expiry, setExpiry] = useState("ferma_nuovi_ordini");
  const [plans, setPlans] = useState<DemoPlan[]>(DEMO_PLANS);
  const [companies, setCompanies] = useState<DemoCompany[]>(DEMO_COMPANIES);
  const [templates, setTemplates] = useState<DemoTemplate[]>(DEMO_TEMPLATES);
  const [log, setLog] = useState<DemoLogEntry[]>(DEMO_LOG);
  const [openCompany, setOpenCompany] = useState<string | null>(null);
  const [pending, setPending] = useState<{ company: DemoCompany; action: ManualAction } | null>(null);
  const [reason, setReason] = useState("");
  const [extraDays, setExtraDays] = useState("10");
  const [tab, setTab] = useState("aziende");
  const [invoiceFilter, setInvoiceFilter] = useState<"tutte" | InvoiceReminderState>("da_fatturare");
  const toInvoice = countToInvoice(DEMO_INVOICE_ITEMS);
  const invoiceItems = DEMO_INVOICE_ITEMS.filter((i) => {
    const state = invoiceReminderState(i);
    return state !== null && (invoiceFilter === "tutte" || state === invoiceFilter);
  });
  const euro = (n: number, currency: string) => new Intl.NumberFormat("it-IT", { style: "currency", currency }).format(n);
  async function copyBilling(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Dati fiscali copiati.");
    } catch {
      toast.error("Copia non riuscita: seleziona il testo a mano.");
    }
  }

  const setRule = (key: "trialDays" | "graceDays" | "noticeDays", value: string) =>
    setRules((r) => ({ ...r, [key]: Math.max(0, Math.trunc(Number(value) || 0)) }));
  const patchPlan = (id: string, patch: Partial<DemoPlan>) =>
    setPlans((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const planLabel = (id: string | null) => {
    const plan = plans.find((p) => p.id === id);
    return plan ? `${plan.name} · ${formatPlanAmount(plan.amount, plan.currency, plan.period)}` : "Nessun piano";
  };

  function confirmAction() {
    if (!pending || reason.trim() === "") return;
    const { company, action } = pending;
    const days = Math.max(1, Math.trunc(Number(extraDays) || 0));
    setCompanies((list) => list.map((c) => {
      if (c.id !== company.id) return c;
      if (action === "esenta") return { ...c, exempt: true, exemptReason: reason.trim() };
      if (action === "togli_esenzione") return { ...c, exempt: false };
      if (action === "sospendi") return { ...c, manuallySuspended: true };
      if (action === "revoca") return { ...c, manuallySuspended: true };
      if (action === "riattiva") return { ...c, manuallySuspended: false };
      const from = c.trialEndsAt && new Date(c.trialEndsAt) > DEMO_NOW ? c.trialEndsAt : DEMO_NOW.toISOString();
      return { ...c, trialEndsAt: addDays(from, days) };
    }));
    if (action === "revoca") setRevoked((list) => [...list.filter((id) => id !== company.id), company.id]);
    if (action === "riattiva") setRevoked((list) => list.filter((id) => id !== company.id));
    setLog((l) => [{
      at: DEMO_NOW.toISOString(), who: "Super amministratore", company: company.name, reason: reason.trim(),
      action: action === "proroga" ? `${ACTION_DONE[action]} di ${days} giorni` : ACTION_DONE[action],
    }, ...l]);
    toast.success(`${ACTION_DONE[action]} (anteprima: nulla è stato salvato).`);
    setPending(null); setReason("");
  }

  const pendingRefunds = DEMO_REFUND_REQUESTS.filter((r) => !refunds.includes(r.id)).length;
  const tiles = [
    { tab: "aziende", label: "Aziende", value: companies.length, icon: Building2, card: "border-stage-working/40 bg-stage-working/15", iconTone: "bg-stage-working text-background" },
    { tab: "nuovi", label: "Nuovi venditori", value: DEMO_ACTIVATIONS.length, icon: UserPlus, card: "border-stage-ready/40 bg-stage-ready/15", iconTone: "bg-stage-ready text-background" },
    { tab: "rimborsi", label: "Rimborsi da gestire", value: pendingRefunds, icon: RotateCcw, card: "border-accent/50 bg-accent/20", iconTone: "bg-accent text-accent-foreground" },
    { tab: "fatture", label: "Da fatturare", value: toInvoice, icon: ReceiptText, card: "border-primary/30 bg-primary/10", iconTone: "bg-primary text-primary-foreground" },
  ];
  const menu = [
    { key: "aziende", label: "Aziende", icon: Building2, children: [
      { tab: "aziende", label: "Stato" },
      { tab: "nuovi", label: `Nuovi venditori (${DEMO_ACTIVATIONS.length})` },
      { tab: "rimborsi", label: `Rimborsi (${pendingRefunds})` },
    ] },
    { key: "regole", label: "Regole e piani", icon: SlidersHorizontal, children: [
      { tab: "regole", label: "Regole" },
      { tab: "piani", label: "Piani" },
      { tab: "offerte", label: "Offerte" },
      { tab: "testi", label: "Testi dei messaggi" },
    ] },
    { key: "fatture", label: `Fatture (${toInvoice})`, icon: ReceiptText, children: [{ tab: "fatture", label: "Fatture da emettere" }] },
    { key: "storico", label: `Storico (${log.length})`, icon: History, children: [{ tab: "storico", label: "Storico" }] },
  ];
  const activeGroup = menu.find((g) => g.children.some((c) => c.tab === tab));
  const openTile = (target: string) => { if (target === "fatture") setInvoiceFilter("da_fatturare"); setTab(target); };
  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-xl font-semibold">Abbonamenti</h1>
          <Badge variant="outline">Anteprima · dati finti</Badge>
        </div>
        <Hint label="Cosa sto guardando">
          <p>Anteprima con dati finti: nessuna azienda vera, nessun pagamento, nulla viene salvato.</p>
          <p>Le 11 domande restano aperte. Attivazione, rimborsi e visibilità mostrano proposte da confermare; la fase reale non è approvata.</p>
        </Hint>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tiles.map((t) => (
            <li key={t.tab} className="min-w-0">
              <button
                type="button" onClick={() => openTile(t.tab)} aria-pressed={tab === t.tab}
                className={cn(
                  "grid min-h-16 w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transform-none motion-reduce:transition-none",
                  FOCUS, t.card, tab === t.tab && "ring-2 ring-primary/60",
                )}
              >
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", t.iconTone)}><t.icon className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block font-display text-2xl font-semibold leading-none tabular-nums">{t.value}</span>
                  <span className="block break-words text-xs font-medium text-muted-foreground">{t.label}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </header>

      <nav aria-label="Sezioni degli abbonamenti" className="space-y-2">
        <ul className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
          {menu.map((g) => {
            const active = g.key === activeGroup?.key;
            return (
              <li key={g.key} className="min-w-0">
                <button
                  type="button" aria-current={active ? "true" : undefined}
                  onClick={() => { const first = g.children[0]; if (first) setTab(first.tab); }}
                  className={cn(
                    "flex min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-semibold leading-tight transition-colors duration-200 motion-reduce:transition-none sm:flex-row sm:gap-2 sm:text-sm",
                    FOCUS, active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-background hover:text-foreground",
                  )}
                >
                  <g.icon className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="break-words text-center">{g.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {activeGroup && activeGroup.children.length > 1 && (
          <ul key={activeGroup.key} className="flex flex-wrap gap-2 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
            {activeGroup.children.map((c) => (
              <li key={c.tab}>
                <button
                  type="button" aria-current={tab === c.tab ? "page" : undefined} onClick={() => setTab(c.tab)}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none",
                    FOCUS, tab === c.tab ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <>
        <Panel when="nuovi" tab={tab} className="space-y-3">
          <h2 className="text-lg font-semibold">Nuovi venditori ({DEMO_ACTIVATIONS.length})</h2>
          <Hint label="Come funziona">
            <p>Notifica di esempio: nuovo venditore attivato. Riepilogo giornaliero: {DEMO_ACTIVATIONS.length} nuovi venditori, 1 annullamento e 1 richiesta di rimborso. Nessuna email inviata.</p>
            <p>Esempio da confermare: ogni nuovo venditore resta nascosto alla ricerca finché il super amministratore non lo rende visibile.</p>
          </Hint>
          <ul className="space-y-2">{DEMO_ACTIVATIONS.map((a) => <li key={a.name} className="rounded-xl border border-border bg-card p-3 text-sm"><p className="break-words font-medium">{a.name}</p><p className="text-muted-foreground">Attivazione: {day(a.at)} · {planLabel(a.planId)}</p></li>)}</ul>
          {!onboarding.automaticActivation && <Alert><AlertTitle>Approvazione manuale</AlertTitle><AlertDescription>I nuovi percorsi terminano con una richiesta in attesa. Nessuna attivazione autonoma.</AlertDescription></Alert>}
        </Panel>

        <Panel when="rimborsi" tab={tab} className="space-y-3">
          <h2 className="text-lg font-semibold">Rimborsi da gestire ({pendingRefunds})</h2>
          <Hint label="Come funziona">
            <p>Esempio da confermare: entro {onboarding.refundDays} giorni dall'ultimo pagamento, rimborso automatico solo al primo pagamento; dai successivi decide la piattaforma. Dopo un rimborso l'accesso a Vendo termina subito.</p>
          </Hint>
          <ul className="space-y-2">{DEMO_REFUND_REQUESTS.map((r) => <li key={r.id} className="grid grid-cols-1 items-center gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0 text-sm"><p className="break-words font-medium">{r.name}</p><p className="text-muted-foreground">Pagamento n. {r.paymentNumber} · {day(r.paidAt)} · {planLabel(r.planId)}</p></div>{refunds.includes(r.id) ? <Badge variant="secondary">Rimborso simulato · accesso a Vendo terminato</Badge> : <Button variant="outline" className="min-h-11" onClick={() => { setPendingRefund(r.id); setRefundReason(""); }}>Gestisci rimborso</Button>}</li>)}</ul>
        </Panel>

        <Panel when="aziende" tab={tab} className="space-y-3">
          {!rules.enforcement && (
            <Alert>
              <AlertTitle>Interruttore generale spento</AlertTitle>
              <AlertDescription>Nessun fornitore viene fermato finché non lo accendi in «Regole».</AlertDescription>
            </Alert>
          )}
          <Accordion type="single" collapsible className="space-y-2">
            {companies.map((c) => {
              const access = sellAccess(c, rules, DEMO_NOW);
              const open = openCompany === c.id;
              const actions: ManualAction[] = c.exempt
                ? ["togli_esenzione", "sospendi", "revoca"]
                : ["proroga", "esenta", c.manuallySuspended ? "riattiva" : "sospendi", "revoca"];
              return (
                <AccordionItem key={c.id} value={c.id} className="rounded-xl border border-border bg-card px-4 transition-shadow duration-200 data-[state=open]:shadow-sm">
                  <AccordionTrigger className={cn("min-h-14 gap-3 rounded-md py-3 hover:no-underline", FOCUS)}>
                    <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <span className="min-w-0">
                        <span className="block break-words text-base font-semibold">{c.name}</span>
                        <span className="block text-sm font-normal text-muted-foreground">{planLabel(c.planId)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <Badge variant={revoked.includes(c.id) ? "destructive" : badgeVariant(access.state)}>{revoked.includes(c.id) ? "Revocata" : c.manuallySuspended ? "Sospesa dalla piattaforma" : SELL_ACCESS_LABELS[access.state]}</Badge>
                        {access.blocked && <span className="text-xs font-normal text-destructive">Nuovi ordini fermati</span>}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                      <div><dt className="text-muted-foreground">Fine prova</dt><dd>{day(c.trialEndsAt)}{access.state === "in_prova" ? ` · ${access.daysLeft} giorni` : ""}</dd></div>
                      <div><dt className="text-muted-foreground">Prossimo rinnovo</dt><dd>{access.state === "attiva" ? day(c.paidUntil) : "—"}</dd></div>
                      <div><dt className="text-muted-foreground">Tolleranza</dt><dd>{access.state === "pagamento_fallito" ? `${access.daysLeft} giorni rimasti` : "—"}</dd></div>
                    </dl>
                    {c.exempt && c.exemptReason && <p className="text-sm">Motivo esenzione: {c.exemptReason}</p>}
                    <div className="flex flex-wrap gap-2">
                      {actions.map((a) => (
                        <Button key={a} size="sm" className="min-h-11" variant={a === "sospendi" || a === "revoca" ? "destructive" : "outline"} onClick={() => { setReason(""); setPending({ company: c, action: a }); }}>
                          {ACTION_LABELS[a]}
                        </Button>
                      ))}
                      <Button size="sm" variant="ghost" className="min-h-11" aria-expanded={open} onClick={() => setOpenCompany(open ? null : c.id)}>
                        {open ? "Nascondi pagamenti" : `Pagamenti (${c.payments.length})`}
                      </Button>
                    </div>
                    {open && (c.payments.length ? (
                      <ul className="divide-y divide-border text-sm">
                        {c.payments.map((p) => (
                          <li key={p.date} className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span>{day(p.date)} · {planLabel(p.planId)}</span>
                            <Badge variant={p.outcome === "riuscito" ? "secondary" : "destructive"}>{p.outcome === "riuscito" ? "Riuscito" : "Fallito"}</Badge>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="text-sm text-muted-foreground">Nessun pagamento.</p>)}
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </Panel>

        <Panel when="regole" tab={tab}>
          <Card>
            <CardContent className="grid gap-5 p-4 sm:grid-cols-2">
              <div className="flex min-h-11 items-start justify-between gap-4">
                <div className="space-y-2"><Label htmlFor="automatic-activation">Attivazione automatica di Vendo</Label><p className="text-xs text-muted-foreground">{onboarding.automaticActivation ? "Conferma firmata Stripe: Vendo si attiva senza approvazione." : "Spenta: torna la richiesta di approvazione manuale."}</p></div>
                <Switch id="automatic-activation" checked={onboarding.automaticActivation} onCheckedChange={(v) => { setOnboarding((r) => ({ ...r, automaticActivation: v })); setLog((l) => [{ at: DEMO_NOW.toISOString(), who: "Super amministratore", company: "Regole piattaforma", action: v ? "Attivazione automatica abilitata" : "Approvazione manuale ripristinata", reason: "Modifica delle regole in anteprima" }, ...l]); }} />
              </div>
              <div className="space-y-2"><Label htmlFor="refund-days">Giorni per annullare con rimborso</Label><Input id="refund-days" className="min-h-11" type="number" min={0} value={onboarding.refundDays} onChange={(e) => setOnboarding((r) => ({ ...r, refundDays: Math.max(0, Math.trunc(Number(e.target.value) || 0)) }))} /><p className="text-xs text-muted-foreground">Dall'ultimo pagamento. Oltre: niente rimborso, accesso fino a fine periodo pagato.</p></div>
              <div className="space-y-2">
                <Label htmlFor="trial-days">Giorni di prova gratuita</Label>
                <Input id="trial-days" type="number" min={0} inputMode="numeric" value={rules.trialDays} onChange={(e) => setRule("trialDays", e.target.value)} />
                <p className="text-xs text-muted-foreground">Dalla conferma firmata dell'abbonamento in prova; con attivazione automatica spenta serve prima l'approvazione. Vale per le prove nuove.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="grace-days">Giorni di tolleranza dopo un pagamento fallito</Label>
                <Input id="grace-days" type="number" min={0} inputMode="numeric" value={rules.graceDays} onChange={(e) => setRule("graceDays", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="notice-days">Avviso in Home: giorni prima della fine prova</Label>
                <Input id="notice-days" type="number" min={0} inputMode="numeric" value={rules.noticeDays} onChange={(e) => setRule("noticeDays", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expiry">Cosa succede alla scadenza</Label>
                <Select value={expiry} onValueChange={setExpiry}>
                  <SelectTrigger id="expiry"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ferma_nuovi_ordini">Ferma solo i nuovi ordini</SelectItem>
                    <SelectItem value="solo_avviso">Solo avviso, niente blocco</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">In ogni caso nessun dato viene cancellato e gli ordini già inviati si completano.</p>
              </div>
              <div className="flex items-start justify-between gap-4 rounded-md border border-border p-3">
                <div className="min-w-0">
                  <Label htmlFor="enforcement">Interruttore generale</Label>
                  <p className="text-xs text-muted-foreground">Spento: nessun fornitore viene mai fermato.</p>
                </div>
                <Switch id="enforcement" checked={rules.enforcement} onCheckedChange={(v) => setRules((r) => ({ ...r, enforcement: v }))} />
              </div>
              <div className="flex items-start justify-between gap-4 rounded-md border border-border p-3">
                <div className="min-w-0">
                  <Label htmlFor="live">Pagamenti reali</Label>
                  <p className="text-xs text-muted-foreground">{live ? "Reale: gli addebiti sono veri." : "Prova: carte finte, nessun addebito."}</p>
                </div>
                <Switch id="live" checked={live} onCheckedChange={setLive} />
              </div>
            </CardContent>
          </Card>
        </Panel>

        <Panel when="piani" tab={tab} className="space-y-3">
          {plans.map((p) => (
            <Card key={p.id}>
              <CardHeader className="p-4 pb-0">
                <CardTitle className="text-base">{p.name || "Piano senza nome"} · <span className="font-normal text-muted-foreground">{formatPlanAmount(p.amount, p.currency, p.period)}</span></CardTitle>
                <p className="text-sm text-muted-foreground">
                  {p.period === "annuale" ? "Un solo addebito all'anno" : "Un addebito al mese"}
                  {monthlyEquivalent(p.amount, p.period) !== null ? ` · pari a ${new Intl.NumberFormat("it-IT", { style: "currency", currency: p.currency }).format(monthlyEquivalent(p.amount, p.period) ?? 0)} al mese` : ""}
                  {p.vatIncluded ? " · IVA inclusa" : " · IVA esclusa"}
                </p>
              </CardHeader>
              <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
                <div className="space-y-2"><Label htmlFor={`${p.id}-name`}>Nome</Label><Input id={`${p.id}-name`} value={p.name} onChange={(e) => patchPlan(p.id, { name: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor={`${p.id}-amount`}>Importo</Label><Input id={`${p.id}-amount`} inputMode="decimal" placeholder="Da definire" value={p.amount ?? ""} onChange={(e) => { const n = toNumber(e.target.value); patchPlan(p.id, { amount: n !== null && Number.isFinite(n) ? n : null }); }} /></div>
                <div className="space-y-2">
                  <Label htmlFor={`${p.id}-period`}>Periodo</Label>
                  <Select value={p.period} onValueChange={(v) => patchPlan(p.id, { period: v as PlanPeriod })}>
                    <SelectTrigger id={`${p.id}-period`}><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="mensile">Mensile</SelectItem><SelectItem value="annuale">Annuale</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label htmlFor={`${p.id}-currency`}>Valuta</Label><Input id={`${p.id}-currency`} maxLength={3} value={p.currency} onChange={(e) => patchPlan(p.id, { currency: e.target.value.toUpperCase() })} /></div>
                <div className="space-y-2"><Label htmlFor={`${p.id}-vat`}>IVA %</Label><Input id={`${p.id}-vat`} inputMode="decimal" placeholder="Da definire" value={p.vatRate ?? ""} onChange={(e) => { const n = toNumber(e.target.value); patchPlan(p.id, { vatRate: n !== null && Number.isFinite(n) ? n : null }); }} /></div>
                <div className="flex items-center justify-between gap-3"><Label htmlFor={`${p.id}-vat-inc`}>Importo IVA inclusa</Label><Switch id={`${p.id}-vat-inc`} checked={p.vatIncluded} onCheckedChange={(v) => patchPlan(p.id, { vatIncluded: v })} /></div>
                <div className="flex items-center justify-between gap-3"><Label htmlFor={`${p.id}-active`}>Piano attivo</Label><Switch id={`${p.id}-active`} checked={p.active} onCheckedChange={(v) => patchPlan(p.id, { active: v })} /></div>
              </CardContent>
            </Card>
          ))}
          <Button variant="outline" onClick={() => setPlans((l) => [...l, { id: `p-${l.length + 1}-nuovo`, name: "", amount: null, period: "mensile", currency: "EUR", vatRate: null, vatIncluded: true, active: false }])}>Aggiungi piano</Button>
        </Panel>

        <Panel when="offerte" tab={tab}>
          <PlatformOffersMockup generalTrialDays={rules.trialDays} />
        </Panel>

        <Panel when="testi" tab={tab} className="space-y-3">
          <p className="text-sm text-muted-foreground">Segnaposto disponibili: {"{azienda}"}, {"{giorni}"}, {"{data}"}.</p>
          {templates.map((t) => (
            <Card key={t.key}>
              <CardContent className="space-y-3 p-4">
                <h2 className="font-semibold">{t.label}</h2>
                {t.key !== "home_notice" && (
                  <div className="space-y-2"><Label htmlFor={`${t.key}-subject`}>Oggetto dell'email</Label><Input id={`${t.key}-subject`} value={t.subject} onChange={(e) => setTemplates((l) => l.map((x) => (x.key === t.key ? { ...x, subject: e.target.value } : x)))} /></div>
                )}
                <div className="space-y-2"><Label htmlFor={`${t.key}-body`}>Testo</Label><Textarea id={`${t.key}-body`} rows={3} value={t.body} onChange={(e) => setTemplates((l) => l.map((x) => (x.key === t.key ? { ...x, body: e.target.value } : x)))} /></div>
              </CardContent>
            </Card>
          ))}
        </Panel>

        <Panel when="fatture" tab={tab} className="space-y-3">
          <Hint label="Solo un promemoria: come funziona">
            <p>La fattura si emette in Danea: l'app non emette fatture e non assegna numeri. Questo elenco non sostituisce il commercialista.</p>
            <p>Quando la fattura emessa arriva da Trevi Incassi, qui compare «Fatturato» con numero e data.</p>
          </Hint>
          <div className="space-y-2 sm:max-w-xs">
            <Label htmlFor="invoice-filter">Mostra</Label>
            <Select value={invoiceFilter} onValueChange={(v) => setInvoiceFilter(v as "tutte" | InvoiceReminderState)}>
              <SelectTrigger id="invoice-filter" className="min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="da_fatturare">Da fatturare</SelectItem>
                <SelectItem value="fatturato">Fatturato</SelectItem>
                <SelectItem value="tutte">Tutte</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {invoiceItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nessun pagamento in questo elenco.</p>
          ) : (
            <ul className="space-y-3">
              {invoiceItems.map((i) => (
                <li key={i.id}>
                  <Card>
                    <CardContent className="space-y-3 p-4 text-sm">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                        <div className="min-w-0">
                          <h2 className="break-words font-semibold">{i.company}</h2>
                          <p className="text-muted-foreground">{euro(i.amount, i.currency)} · pagato il {day(i.paidAt)}</p>
                          <p className="text-muted-foreground">Periodo coperto: dal {day(i.periodFrom)} al {day(i.periodTo)}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge variant={i.invoice ? "secondary" : "destructive"}>{i.invoice ? "Fatturato" : "Da fatturare"}</Badge>
                          {i.invoice && <span className="text-xs text-muted-foreground">n. {i.invoice.number} del {day(i.invoice.date)}</span>}
                        </div>
                      </div>
                      <Hint label="Dati fiscali inseriti dal fornitore">
                        <p className="whitespace-pre-line break-words text-foreground">{billingProfileText(i.billing)}</p>
                        <Button size="sm" variant="outline" className="min-h-11" onClick={() => copyBilling(billingProfileText(i.billing))}>Copia dati</Button>
                      </Hint>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel when="storico" tab={tab}>
          <ul className="divide-y divide-border">
            {log.map((e, i) => (
              <li key={`${e.at}-${i}`} className="space-y-1 py-3 text-sm">
                <p className="font-medium">{e.action} · {e.company}</p>
                <p className="text-muted-foreground">{new Date(e.at).toLocaleString("it-IT", { timeZone: "Europe/Rome" })} · {e.who}</p>
                <p>Motivo: {e.reason}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </>

      <Dialog open={pendingRefund !== null} onOpenChange={(o) => { if (!o) setPendingRefund(null); }}><DialogContent><DialogHeader><DialogTitle>Simula rimborso</DialogTitle></DialogHeader><p className="text-sm">Esempio da confermare: la piattaforma decide dal secondo pagamento. Confermando, il rimborso simulato termina subito l'accesso a Vendo. Nessun rimborso reale.</p><Label htmlFor="refund-reason">Motivo obbligatorio</Label><Textarea id="refund-reason" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} /><DialogFooter><Button variant="outline" className="min-h-11" onClick={() => setPendingRefund(null)}>Annulla</Button><Button className="min-h-11" disabled={!refundReason.trim()} onClick={() => { const r = DEMO_REFUND_REQUESTS.find((item) => item.id === pendingRefund); if (!r) return; setRefunds((l) => [...l, r.id]); setLog((l) => [{ at: DEMO_NOW.toISOString(), who: "Super amministratore", company: r.name, action: "Rimborso simulato · accesso a Vendo terminato subito", reason: refundReason.trim() }, ...l]); setPendingRefund(null); }}>Conferma rimborso simulato</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={pending !== null} onOpenChange={(o) => { if (!o) setPending(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{pending ? ACTION_LABELS[pending.action] : ""}</DialogTitle></DialogHeader>
          <p className="break-words text-sm">{pending?.company.name}</p>
          {pending?.action === "proroga" && (
            <div className="space-y-2"><Label htmlFor="extra-days">Giorni in più</Label><Input id="extra-days" type="number" min={1} inputMode="numeric" value={extraDays} onChange={(e) => setExtraDays(e.target.value)} /></div>
          )}
          <div className="space-y-2">
            <Label htmlFor="action-reason">Motivo (obbligatorio, resta nello storico)</Label>
            <Textarea id="action-reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>Annulla</Button>
            <Button disabled={reason.trim() === ""} onClick={confirmAction}>Conferma</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
