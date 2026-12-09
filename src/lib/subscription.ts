// Regole pure dell'abbonamento fornitori («Vendo»). Nessuna lettura dal database:
// la stessa logica verrà replicata dalla funzione di lettura sul server.

export type SubscriptionRules = {
  /** Giorni di prova gratuita dall'approvazione di «Vendo». */
  trialDays: number;
  /** Giorni di tolleranza dopo un pagamento fallito. */
  graceDays: number;
  /** Da quanti giorni prima della fine prova compare l'avviso in Home. */
  noticeDays: number;
  /** Interruttore generale: spento = nessuno viene mai sospeso. */
  enforcement: boolean;
};

export type SubscriptionFacts = {
  exempt: boolean;
  manuallySuspended: boolean;
  trialEndsAt: string | null;
  paidUntil: string | null;
  paymentFailedAt: string | null;
};

export type SellAccessState = "esente" | "in_prova" | "attiva" | "pagamento_fallito" | "scaduta" | "sospesa";

export type SellAccess = {
  state: SellAccessState;
  /** Vero solo quando i nuovi ordini verso il fornitore vanno fermati. */
  blocked: boolean;
  /** Giorni rimasti di prova o di tolleranza; null negli altri stati. */
  daysLeft: number | null;
};

const DAY_MS = 86_400_000;

export function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * DAY_MS).toISOString();
}

/** La prova parte dall'approvazione di «Vendo» da parte della piattaforma. */
export function trialEndFromApproval(approvedAt: string, trialDays: number): string {
  return addDays(approvedAt, Math.max(0, Math.trunc(trialDays)));
}

export function daysUntil(iso: string, now: Date): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS));
}

export function sellAccess(facts: SubscriptionFacts, rules: SubscriptionRules, now: Date): SellAccess {
  const blockedIfEnforced = rules.enforcement;
  if (facts.exempt) return { state: "esente", blocked: false, daysLeft: null };
  if (facts.manuallySuspended) return { state: "sospesa", blocked: blockedIfEnforced, daysLeft: null };
  if (facts.paymentFailedAt) {
    const graceEnd = addDays(facts.paymentFailedAt, Math.max(0, rules.graceDays));
    const inGrace = new Date(graceEnd).getTime() > now.getTime();
    return {
      state: "pagamento_fallito",
      blocked: !inGrace && blockedIfEnforced,
      daysLeft: inGrace ? daysUntil(graceEnd, now) : 0,
    };
  }
  if (facts.paidUntil && new Date(facts.paidUntil).getTime() > now.getTime()) {
    return { state: "attiva", blocked: false, daysLeft: null };
  }
  if (facts.trialEndsAt && new Date(facts.trialEndsAt).getTime() > now.getTime()) {
    return { state: "in_prova", blocked: false, daysLeft: daysUntil(facts.trialEndsAt, now) };
  }
  return { state: "scaduta", blocked: blockedIfEnforced, daysLeft: null };
}

/** Avviso discreto in Home: solo negli ultimi giorni di prova. */
export function showsTrialNotice(access: SellAccess, rules: SubscriptionRules): boolean {
  return access.state === "in_prova" && access.daysLeft !== null && access.daysLeft <= rules.noticeDays;
}

export const SELL_ACCESS_LABELS: Record<SellAccessState, string> = {
  esente: "Esente",
  in_prova: "In prova",
  attiva: "Attiva",
  pagamento_fallito: "Pagamento fallito",
  scaduta: "Scaduta",
  sospesa: "Sospesa",
};

export type PlanPeriod = "mensile" | "annuale";

/** Nessun importo nel codice: un piano senza importo si mostra come «da definire». */
export function formatPlanAmount(amount: number | null, currency: string, period: PlanPeriod): string {
  if (amount === null || !Number.isFinite(amount)) return "Importo da definire";
  const money = new Intl.NumberFormat("it-IT", { style: "currency", currency }).format(amount);
  return `${money} ${period === "mensile" ? "al mese" : "all'anno"}`;
}

/** Per un piano annuale con addebito unico: quanto costa al mese (solo informativo). */
export function monthlyEquivalent(amount: number | null, period: PlanPeriod): number | null {
  if (amount === null || !Number.isFinite(amount) || period !== "annuale") return null;
  return Math.round((amount / 12) * 100) / 100;
}

export type BillingProfile = {
  legalName: string; vatNumber: string; taxCode: string; address: string; sdiCode: string; pec: string;
};

/** Dati fiscali richiesti prima del pagamento: elenco dei problemi, vuoto se tutto è a posto. */
export function billingProfileProblems(p: BillingProfile): string[] {
  const out: string[] = [];
  const sdi = p.sdiCode.trim(); const pec = p.pec.trim();
  if (p.legalName.trim() === "") out.push("Ragione sociale mancante");
  if (!/^\d{11}$/.test(p.vatNumber.trim())) out.push("Partita IVA: servono 11 cifre");
  if (!/^(\d{11}|[A-Za-z0-9]{16})$/.test(p.taxCode.trim())) out.push("Codice fiscale: 16 caratteri oppure 11 cifre");
  if (p.address.trim() === "") out.push("Indirizzo di fatturazione mancante");
  if (sdi === "" && pec === "") out.push("Serve il codice SDI oppure la PEC");
  if (sdi !== "" && !/^[A-Za-z0-9]{7}$/.test(sdi)) out.push("Codice SDI: 7 caratteri");
  if (pec !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pec)) out.push("PEC non valida");
  return out;
}

/** Pagare e annullare: solo titolare e amministratori dell'azienda. */
export function canManageSubscription(roles: readonly string[]): boolean {
  return roles.includes("titolare") || roles.includes("amministratore");
}

/** Promemoria «Fatture da emettere»: solo i pagamenti riusciti chiedono una fattura; l'emissione resta in Danea. */
export type InvoiceReminder = { outcome: "riuscito" | "fallito"; invoice: { number: string; date: string } | null };
export type InvoiceReminderState = "da_fatturare" | "fatturato";

export function invoiceReminderState(r: InvoiceReminder): InvoiceReminderState | null {
  if (r.outcome !== "riuscito") return null;
  return r.invoice ? "fatturato" : "da_fatturare";
}

export function countToInvoice(list: readonly InvoiceReminder[]): number {
  return list.filter((r) => invoiceReminderState(r) === "da_fatturare").length;
}

/** Testo da incollare in Danea: solo i dati fiscali inseriti dal fornitore, senza numeri di fattura. */
export function billingProfileText(p: BillingProfile): string {
  return [
    p.legalName.trim(),
    `P.IVA ${p.vatNumber.trim()}`,
    `C.F. ${p.taxCode.trim()}`,
    p.address.trim(),
    p.sdiCode.trim() !== "" ? `SDI ${p.sdiCode.trim()}` : `PEC ${p.pec.trim()}`,
  ].join("\n");
}
