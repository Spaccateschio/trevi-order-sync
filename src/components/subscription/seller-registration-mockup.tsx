import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, CreditCard, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { addDays, billingProfileProblems, formatPlanAmount, type BillingProfile } from "@/lib/subscription";
import { previewActivation, trialAvailable, type ActivationResult } from "@/lib/subscription-onboarding";
import { DEMO_NOW, DEMO_ONBOARDING_RULES, DEMO_PLANS, DEMO_RULES, DEMO_SELLER_PROFILE, DEMO_TERMS, DEMO_USED_VATS } from "./subscription-demo-data";

const STEPS = ["Azienda", "Dati fiscali", "Condizioni", "Email", "Piano", "Stripe", "Esito"];
const FIELDS: { key: keyof BillingProfile; label: string }[] = [
  { key: "vatNumber", label: "Partita IVA (obbligatoria)" }, { key: "taxCode", label: "Codice fiscale" },
  { key: "address", label: "Indirizzo di fatturazione" }, { key: "sdiCode", label: "Codice SDI" }, { key: "pec", label: "PEC" },
];
const RESULTS: Record<ActivationResult, { title: string; text: string }> = {
  active: { title: "Vendo attivo", text: "Abbonamento in prova confermato. Nessun addebito durante la prova; poi rinnovo automatico del piano scelto." },
  incomplete: { title: "Registrazione da completare", text: "Servono dati fiscali completi, testi accettati ed email confermata." },
  platform_blocked: { title: "Attivazione sospesa dalla piattaforma", text: "Un nuovo abbonamento non rimuove la sospensione o revoca. Contatta la piattaforma." },
  trial_used: { title: "Prova già utilizzata", text: "Questa partita IVA ha già usufruito della prova. Esempio da confermare: abbonamento con pagamento immediato, senza nuova prova." },
  waiting_stripe: { title: "In attesa della conferma Stripe", text: "Il ritorno dalla pagina di pagamento non attiva Vendo. Occorre la conferma firmata di Stripe." },
  waiting_approval: { title: "In attesa di approvazione", text: "L'attivazione automatica è disattivata: la piattaforma deve approvare Vendo. L'abbonamento reale dovrà attendere l'approvazione per evitare addebiti prima dell'accesso." },
};

export function SellerRegistrationMockup() {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<BillingProfile>({ ...DEMO_SELLER_PROFILE });
  const [email, setEmail] = useState("aurora@example.com");
  const [acceptedAt, setAcceptedAt] = useState<string | null>(null);
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [planId, setPlanId] = useState(DEMO_PLANS[0]?.id ?? "");
  const [automatic, setAutomatic] = useState(DEMO_ONBOARDING_RULES.automaticActivation);
  const [scenario, setScenario] = useState("normale");
  const [signed, setSigned] = useState(false);
  const [result, setResult] = useState<ActivationResult>("waiting_stripe");
  const alreadyUsed = scenario === "iva" || scenario === "ritorno" || !trialAvailable(profile.vatNumber, DEMO_USED_VATS);
  const plan = DEMO_PLANS.find((p) => p.id === planId);
  const fiscalProblems = billingProfileProblems(profile);
  const canProceed = step === 0 ? profile.legalName.trim() !== "" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) : step === 1 ? fiscalProblems.length === 0 : step === 2 ? acceptedAt !== null : step === 4 ? !!plan : true;
  function showResult(confirmed: boolean) {
    setSigned(confirmed);
    setResult(previewActivation({ emailConfirmed: emailConfirmed && scenario !== "email", fiscalComplete: fiscalProblems.length === 0, termsAccepted: acceptedAt !== null, signedConfirmation: confirmed, stripeState: confirmed ? (alreadyUsed ? "active" : "trialing") : "pending", platformBlocked: scenario === "sospesa", trialAlreadyUsed: alreadyUsed }, automatic));
    setStep(6);
  }
  const date = (iso: string) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome" });
  return <main className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:py-10">
    <Button asChild variant="ghost" className="min-h-11"><Link to="/diventa-fornitore"><ArrowLeft aria-hidden className="size-4" />Diventa fornitore</Link></Button>
    <header className="space-y-2"><Badge variant="secondary">Anteprima · nessun dato salvato</Badge><h1 className="font-display text-2xl font-semibold">Registrazione fornitore</h1><p className="text-muted-foreground">Solo aziende con partita IVA. Nessuna registrazione o pagamento reale.</p><p className="text-sm text-muted-foreground">Le 11 domande restano aperte: le scelte mostrate sono esempi da confermare, non regole approvate per la fase reale.</p></header>
    <ol aria-label="Passaggi della registrazione" className="grid grid-cols-4 gap-2 text-xs sm:grid-cols-7">{STEPS.map((label, i) => <li key={label} aria-current={step === i ? "step" : undefined} className={step === i ? "border-b-2 border-primary py-2 font-semibold text-foreground" : "border-b border-border py-2 text-muted-foreground"}>{i + 1}. {label}</li>)}</ol>
    <section className="min-h-72 space-y-5" aria-labelledby="step-title"><h2 id="step-title" className="text-lg font-semibold">{STEPS[step]}</h2>
      {step === 0 && <div className="space-y-4"><Badge variant="outline">Azienda</Badge><div className="space-y-2"><Label htmlFor="seller-name">Ragione sociale</Label><Input id="seller-name" className="min-h-11" value={profile.legalName} onChange={(e) => setProfile({ ...profile, legalName: e.target.value })} /></div><div className="space-y-2"><Label htmlFor="seller-email">Email amministratore</Label><Input id="seller-email" type="email" className="min-h-11" value={email} onChange={(e) => setEmail(e.target.value)} /></div><p className="text-sm text-muted-foreground">La vendita non è disponibile per privati. Compro resta gratuito.</p></div>}
      {step === 1 && <><div className="grid gap-4 sm:grid-cols-2">{FIELDS.map((f) => <div key={f.key} className="space-y-2"><Label htmlFor={`seller-${f.key}`}>{f.label}</Label><Input id={`seller-${f.key}`} className="min-h-11" value={profile[f.key]} onChange={(e) => setProfile({ ...profile, [f.key]: e.target.value })} /></div>)}</div><p className="text-sm text-muted-foreground">SDI oppure PEC. La fattura resta emessa in Danea. Esempio da confermare: controllo solo formale della partita IVA (11 cifre), nessuna verifica dell'esistenza dell'azienda.</p>{fiscalProblems.length > 0 && <ul role="status" className="space-y-1 text-sm text-destructive">{fiscalProblems.map((p) => <li key={p}>{p}</li>)}</ul>}</>}
      {step === 2 && <><p className="text-sm leading-relaxed">{DEMO_TERMS.text}</p><p className="text-sm text-muted-foreground">Prova: {DEMO_RULES.trialDays} giorni. Rimborso entro {DEMO_ONBOARDING_RULES.refundDays} giorni dall'ultimo pagamento. Versione: {DEMO_TERMS.version}.</p><div className="flex min-h-11 items-start gap-3"><Checkbox id="seller-terms" checked={acceptedAt !== null} onCheckedChange={(v) => setAcceptedAt(v === true ? DEMO_NOW.toISOString() : null)} /><Label htmlFor="seller-terms">Ho letto e accetto le condizioni dell'abbonamento e il rinnovo automatico.</Label></div>{acceptedAt && <p className="text-sm">Accettazione simulata: {date(acceptedAt)} · {DEMO_TERMS.version}</p>}</>}
      {step === 3 && <><p className="break-words">Email: <strong>{email}</strong></p><p className="text-sm text-muted-foreground">Nessun messaggio viene inviato in questa anteprima.</p><Button variant={emailConfirmed ? "outline" : "default"} className="min-h-11" onClick={() => setEmailConfirmed(true)} disabled={emailConfirmed}>{emailConfirmed ? "Email confermata" : "Simula conferma email"}</Button></>}
      {step === 4 && <div className="grid gap-3 sm:grid-cols-2">{DEMO_PLANS.filter((p) => p.active).map((p) => <article key={p.id} className={planId === p.id ? "space-y-3 rounded-md border-2 border-primary bg-accent/20 p-4" : "space-y-3 rounded-md border border-border p-4"}><h3 className="font-semibold">{p.name}</h3><p>{formatPlanAmount(p.amount, p.currency, p.period)}</p><p className="text-sm text-muted-foreground">IVA inclusa · {p.period === "annuale" ? "un addebito all'anno" : "un addebito al mese"}</p><Button className="min-h-11 w-full" variant={planId === p.id ? "default" : "outline"} aria-pressed={planId === p.id} onClick={() => setPlanId(p.id)}>{planId === p.id ? "Selezionato" : "Scegli piano"}</Button></article>)}</div>}
      {step === 5 && <><div className="flex items-center gap-3"><CreditCard className="size-7 text-primary" aria-hidden /><h3 className="font-semibold">Pagina Stripe — simulazione</h3></div><p>{plan?.name} · {plan && formatPlanAmount(plan.amount, plan.currency, plan.period)}</p><p className="text-sm">La carta si inserirà esclusivamente su Stripe. Qui non sono presenti campi carta e non viene aperto Stripe.</p><p className="font-medium">{alreadyUsed ? "Esempio da confermare: pagamento immediato del piano scelto, senza nuova prova, anche per chi torna dopo mesi." : `Oggi nessun addebito. ${DEMO_RULES.trialDays} giorni di prova, poi addebito automatico.`}</p><div className="space-y-2"><Label htmlFor="seller-scenario">Situazione di esempio</Label><Select value={scenario} onValueChange={setScenario}><SelectTrigger id="seller-scenario" className="min-h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="normale">Registrazione regolare</SelectItem><SelectItem value="iva">Partita IVA: prova già usata</SelectItem><SelectItem value="ritorno">Ritorno dopo mesi, prova già usata</SelectItem><SelectItem value="email">Email non confermata</SelectItem><SelectItem value="sospesa">Sospesa o revocata dalla piattaforma</SelectItem></SelectContent></Select></div><div className="flex min-h-11 items-center justify-between gap-3"><Label htmlFor="seller-automatic">Attivazione automatica</Label><Switch id="seller-automatic" checked={automatic} onCheckedChange={setAutomatic} /></div><div className="flex flex-wrap gap-3"><Button className="min-h-11" onClick={() => showResult(true)}><ShieldCheck className="size-4" aria-hidden />{alreadyUsed ? "Simula pagamento e conferma firmata" : "Simula conferma firmata"}</Button><Button variant="outline" className="min-h-11" onClick={() => showResult(false)}>Ritorna senza conferma</Button></div></>}
      {step === 6 && <><Alert variant={result === "active" ? "default" : "destructive"}><CheckCircle2 className="size-4" /><AlertTitle>{RESULTS[result].title}</AlertTitle><AlertDescription>{result === "active" && alreadyUsed ? "Pagamento e abbonamento confermati (simulazione). Nessuna nuova prova. Rinnovo automatico del piano scelto; esempio da confermare." : RESULTS[result].text}</AlertDescription></Alert>{result === "active" && <>{!alreadyUsed && <p>Prova fino al {date(addDays(DEMO_NOW.toISOString(), DEMO_RULES.trialDays))}.</p>}<p className="text-sm">Esempio da confermare: nuovo venditore nascosto alla ricerca finché il super amministratore non lo rende visibile. Collegamenti su invito invariati.</p></>}<p className="text-sm text-muted-foreground">Conferma firmata: {signed ? "simulata" : "assente"}. Nessun dato reale modificato.</p><Button variant="outline" className="min-h-11" onClick={() => { setStep(0); setSigned(false); setEmailConfirmed(false); setAcceptedAt(null); setScenario("normale"); }}>Ricomincia</Button></>}
    </section>
    {step < 5 && <div className="flex justify-between gap-3 border-t border-border pt-4"><Button variant="outline" className="min-h-11" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Indietro</Button><Button className="min-h-11" disabled={!canProceed} onClick={() => setStep((s) => s + 1)}>Continua</Button></div>}
    {step >= 5 && <Button variant="ghost" className="min-h-11" onClick={() => setStep(4)}>Torna al piano</Button>}
  </main>;
}