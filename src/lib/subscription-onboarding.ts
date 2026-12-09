/** Preview-only rules: no identity, billing or operational writes. */
export type ActivationFacts = {
  emailConfirmed: boolean;
  fiscalComplete: boolean;
  termsAccepted: boolean;
  signedConfirmation: boolean;
  stripeState: "pending" | "trialing" | "active";
  platformBlocked: boolean;
  trialAlreadyUsed: boolean;
};
export type ActivationResult = "incomplete" | "platform_blocked" | "trial_used" | "waiting_stripe" | "waiting_approval" | "active";

export function previewActivation(f: ActivationFacts, automatic: boolean): ActivationResult {
  if (f.platformBlocked) return "platform_blocked";
  if (!f.emailConfirmed || !f.fiscalComplete || !f.termsAccepted) return "incomplete";
  if (f.trialAlreadyUsed && f.stripeState === "trialing") return "trial_used";
  if (!f.signedConfirmation || !["trialing", "active"].includes(f.stripeState)) return "waiting_stripe";
  return automatic ? "active" : "waiting_approval";
}

export function trialAvailable(vat: string, usedVats: readonly string[]): boolean {
  const normalized = vat.trim().replace(/^IT/i, "");
  return /^\d{11}$/.test(normalized) && !usedVats.some((v) => v.trim().replace(/^IT/i, "") === normalized);
}

export type CancellationOutcome = "trial_no_charge" | "refund_eligible" | "end_of_period" | "unavailable";
export function cancellationOutcome(inTrial: boolean, lastPaidAt: string | null, refundDays: number, now: Date): CancellationOutcome {
  if (inTrial) return "trial_no_charge";
  if (!lastPaidAt) return "unavailable";
  const elapsed = now.getTime() - new Date(lastPaidAt).getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0) return "unavailable";
  return elapsed <= Math.max(0, refundDays) * 86_400_000 ? "refund_eligible" : "end_of_period";
}

/** Placeholder proposal: first payment auto-refunded; later payments await platform decision. */
export type CancellationPreviewState = CancellationOutcome | "refunded";
export function previewCancellation(outcome: CancellationOutcome, paymentNumber: number): CancellationPreviewState {
  return outcome === "refund_eligible" && paymentNumber === 1 ? "refunded" : outcome;
}