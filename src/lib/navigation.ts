import {
  ArrowLeftRight,
  History,
  Boxes,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Link2,
  Package,
  PackageCheck,
  PlugZap,
  ReceiptText,
  Settings,
  ShoppingBasket,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Truck,
  UserRound,
  UsersRound,
  Wallet,
  FileText,
  Filter,
  Scale,
  Tags,
  type LucideIcon,
} from "lucide-react";

import { companyBuys, companySells, hasRole, type AppRole, type Identity } from "@/hooks/use-identity";

export type NavGroupKey = "acquisti" | "vendite" | "b2b" | "impostazioni";
export type ModuleKey =
  | "panoramica"
  | "acquisti"
  | "acquisti.lista-spesa"
  | "acquisti.ordini"
  | "acquisti.ricezione"
  | "acquisti.inventario"
  | "acquisti.fabbisogno"
  | "acquisti.fornitori"
  | "acquisti.prodotti"
  | "acquisti.catalogo"
  | "acquisti.documenti-saldo"
  | "acquisti.documenti-fatture"
  | "vendite"
  | "vendite.ordini-clienti"
  | "vendite.clienti"
  | "vendite.documenti-saldo"
  | "vendite.prodotti"
  | "vendite.preparazione"
  | "vendite.consegne"
  | "b2b"
  | "b2b.collegamenti"
  | "impostazioni"
  | "impostazioni.azienda"
  | "impostazioni.magazzino"
  | "impostazioni.account"
  | "impostazioni.gestionale"
  | "impostazioni.tramogge"
  | "impostazioni.tare"
  | "impostazioni.bilance"
  | "impostazioni.etichette-box"
  | "impostazioni.personalizzazione";

export type NavItem = {
  key: ModuleKey;
  group?: NavGroupKey;
  to?: string;
  search?: Record<string, string>;
  label: string;
  short: string;
  description: string;
  icon: LucideIcon;
  roles?: AppRole[];
  capability?: "buys" | "sells";
  menu: boolean;
  dashboard: "main" | NavGroupKey | null;
  alwaysVisible?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { key: "panoramica", to: "/dashboard", label: "Panoramica", short: "Home", description: "Accesso rapido alle aree di lavoro.", icon: LayoutDashboard, menu: true, dashboard: null, alwaysVisible: true },
  { key: "acquisti", group: "acquisti", to: "/acquisti", label: "Acquisti", short: "Acquisti", description: "Fornitori, ordini, inventario e fabbisogno.", icon: ShoppingBasket, capability: "buys", menu: true, dashboard: "main" },
  { key: "acquisti.lista-spesa", group: "acquisti", to: "/acquisti/lista-spesa", label: "Lista della Spesa", short: "Spesa", description: "Prepara e assegna gli acquisti ai fornitori.", icon: ShoppingCart, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "acquisti.ordini", group: "acquisti", to: "/acquisti/ordini", label: "Ordini fornitore", short: "Ordini", description: "Segui ordini, consegne e ricevute.", icon: ClipboardList, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "acquisti.ricezione", group: "acquisti", to: "/acquisti/ricezione", label: "Ricezione ordini", short: "Ricezione", description: "Ordini inviati in attesa di merce.", icon: PackageCheck, capability: "buys", menu: false, dashboard: null },
  { key: "acquisti.inventario", group: "acquisti", to: "/acquisti/inventario", label: "Inventario", short: "Inventario", description: "Conta i prodotti per zona di magazzino.", icon: Boxes, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "acquisti.fabbisogno", group: "acquisti", to: "/acquisti/inventario", search: { sezione: "fabbisogno" }, label: "Fabbisogno", short: "Fabbisogno", description: "Consulta le quantità necessarie da acquistare.", icon: ReceiptText, capability: "buys", menu: false, dashboard: null },
  { key: "acquisti.fornitori", group: "acquisti", to: "/acquisti/fornitori", label: "Fornitori", short: "Fornitori", description: "Gestisci anagrafiche e rapporti di fornitura.", icon: Store, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "acquisti.prodotti", group: "acquisti", to: "/acquisti/prodotti", label: "Prodotti", short: "Prodotti", description: "Gli stessi prodotti visti dal lato approvvigionamento.", icon: Package, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "acquisti.catalogo", group: "acquisti", to: "/acquisti/catalogo", label: "Catalogo fornitori", short: "Catalogo", description: "Sfoglia i prodotti dei fornitori collegati e aggiungili ai tuoi.", icon: Store, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "vendite", group: "vendite", to: "/vendite", label: "Vendite", short: "Vendite", description: "Clienti, prodotti, preparazione e consegne.", icon: ReceiptText, capability: "sells", menu: true, dashboard: "main" },
  { key: "vendite.ordini-clienti", group: "vendite", to: "/vendite/ordini-clienti", label: "Ordini clienti", short: "Ordini", description: "Ordini ricevuti dai clienti B2B, con prodotti e consegna richiesta.", icon: ShoppingCart, capability: "sells", menu: true, dashboard: "vendite" },
  { key: "vendite.clienti", group: "vendite", to: "/vendite/clienti", label: "Clienti", short: "Clienti", description: "Gestisci clienti, destinazioni e collegamenti.", icon: UsersRound, capability: "sells", menu: true, dashboard: "vendite" },
  { key: "acquisti.documenti-saldo", group: "acquisti", to: "/acquisti/documenti-saldo", label: "Documenti e saldo", short: "Saldo", description: "I tuoi documenti e il saldo da pagare ai fornitori.", icon: Wallet, capability: "buys", menu: false, dashboard: null },
  { key: "acquisti.documenti-fatture", group: "acquisti", to: "/acquisti/documenti-fatture", label: "Documenti e fatture", short: "Fatture", description: "Documenti, fatture, pagamenti e saldo con il fornitore.", icon: FileText, capability: "buys", menu: true, dashboard: "acquisti" },
  { key: "vendite.prodotti", group: "vendite", to: "/vendite/prodotti", label: "Prodotti", short: "Prodotti", description: "Consulta catalogo, listini e unità di vendita.", icon: Package, capability: "sells", menu: true, dashboard: "vendite" },
  { key: "vendite.preparazione", group: "vendite", to: "/operativo", label: "Preparazione", short: "Preparazione", description: "Area operativa di preparazione ordini.", icon: ClipboardList, capability: "sells", roles: ["amministratore", "operatore"], menu: true, dashboard: "vendite" },
  { key: "vendite.consegne", group: "vendite", to: "/consegne", label: "Consegne", short: "Consegne", description: "Consegne assegnate e relativi stati.", icon: Truck, capability: "sells", roles: ["amministratore", "trasportatore"], menu: true, dashboard: "vendite" },
  { key: "b2b", group: "b2b", to: "/collegamenti", label: "B2B", short: "B2B", description: "Rapporti diretti con clienti e fornitori.", icon: Link2, menu: true, dashboard: "main" },
  { key: "b2b.collegamenti", group: "b2b", to: "/collegamenti", label: "Collegamenti", short: "Collegamenti", description: "Richieste, inviti e rapporti commerciali.", icon: Link2, menu: true, dashboard: "b2b" },
  { key: "impostazioni", group: "impostazioni", to: "/impostazioni", label: "Impostazioni", short: "Impostazioni", description: "Azienda, account e configurazioni tecniche.", icon: Settings, menu: true, dashboard: "main", alwaysVisible: true },
  { key: "impostazioni.azienda", group: "impostazioni", to: "/amministrazione", label: "Azienda", short: "Azienda", description: "Dati aziendali, indirizzi e profilo di utilizzo.", icon: Building2, roles: ["amministratore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.magazzino", group: "impostazioni", to: "/amministrazione", search: { sezione: "magazzino" }, label: "Magazzino / Zone", short: "Magazzino", description: "Configura le zone usate dall’inventario.", icon: Boxes, roles: ["amministratore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.account", group: "impostazioni", to: "/account", label: "Account", short: "Account", description: "Dati personali e accesso.", icon: UserRound, menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.gestionale", group: "impostazioni", to: "/danea", label: "Gestionale / Danea", short: "Danea", description: "Postazioni, archivi e collegamento al gestionale.", icon: PlugZap, capability: "sells", roles: ["amministratore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.tramogge", group: "impostazioni", to: "/tramogge", label: "Tramogge", short: "Tramogge", description: "Porta di lettura e tramogge della linea di preparazione.", icon: Filter, capability: "sells", roles: ["amministratore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.tare", group: "impostazioni", to: "/impostazioni/tare", label: "Tare", short: "Tare", description: "Cassette e contenitori da togliere dal peso in Preparazione.", icon: Package, capability: "sells", roles: ["amministratore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.bilance", group: "impostazioni", to: "/impostazioni/bilance", label: "Bilance", short: "Bilance", description: "Bilance mostrate nel popup della Preparazione.", icon: Scale, capability: "sells", roles: ["amministratore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.etichette-box", group: "impostazioni", to: "/impostazioni/etichette-box", label: "Etichette box", short: "Etichette", description: "Misura e contenuti delle etichette per i colli.", icon: Tags, capability: "sells", roles: ["amministratore", "operatore"], menu: true, dashboard: "impostazioni" },
  { key: "impostazioni.personalizzazione", group: "impostazioni", to: "/impostazioni/navigazione", label: "Personalizzazione", short: "Personalizza", description: "Scegli ordine e visibilità di menu e dashboard.", icon: SlidersHorizontal, menu: true, dashboard: "impostazioni", alwaysVisible: true },
];

export const NAV_GROUPS: { key: NavGroupKey; label: string; section: "OPERATIVITÀ" | "SISTEMA" }[] = [
  { key: "acquisti", label: "Acquisti", section: "OPERATIVITÀ" },
  { key: "vendite", label: "Vendite", section: "OPERATIVITÀ" },
  { key: "b2b", label: "B2B", section: "OPERATIVITÀ" },
  { key: "impostazioni", label: "Impostazioni", section: "SISTEMA" },
];

/**
 * Menu dell'ambito «Tutte le aziende» (amministratore di almeno due aziende). Le voci senza indirizzo non sono pronte:
 * restano visibili ma spente con «In arrivo», così nessuna porta per errore dentro una sola azienda.
 */
export type AdminScopeNavItem = { key: string; to?: "/riepilogo-aziende" | "/persone-e-ruoli"; sezione?: string; label: string; short: string; icon: LucideIcon };
export const ADMIN_SCOPE_NAV: AdminScopeNavItem[] = [
  { key: "panoramica", to: "/riepilogo-aziende", label: "Panoramica", short: "Home", icon: LayoutDashboard },
  { key: "persone", to: "/persone-e-ruoli", label: "Persone e ruoli", short: "Persone", icon: UsersRound },
  { key: "spese", to: "/riepilogo-aziende", sezione: "spese", label: "Spese e acquisti", short: "Spese", icon: Wallet },
  { key: "liste", to: "/riepilogo-aziende", sezione: "liste", label: "Liste e inventari", short: "Liste", icon: ClipboardList },
  { key: "attivita", to: "/riepilogo-aziende", sezione: "attivita", label: "Chi ha fatto cosa", short: "Attività", icon: History },
  { key: "movimenti", to: "/riepilogo-aziende", sezione: "movimenti", label: "Movimenti", short: "Movimenti", icon: ArrowLeftRight },
];

export function isAdminScopeNavActive(item: AdminScopeNavItem, pathname: string, section: string | null): boolean {
  const recognized = section && ["spese", "liste", "attivita", "movimenti"].includes(section) ? section : null;
  return pathname === item.to && (item.to !== "/riepilogo-aziende" || (item.sezione ?? null) === recognized);
}

export function canSeeModule(identity: Identity | null | undefined, item: NavItem) {
  if (item.capability === "buys" && !companyBuys(identity)) return false;
  if (item.capability === "sells" && !companySells(identity)) return false;
  if (item.roles && !item.roles.some((role) => hasRole(identity, role))) return false;
  return true;
}

export function authorizedNavItems(identity: Identity | null | undefined) {
  return NAV_ITEMS.filter((item) => canSeeModule(identity, item));
}

/** Pagine riservate per profilo aziendale (solo visibilità frontend). */
const SELL_ONLY_PREFIXES = ["/vendite", "/operativo", "/consegne", "/danea", "/tramogge", "/impostazioni/tare", "/impostazioni/bilance", "/impostazioni/etichette-box"];
const BUY_ONLY_PREFIXES = ["/acquisti"];

function matchesPrefix(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** true se il profilo (compra/vende) consente di aprire l'indirizzo. */
export function isPathAllowedForProfile(pathname: string, profile: { buys: boolean; sells: boolean }) {
  if (!profile.sells && matchesPrefix(pathname, SELL_ONLY_PREFIXES)) return false;
  if (!profile.buys && matchesPrefix(pathname, BUY_ONLY_PREFIXES)) return false;
  return true;
}