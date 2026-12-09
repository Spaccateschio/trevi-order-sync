// Dati FINTI per l'anteprima dell'abbonamento fornitori. Nessuna lettura dal database,
// Gli importi qui sono solo valori iniziali dell'anteprima: nell'app vera stanno nel database
// e si cambiano dalla pagina amministrativa, mai nel codice.
import type { Offer } from "@/lib/subscription-offers";
import type { BillingProfile, InvoiceReminder, PlanPeriod, SubscriptionFacts, SubscriptionRules } from "@/lib/subscription";

/** Data fissa dell'anteprima, così la pagina è identica a ogni apertura. */
export const DEMO_NOW = new Date("2026-12-07T09:00:00Z");

export const DEMO_RULES: SubscriptionRules = { trialDays: 20, graceDays: 7, noticeDays: 5, enforcement: false };

export const DEMO_ONBOARDING_RULES = { automaticActivation: true, refundDays: 2 };
export const DEMO_TERMS = { version: "bozza-2026-12-08", text: "Abbonamento con rinnovo automatico. La carta si inserisce su Stripe. Durante la prova non viene addebitato nulla. Puoi annullare dalla pagina Il mio abbonamento. Testo di esempio da verificare prima dei pagamenti reali." };
export const DEMO_SELLER_PROFILE: BillingProfile = { legalName: "Forniture Aurora Srl (esempio)", vatNumber: "12345678901", taxCode: "12345678901", address: "Via del Mercato 18, 00100 Roma RM", sdiCode: "ABC1234", pec: "" };
export const DEMO_USED_VATS = ["09876543210"];
export const DEMO_ACTIVATIONS = [
  { name: "Forniture Aurora Srl (esempio)", at: "2026-12-07T08:45:00Z", planId: "p-mensile" },
  { name: "Distribuzioni Nuova Via Srl (esempio)", at: "2026-12-07T08:10:00Z", planId: "p-annuale" },
];
export const DEMO_REFUND_REQUESTS = [
  { id: "r1", name: "Forniture Aurora Srl (esempio)", paidAt: "2026-12-06T09:00:00Z", planId: "p-mensile", paymentNumber: 2 },
];

export type DemoPlan = {
  id: string; name: string; amount: number | null; period: PlanPeriod;
  currency: string; vatRate: number | null; vatIncluded: boolean; active: boolean;
};

export const DEMO_PLANS: DemoPlan[] = [
  { id: "p-mensile", name: "Mensile", amount: 26, period: "mensile", currency: "EUR", vatRate: null, vatIncluded: true, active: true },
  { id: "p-annuale", name: "Annuale", amount: 239.88, period: "annuale", currency: "EUR", vatRate: null, vatIncluded: true, active: true },
];

export type DemoPayment = { date: string; planId: string; outcome: "riuscito" | "fallito" };
export type DemoCompany = SubscriptionFacts & {
  id: string; name: string; planId: string | null; exemptReason?: string; payments: DemoPayment[];
};

export const DEMO_COMPANIES: DemoCompany[] = [
  ...DEMO_ACTIVATIONS.map((a) => ({ id: a.name, name: a.name, planId: a.planId, exempt: false, manuallySuspended: false, trialEndsAt: "2026-12-27T09:00:00Z", paidUntil: null, paymentFailedAt: null, payments: [] })),
  { id: "c1", name: "Azienda già venditrice (esempio)", planId: null, exempt: true, exemptReason: "Vendeva già prima dell'abbonamento", manuallySuspended: false, trialEndsAt: null, paidUntil: null, paymentFailedAt: null, payments: [] },
  { id: "c2", name: "Ortofrutta Belvedere (esempio)", planId: null, exempt: false, manuallySuspended: false, trialEndsAt: "2026-12-19T09:00:00Z", paidUntil: null, paymentFailedAt: null, payments: [] },
  { id: "c3", name: "Agricola Colle Verde (esempio)", planId: null, exempt: false, manuallySuspended: false, trialEndsAt: "2026-12-10T09:00:00Z", paidUntil: null, paymentFailedAt: null, payments: [] },
  { id: "c4", name: "Latticini San Marco (esempio)", planId: "p-mensile", exempt: false, manuallySuspended: false, trialEndsAt: "2026-10-20T09:00:00Z", paidUntil: "2026-12-28T09:00:00Z", paymentFailedAt: null, payments: [
    { date: "2026-11-28T09:00:00Z", planId: "p-mensile", outcome: "riuscito" },
    { date: "2026-10-28T09:00:00Z", planId: "p-mensile", outcome: "riuscito" },
  ] },
  { id: "c5", name: "Panificio Due Torri (esempio)", planId: "p-mensile", exempt: false, manuallySuspended: false, trialEndsAt: "2026-10-01T09:00:00Z", paidUntil: "2026-12-05T09:00:00Z", paymentFailedAt: "2026-12-05T09:00:00Z", payments: [
    { date: "2026-12-05T09:00:00Z", planId: "p-mensile", outcome: "fallito" },
    { date: "2026-11-05T09:00:00Z", planId: "p-mensile", outcome: "riuscito" },
  ] },
  { id: "c6", name: "Bevande Riviera (esempio)", planId: null, exempt: false, manuallySuspended: false, trialEndsAt: "2026-12-02T09:00:00Z", paidUntil: null, paymentFailedAt: null, payments: [] },
];

export type DemoTemplate = { key: string; label: string; subject: string; body: string };
export const DEMO_TEMPLATES: DemoTemplate[] = [
  { key: "new_seller", label: "Nuovo venditore", subject: "Nuovo venditore attivato: {azienda}", body: "{azienda} ha attivato Vendo con abbonamento in prova il {data}. Puoi consultarlo e sospenderlo dall'area piattaforma." },
  { key: "daily_sellers", label: "Riepilogo giornaliero venditori", subject: "Riepilogo venditori del {data}", body: "Nuovi venditori, annullamenti, rimborsi e pagamenti falliti: riepilogo di esempio. Destinatario e orario da definire." },
  { key: "trial_ending", label: "Prova in scadenza", subject: "La prova gratuita sta per finire", body: "Ciao {azienda}, la prova gratuita finisce tra {giorni} giorni, il {data}. Attiva l'abbonamento per continuare a ricevere ordini." },
  { key: "trial_expired", label: "Prova scaduta", subject: "La prova gratuita è finita", body: "Ciao {azienda}, la prova è finita il {data}. I tuoi dati sono al sicuro: attiva l'abbonamento per ricevere di nuovo ordini." },
  { key: "payment_failed", label: "Pagamento non riuscito", subject: "Pagamento non riuscito", body: "Ciao {azienda}, non siamo riusciti a rinnovare l'abbonamento. Aggiorna la carta entro {giorni} giorni." },
  { key: "home_notice", label: "Avviso in Home", subject: "", body: "Prova gratuita: ancora {giorni} giorni." },
];

export type DemoLogEntry = { at: string; who: string; action: string; company: string; reason: string };
export const DEMO_LOG: DemoLogEntry[] = [
  { at: "2026-12-07T08:45:00Z", who: "Conferma Stripe simulata", action: "Attivazione automatica in prova", company: "Forniture Aurora Srl (esempio)", reason: "Email confermata e testi accettati; conferma firmata simulata dell'abbonamento" },
  { at: "2026-12-06T10:00:00Z", who: "Amministratore aziendale (esempio)", action: "Rinnovo annullato", company: "Distribuzioni Nuova Via Srl (esempio)", reason: "Accesso fino alla fine del periodo pagato" },
  { at: "2026-12-01T10:12:00Z", who: "Super amministratore", action: "Esentata", company: "Azienda già venditrice (esempio)", reason: "Vendeva già prima dell'abbonamento" },
];

/** Promemoria fatture (finto): un elemento per ogni pagamento riuscito. La fattura si emette in Danea, mai nell'app. */
export type DemoInvoiceItem = InvoiceReminder & {
  id: string; company: string; amount: number; currency: string;
  paidAt: string; periodFrom: string; periodTo: string; billing: BillingProfile;
};

const SAN_MARCO: BillingProfile = { legalName: "Latticini San Marco Srl (esempio)", vatNumber: "01234567890", taxCode: "01234567890", address: "Via del Caseificio 12, 00100 Roma RM", sdiCode: "ABC1234", pec: "" };
const DUE_TORRI: BillingProfile = { legalName: "Panificio Due Torri Snc (esempio)", vatNumber: "09876543210", taxCode: "09876543210", address: "Piazza Mercato 3, 40100 Bologna BO", sdiCode: "", pec: "duetorri@pec.example.it" };

export const DEMO_INVOICE_ITEMS: DemoInvoiceItem[] = [
  { id: "f1", company: "Latticini San Marco (esempio)", amount: 26, currency: "EUR", paidAt: "2026-11-28T09:00:00Z", periodFrom: "2026-11-28", periodTo: "2026-12-28", billing: SAN_MARCO, outcome: "riuscito", invoice: null },
  { id: "f2", company: "Panificio Due Torri (esempio)", amount: 26, currency: "EUR", paidAt: "2026-11-05T09:00:00Z", periodFrom: "2026-11-05", periodTo: "2026-12-05", billing: DUE_TORRI, outcome: "riuscito", invoice: null },
  { id: "f3", company: "Latticini San Marco (esempio)", amount: 26, currency: "EUR", paidAt: "2026-10-28T09:00:00Z", periodFrom: "2026-10-28", periodTo: "2026-11-28", billing: SAN_MARCO, outcome: "riuscito", invoice: { number: "1482", date: "2026-10-30" } },
];

/** Offer "containers" the platform will manage: example values, to be confirmed. */
export const DEMO_SELL_INTRO = {
  title: "Vendo: come funziona",
  subtitle: "Ricevi gli ordini dei tuoi clienti direttamente nell'app",
  text: "Con Vendo pubblichi catalogo e listini, ricevi gli ordini dei clienti collegati e segui preparazione e consegne. Provi gratis per {giorni_prova} giorni: durante la prova non paghi nulla e puoi annullare quando vuoi. Compro resta sempre gratuito.",
};
export const DEMO_OFFERS: Offer[] = [
  { id: "o-mensile", kind: "abbonamento", name: "Mensile", amount: 26, currency: "EUR", period: "mensile", trialDays: null, giftMonths: null, giftCode: null, active: true,
    text: "{giorni_prova} giorni di prova gratuita, poi {prezzo}, IVA inclusa. Addebito {periodo}, rinnovo automatico, annulli quando vuoi." },
  { id: "o-annuale", kind: "abbonamento", name: "Annuale", amount: 239.88, currency: "EUR", period: "annuale", trialDays: null, giftMonths: null, giftCode: null, active: true,
    text: "{giorni_prova} giorni di prova gratuita, poi {prezzo}, IVA inclusa: equivale a {prezzo_al_mese} al mese. Un solo addebito {periodo}." },
  { id: "o-regalo", kind: "buono_regalo", name: "Buono regalo", amount: 26, currency: "EUR", period: "mensile", trialDays: null, giftMonths: 3, giftCode: "REGALO-ESEMPIO", active: true,
    text: "Con il codice ricevuto hai {mesi_regalo} mesi gratuiti dopo la prova di {giorni_prova} giorni, poi {prezzo}." },
];
