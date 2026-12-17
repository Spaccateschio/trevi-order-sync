import type { AppRole, Identity } from "@/hooks/use-identity";
import { COLLABORATOR_ROLES, type CollaboratorStatus } from "./collaborators";
import { authorizedNavItems, type ModuleKey } from "./navigation";

/**
 * «Cosa può fare»: riassunto in sola lettura di ciò che i ruoli di una persona consentono oggi.
 * Non decide nulla: descrive le regole esistenti. Le pagine si ricavano dal menu vero (navigation.ts);
 * le altre righe ricopiano la regola del database indicata in `source`. Se una di quelle regole
 * cambia, la riga va aggiornata insieme.
 */
export type CapabilityInput = {
  roles: readonly AppRole[];
  /** null = non noto a chi guarda (es. pagina Account): le righe del titolare non compaiono. */
  isOwner: boolean | null;
  status: CollaboratorStatus;
  buys: boolean;
  sells: boolean;
};

export type CapabilityRow = { key: string; label: string; allowed: boolean };

type Facts = { admin: boolean; operator: boolean; owner: boolean; sells: boolean; page: (key: ModuleKey) => boolean };
type Rule = { key: string; label: string | ((facts: Facts) => string); when: "buys" | "sells" | "any" | "owner"; allowed: (facts: Facts) => boolean; source: string };

const RULES: readonly Rule[] = [
  { key: "purchases", when: "buys", label: "Liste della Spesa, ordini ai fornitori e arrivo della merce", allowed: () => true, source: "manage_shopping_list, close_shopping_list, create_purchase_orders_from_list, receive_purchase_order: is_company_member" },
  { key: "inventoryCount", when: "buys", label: "Contare l'inventario", allowed: () => true, source: "record_inventory_count: is_company_member" },
  { key: "documents", when: "buys", label: "Vedere documenti, saldo e prezzi di listino", allowed: () => true, source: "getMyDeliveryDocuments: is_company_member; product_prices: lettura dei membri" },
  { key: "orderConfirm", when: "buys", label: "Confermare l'invio di un ordine e correggere un carico automatico", allowed: (f) => f.admin || f.operator, source: "confirm_non_b2b_order_share, correct_auto_confirmed_receipt_item: amministratore o operatore" },
  { key: "preparation", when: "sells", label: "Preparazione degli ordini", allowed: (f) => f.page("vendite.preparazione"), source: "navigation.ts; preparation_actor_allowed" },
  { key: "deliveries", when: "sells", label: "Pagina Consegne (ancora in arrivo)", allowed: (f) => f.page("vendite.consegne"), source: "navigation.ts" },
  { key: "amounts", when: "sells", label: "Vedere gli importi nella Home", allowed: (f) => f.admin || f.operator, source: "can_see_amounts" },
  { key: "inventoryManage", when: "buys", label: "Avviare e chiudere l'inventario, rettificare le giacenze", allowed: (f) => f.admin, source: "manage_inventory_session, record_inventory_adjustment: is_company_admin" },
  { key: "costs", when: "buys", label: "Vedere i costi d'acquisto", allowed: (f) => f.admin, source: "product_supplier_costs: lettura solo amministratore" },
  { key: "records", when: "any", label: "Fornitori, clienti, collegamenti, preferiti e unità di misura", allowed: (f) => f.admin, source: "supplier_records/customer_records: scrittura amministratore; manage_company_product_favorite, set_product_stock_unit: is_company_admin" },
  { key: "settings", when: "any", label: (f) => (f.sells ? "Impostazioni dell'azienda, zone, Danea e Tramogge" : "Impostazioni dell'azienda e zone di magazzino"), allowed: (f) => f.page("impostazioni.azienda"), source: "navigation.ts; manage_inventory_location: is_company_admin" },
  { key: "people", when: "any", label: "Vedere i collaboratori, cambiare ruoli e disattivare accessi", allowed: (f) => f.admin, source: "get_company_collaborators, manage_company_collaborator: is_company_admin" },
  { key: "ownerOnly", when: "owner", label: "Invitare collaboratori e gestire gli amministratori", allowed: (f) => f.owner, source: "create_collaborator_invitation, manage_company_collaborator: is_company_owner" },
];

export const SUSPENDED_ROW: CapabilityRow = { key: "suspended", label: "Accesso sospeso: non vede e non può fare nulla", allowed: false };

function navIdentity(roles: readonly AppRole[], buys: boolean, sells: boolean): Identity {
  return { userId: "", email: null, profile: null, relations: [], memberships: [{ memberId: "", companyId: "", companyName: "", capabilities: { buys, sells }, roles: [...roles] }] };
}

/** Righe «può / non può»: prima ciò che può fare. Ogni regola del database chiede lo stato «attivo». */
export function roleCapabilities(input: CapabilityInput): CapabilityRow[] {
  if (input.status !== "attivo") return [SUSPENDED_ROW];
  const pages = new Set(authorizedNavItems(navIdentity(input.roles, input.buys, input.sells)).map((item) => item.key));
  const admin = input.roles.includes("amministratore");
  const facts: Facts = { admin, operator: input.roles.includes("operatore"), owner: input.isOwner === true && admin, sells: input.sells, page: (key) => pages.has(key) };
  const rows = RULES.filter((rule) => rule.when === "any" || (rule.when === "buys" && input.buys) || (rule.when === "sells" && input.sells) || (rule.when === "owner" && input.isOwner !== null))
    .map((rule) => ({ key: rule.key, label: typeof rule.label === "string" ? rule.label : rule.label(facts), allowed: rule.allowed(facts) }));
  return [...rows.filter((row) => row.allowed), ...rows.filter((row) => !row.allowed)];
}

/** «Trasportatore» si propone solo dove l'azienda vende; chi lo ha già lo vede comunque, per poterlo togliere. */
export function selectableRoles(sells: boolean, current: readonly AppRole[]): AppRole[] {
  return COLLABORATOR_ROLES.filter((role) => role !== "trasportatore" || sells || current.includes(role));
}
