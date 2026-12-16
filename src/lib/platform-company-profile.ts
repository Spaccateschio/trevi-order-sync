/** Admin company list filter: presentation only, read from the URL; never changes company data. */
export const COMPANY_PROFILE_FILTERS = ["tutte", "compro", "vendo", "compro-vendo"] as const;
export type CompanyProfileFilter = (typeof COMPANY_PROFILE_FILTERS)[number];
export const COMPANY_PROFILE_LABELS: Record<CompanyProfileFilter, string> = {
  tutte: "Tutte",
  compro: "Compro",
  vendo: "Vendo",
  "compro-vendo": "Compro e vendo",
};
export function companyProfileFilter(value: unknown): CompanyProfileFilter {
  return COMPANY_PROFILE_FILTERS.find((filter) => filter === value) ?? "tutte";
}
export function companyProfileSearch(value: unknown): { tipo?: CompanyProfileFilter } {
  const filter = companyProfileFilter(value);
  return filter === "tutte" ? {} : { tipo: filter };
}
/** A company that buys and sells belongs only to «Compro e vendo», so the three groups never overlap. */
export function companyProfileGroup(company: { canBuy: boolean; canSell: boolean }): Exclude<CompanyProfileFilter, "tutte"> {
  if (company.canSell) return company.canBuy ? "compro-vendo" : "vendo";
  return "compro";
}
export function matchesCompanyProfile(company: { canBuy: boolean; canSell: boolean }, filter: CompanyProfileFilter): boolean {
  return filter === "tutte" || companyProfileGroup(company) === filter;
}
