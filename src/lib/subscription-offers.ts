/** Preview-only rules for platform-defined offer "containers": no billing or operational writes. */
import { formatPlanAmount, monthlyEquivalent, type PlanPeriod } from "./subscription";

export type OfferKind = "abbonamento" | "buono_regalo";
export type Offer = {
  id: string;
  kind: OfferKind;
  name: string;
  amount: number | null;
  currency: string;
  period: PlanPeriod;
  /** null = use the platform's general trial days. */
  trialDays: number | null;
  /** Gift vouchers only: free months and the code that unlocks them. */
  giftMonths: number | null;
  giftCode: string | null;
  /** Text written by the platform, with {placeholders} filled from the values above. */
  text: string;
  active: boolean;
};

export const OFFER_PLACEHOLDERS = ["prezzo", "prezzo_al_mese", "periodo", "giorni_prova", "mesi_regalo"] as const;

function money(amount: number, currency: string): string {
  return new Intl.NumberFormat("it-IT", { style: "currency", currency }).format(amount);
}

/** Values an offer text can use; a value that is not set stays out, so the text shows it as missing. */
export function offerValues(offer: Offer, generalTrialDays: number): Record<string, string> {
  const values: Record<string, string> = {
    periodo: offer.period === "mensile" ? "ogni mese" : "una volta all'anno",
    giorni_prova: String(offer.trialDays ?? generalTrialDays),
  };
  if (offer.amount !== null && Number.isFinite(offer.amount)) {
    values["prezzo"] = formatPlanAmount(offer.amount, offer.currency, offer.period);
    const perMonth = offer.period === "mensile" ? offer.amount : monthlyEquivalent(offer.amount, offer.period);
    if (perMonth !== null) values["prezzo_al_mese"] = money(perMonth, offer.currency);
  }
  if (offer.giftMonths !== null) values["mesi_regalo"] = String(offer.giftMonths);
  return values;
}

/** Fills {placeholders}; unknown or empty ones stay visible and are reported, never silently dropped. */
export function fillOfferText(template: string, values: Record<string, string>): { text: string; missing: string[] } {
  const missing: string[] = [];
  const text = template.replace(/\{([a-z_]+)\}/g, (whole, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      if (!missing.includes(key)) missing.push(key);
      return whole;
    }
    return value;
  });
  return { text, missing };
}

/** A gift voucher is usable only with its exact code (spaces and case ignored). */
export function giftCodeMatches(offer: Offer, typed: string): boolean {
  if (offer.kind !== "buono_regalo" || !offer.giftCode) return false;
  return typed.trim().toUpperCase() === offer.giftCode.toUpperCase();
}

export function selectableOffers(offers: readonly Offer[]): Offer[] {
  return offers.filter((o) => o.active);
}
