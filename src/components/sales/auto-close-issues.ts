/** Pure presentation of orders the automatic closing could not close. Never writes. */
export type AutoCloseIssue = {
  order_id: string;
  order_number: string | null;
  danea_number: number | null;
  customer: string | null;
  delivery_date: string | null;
  reason: string;
  first_detected_at: string;
  last_checked_at: string;
};

/** «N. 37 · ORD-… · Cliente»: il numero Danea solo quando esiste, mai inventato. */
export function autoCloseIssueTitle(issue: Pick<AutoCloseIssue, "danea_number" | "order_number" | "customer">) {
  return [
    typeof issue.danea_number === "number" ? `N. ${issue.danea_number}` : null,
    issue.order_number?.trim() || null,
    issue.customer?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Il motivo arriva dal database già leggibile; se manca resta una frase neutra. */
export function autoCloseIssueReason(issue: Pick<AutoCloseIssue, "reason">) {
  const text = issue.reason.trim();
  if (!text) return "Motivo non indicato";
  return text.charAt(0).toLocaleUpperCase("it") + text.slice(1);
}
