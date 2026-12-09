import { useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  SELL_ACCESS_LABELS, addDays, billingProfileText, countToInvoice, formatPlanAmount, invoiceReminderState, monthlyEquivalent, sellAccess,
  type InvoiceReminderState, type PlanPeriod, type SellAccessState, type SubscriptionRules,
} from "@/lib/subscription";
import {
  DEMO_ACTIVATIONS, DEMO_COMPANIES, DEMO_INVOICE_ITEMS, DEMO_LOG, DEMO_NOW, DEMO_ONBOARDING_RULES, DEMO_PLANS, DEMO_REFUND_REQUESTS, DEMO_RULES, DEMO_TEMPLATES,
  type DemoCompany, type DemoLogEntry, type DemoPlan, type DemoTemplate,
} from "./subscription-demo-data";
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

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold">Abbonamenti e regole</h1>
          <p className="text-sm text-muted-foreground">Anteprima con dati finti: nessuna azienda vera, nessun pagamento, nulla viene salvato.</p>
          <p className="text-sm text-muted-foreground">Le 11 domande restano aperte. Attivazione, rimborsi e visibilità mostrano proposte da confermare; la fase reale non è approvata.</p>
        </div>
        <Button
          variant={toInvoice > 0 ? "default" : "outline"} className="min-h-11 shrink-0"
          onClick={() => { setInvoiceFilter("da_fatturare"); setTab("fatture"); }}
        >
          {toInvoice} da fatturare
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="aziende">Aziende</TabsTrigger>
          <TabsTrigger value="regole">Regole</TabsTrigger>
          <TabsTrigger value="piani">Piani</TabsTrigger>
          <TabsTrigger value="offerte">Offerte e testi</TabsTrigger>
          <TabsTrigger value="fatture">Fatture da emettere ({toInvoice})</TabsTrigger>
          <TabsTrigger value="testi">Testi</TabsTrigger>
          <TabsTrigger value="storico">Storico ({log.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="aziende" className="space-y-3">
          <section className="space-y-3 border-b border-border pb-4" aria-labelledby="new-sellers-title">
            <h2 id="new-sellers-title" className="text-lg font-semibold">Nuovi venditori ({DEMO_ACTIVATIONS.length})</h2>
            <p className="text-sm text-muted-foreground">Notifica di esempio: nuovo venditore attivato. Riepilogo giornaliero: {DEMO_ACTIVATIONS.length} nuovi venditori, 1 annullamento e 1 richiesta di rimborso. Nessuna email inviata.</p>
            <ul className="divide-y divide-border">{DEMO_ACTIVATIONS.map((a) => <li key={a.name} className="space-y-1 py-3 text-sm"><p className="font-medium">{a.name}</p><p className="text-muted-foreground">Attivazione: {day(a.at)} · {planLabel(a.planId)} · conferma Stripe simulata</p><p className="text-muted-foreground">Esempio da confermare: nascosto alla ricerca finché il super amministratore non lo rende visibile.</p></li>)}</ul>
            {!onboarding.automaticActivation && <Alert><AlertTitle>Approvazione manuale</AlertTitle><AlertDescription>I nuovi percorsi terminano con una richiesta in attesa. Nessuna attivazione autonoma.</AlertDescription></Alert>}
          </section>
          <section className="space-y-3 border-b border-border pb-4" aria-labelledby="refunds-title">
            <h2 id="refunds-title" className="font-semibold">Rimborsi da gestire</h2>
            <p className="text-sm text-muted-foreground">Esempio da confermare: entro {onboarding.refundDays} giorni dall'ultimo pagamento, rimborso automatico solo al primo pagamento; dai successivi decide la piattaforma. Dopo un rimborso l'accesso a Vendo termina subito.</p>
            {DEMO_REFUND_REQUESTS.map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">{r.name} · pagamento n. {r.paymentNumber} · {day(r.paidAt)} · {planLabel(r.planId)}</p>{refunds.includes(r.id) ? <Badge variant="secondary">Rimborso simulato · accesso a Vendo terminato</Badge> : <Button variant="outline" className="min-h-11" onClick={() => { setPendingRefund(r.id); setRefundReason(""); }}>Gestisci rimborso</Button>}</div>)}
          </section>
          {!rules.enforcement && (
            <Alert>
              <AlertTitle>Interruttore generale spento</AlertTitle>
              <AlertDescription>Gli stati sono calcolati, ma nessun fornitore viene fermato finché non lo accendi in «Regole».</AlertDescription>
            </Alert>
          )}
          <ul className="space-y-3">
            {companies.map((c) => {
              const access = sellAccess(c, rules, DEMO_NOW);
              const open = openCompany === c.id;
              const actions: ManualAction[] = c.exempt
                ? ["togli_esenzione", "sospendi", "revoca"]
                : ["proroga", "esenta", c.manuallySuspended ? "riattiva" : "sospendi", "revoca"];
              return (
                <li key={c.id}>
                  <Card>
                    <CardContent className="space-y-3 p-4">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                        <div className="min-w-0">
                          <h2 className="break-words font-semibold">{c.name}</h2>
                          <p className="text-sm text-muted-foreground">{planLabel(c.planId)}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge variant={revoked.includes(c.id) ? "destructive" : badgeVariant(access.state)}>{revoked.includes(c.id) ? "Revocata" : c.manuallySuspended ? "Sospesa dalla piattaforma" : SELL_ACCESS_LABELS[access.state]}</Badge>
                          {access.blocked && <span className="text-xs text-destructive">Nuovi ordini fermati</span>}
                        </div>
                      </div>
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
                        <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpenCompany(open ? null : c.id)}>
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
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        </TabsContent>

        <TabsContent value="regole">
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
        </TabsContent>

        <TabsContent value="piani" className="space-y-3">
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
        </TabsContent>

        <TabsContent value="offerte">
          <PlatformOffersMockup generalTrialDays={rules.trialDays} />
        </TabsContent>

        <TabsContent value="testi" className="space-y-3">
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
        </TabsContent>

        <TabsContent value="fatture" className="space-y-3">
          <Alert>
            <AlertTitle>Solo un promemoria</AlertTitle>
            <AlertDescription>
              La fattura si emette in Danea: l'app non emette fatture e non assegna numeri. Questo elenco non sostituisce il commercialista.
              Quando la fattura emessa arriva da Trevi Incassi, qui compare «Fatturato» con numero e data.
            </AlertDescription>
          </Alert>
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
                      <div className="space-y-2 rounded-md border border-border p-3">
                        <p className="font-medium">Dati fiscali inseriti dal fornitore</p>
                        <p className="whitespace-pre-line break-words">{billingProfileText(i.billing)}</p>
                        <Button size="sm" variant="outline" className="min-h-11" onClick={() => copyBilling(billingProfileText(i.billing))}>Copia dati</Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="storico">
          <ul className="divide-y divide-border">
            {log.map((e, i) => (
              <li key={`${e.at}-${i}`} className="space-y-1 py-3 text-sm">
                <p className="font-medium">{e.action} · {e.company}</p>
                <p className="text-muted-foreground">{new Date(e.at).toLocaleString("it-IT", { timeZone: "Europe/Rome" })} · {e.who}</p>
                <p>Motivo: {e.reason}</p>
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>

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
