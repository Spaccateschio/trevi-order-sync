/** Settings tabs follow navigation and browser history; no company data is changed. */
export const COMPANY_SETTINGS_SECTIONS = ["generali", "profilo", "magazzino", "preferenze", "collaboratori", "reparti"] as const;
export type CompanySettingsSection = (typeof COMPANY_SETTINGS_SECTIONS)[number];
export function companySettingsSection(value: unknown): CompanySettingsSection {
  return COMPANY_SETTINGS_SECTIONS.find((section) => section === value) ?? "generali";
}
export function companySettingsSearch(value: unknown): { sezione?: CompanySettingsSection } {
  const section = companySettingsSection(value);
  return section === "generali" ? {} : { sezione: section };
}
