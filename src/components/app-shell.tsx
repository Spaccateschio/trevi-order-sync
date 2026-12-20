// ============= Full file contents =============

import { NotificationBell } from "@/components/notification-bell";
import { HeaderCart } from "@/components/navigation/header-cart";
import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Info, ChevronDown, LifeBuoy, Settings, PanelLeftClose, PanelLeftOpen, Building2, LayoutGrid, MapPin } from "lucide-react";
import { createContext, Fragment, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DestinationSelect } from "@/components/locations/destination-select";
import { useDestinationScope } from "@/components/locations/use-destination-scope";
import { activeCompany, companyBuys, hasCompany, selectActiveCompany, useIdentity, type Membership } from "@/hooks/use-identity";
import { orderedKeys, useNavigationPreferences } from "@/hooks/use-navigation-preferences";
import { companyInitials, loadSidebarCollapsed, saveSidebarCollapsed, sidebarMainClass, sidebarRailClass, sidebarToggleLabel } from "@/lib/sidebar-collapse";
import { ADMIN_SCOPE_NAV, isAdminScopeNavActive, authorizedNavItems, isPathAllowedForProfile, NAV_GROUPS, type NavGroupKey, type NavItem } from "@/lib/navigation";
import { ALL_SCOPE, adminScopeCompanies, scopeCompanyColor, selectedAdminScopeCompany, sortScopeCompanies, canUseAllScope, isAllScope, markCompanyChosen, markOpenedFromAll, openedFromAll, rememberScope } from "@/lib/company-scope";
import { cn } from "@/lib/utils";
import { parseSummarySearch, type SummarySearch } from "@/lib/admin-companies-summary";
import { GuideButton } from "@/components/guide/guide-button";
import { SupportRequestDialogMockup } from "@/components/support-request-mockup";
import { useMobileKeyboardFlag } from "@/hooks/use-visual-viewport-bottom";
import type { GuideKey } from "@/lib/guides/definitions";
import { listenFirebasePush } from "@/lib/firebase-push";

/** Apre l'app vera di un'azienda con il comando di cambio esistente; disponibile alle pagine dentro AppShell. */
const OpenCompanyContext = createContext<((companyId: string) => void) | null>(null);
export function useOpenCompany() {
  return useContext(OpenCompanyContext);
}

/** La scelta riusa il cambio azienda esistente, senza modificare appartenenze o dati. */
export function DashboardCompanyMenu({ companyName, companyColor }: { companyName?: string | undefined; companyColor?: string | undefined } = {}) {
  const { data: identity } = useIdentity();
  const openCompany = useOpenCompany();
  const destinations = useDestinationScope();
  const activeId = activeCompany(identity)?.companyId ?? null;
  if (!identity || !openCompany || identity.memberships.length < 2 || !identity.memberships.some((membership) => membership.roles.includes("amministratore"))) return null;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button size="sm" variant="outline" className="h-8 max-w-full gap-1.5 text-xs">{companyName && companyColor ? <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: companyColor }} aria-hidden="true" /> : <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}<span className="min-w-0 truncate" title={companyName}>{companyName ?? "Dashboard amministratore"}</span><ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw_-_2rem)] border-2 border-primary/35 p-2 text-popover-foreground shadow-lg">
      <DropdownMenuLabel className="mb-1 rounded-md bg-secondary px-3 py-2 text-sm font-bold text-secondary-foreground">Dove vuoi andare?</DropdownMenuLabel>
      <DropdownMenuItem asChild className="rounded-md px-3 py-3 font-semibold text-popover-foreground [&_svg]:text-primary"><Link to="/riepilogo-aziende" search={{ ambito: "tutte" }} onClick={() => { rememberScope(identity.userId, true); markOpenedFromAll(identity.userId, false); }}><LayoutGrid aria-hidden="true" /><span>Tutte le aziende<span className="block text-xs text-muted-foreground">Riepilogo di sola lettura</span></span></Link></DropdownMenuItem>
      <DropdownMenuSeparator className="mx-0 my-2 h-0.5 bg-primary/50" />
      {sortScopeCompanies(identity.memberships, (membership) => membership.companyName).map((membership) => <Fragment key={membership.companyId}>
        <DropdownMenuItem onSelect={() => openCompany(membership.companyId)} className="items-start rounded-md px-3 py-3 font-semibold text-popover-foreground [&_svg]:text-primary"><Building2 className="mt-0.5" aria-hidden="true" /><span className="min-w-0 whitespace-normal break-words">{membership.companyName}</span></DropdownMenuItem>
        {/* Secondo livello: destinazioni dell'azienda attiva. Solo scelta di vista per Lista e Inventario. */}
        {membership.companyId === activeId && destinations.available ? [{ id: null as string | null, name: "Tutte le destinazioni" }, ...destinations.options].map((option) => {
          const current = (destinations.selected?.id ?? null) === option.id;
          return <DropdownMenuItem key={option.id ?? "tutte"} onSelect={() => destinations.select(option.id)} aria-current={current ? "true" : undefined} className={cn("ml-6 rounded-md px-3 py-2 text-sm text-popover-foreground [&_svg]:text-primary", current && "bg-secondary font-semibold")}><MapPin aria-hidden="true" /><span className="min-w-0 whitespace-normal break-words">{option.name}</span></DropdownMenuItem>;
        }) : null}
      </Fragment>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}

function NavLink({ item, pathname, nested = false, collapsed = false }: { item: NavItem; pathname: string; nested?: boolean; collapsed?: boolean }) {
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  if (!item.to) return null;
  // Le sotto-viste usano il parametro "sezione": la voce senza parametro resta attiva solo sulla vista base.
  const params = new URLSearchParams(searchStr.startsWith("?") ? searchStr.slice(1) : searchStr);
  const active = pathname === item.to && (item.search
    ? Object.entries(item.search).every(([key, value]) => params.get(key) === value)
    : !params.get("sezione"));
  const className = cn("flex items-center gap-2.5 rounded-md text-sm font-medium transition-colors", collapsed ? "justify-center" : "px-3 py-2", collapsed ? (nested ? "h-8 w-8" : "h-10 w-10") : null, nested && !collapsed && "ml-4 py-1.5 text-xs", active ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground");
  const content = <><item.icon className={cn("navigation-icon-motion shrink-0", nested ? "h-3.5 w-3.5" : "h-4 w-4")} aria-hidden="true" />{collapsed ? null : <span className="truncate">{item.label}</span>}</>;
  const link = item.search
    ? <Link to={item.to} search={item.search} className={className} aria-label={collapsed ? item.label : undefined}>{content}</Link>
    : <Link to={item.to} className={className} aria-label={collapsed ? item.label : undefined}>{content}</Link>;
  if (!collapsed) return link;
  // Con la barra compressa il nome compare al passaggio del mouse o con la tastiera.
  return <Tooltip><TooltipTrigger asChild>{link}</TooltipTrigger><TooltipContent side="right" sideOffset={8}>{item.label}</TooltipContent></Tooltip>;
}

export function AppShell({ title, description, actions, compact = false, wide = false, guide, fixedContent = false, descriptionInInfo = false, children }: { title: string; description?: string; actions?: ReactNode; compact?: boolean; wide?: boolean; guide?: GuideKey; fixedContent?: boolean; descriptionInInfo?: boolean; children: ReactNode }) {
  const { data: identity, isSuccess } = useIdentity();
  useMobileKeyboardFlag();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isHome = pathname === "/dashboard" || pathname === "/";
  const summarySearchString = useRouterState({ select: (state) => state.location.searchStr });
  const { cursore: _cursor, sezione: scopeSection, ...scopeFilters } = parseSummarySearch(Object.fromEntries(new URLSearchParams(summarySearchString)));
  const scopeParam = useRouterState({ select: (state) => new URLSearchParams(state.location.searchStr).get("ambito") });
  // Ambito «Tutte le aziende»: solo presentazione. L'azienda attiva resta quella di sempre.
  const allScope = isAllScope(scopeParam, identity?.memberships);
  const canAll = canUseAllScope(identity?.memberships);
  const selectedScope = allScope ? selectedAdminScopeCompany(identity?.memberships ?? [], scopeFilters.azienda) : null;
  const [cameFromAll, setCameFromAll] = useState(false);

  useEffect(() => {
    if (!identity?.userId) return;
    let generation = 0;
    let stop = () => {};
    const start = () => {
      const current = ++generation;
      stop();
      void listenFirebasePush().then((unsubscribe) => {
        if (current !== generation) unsubscribe();
        else stop = unsubscribe;
      }).catch(() => {});
    };
    start();
    window.addEventListener("suitefficio-push-connected", start);
    return () => { generation++; stop(); window.removeEventListener("suitefficio-push-connected", start); };
  }, [identity?.userId]);

  useEffect(() => {
    if (!identity) return;
    if (allScope) { rememberScope(identity.userId, true); markCompanyChosen(identity.userId, false); }
    setCameFromAll(!allScope && openedFromAll(identity.userId, identity.memberships));
  }, [identity, allScope, pathname]);

  function openAllScope() {
    if (!identity) return;
    rememberScope(identity.userId, true);
    markOpenedFromAll(identity.userId, false);
    void navigate({ to: "/riepilogo-aziende", search: { ambito: "tutte" } });
  }

  function handleBack() {
    if (allScope) { openAllScope(); return; }
    if (router.history.canGoBack()) router.history.back();
    else navigate({ to: "/dashboard" });
  }
  const company = activeCompany(identity);
  const { preferences } = useNavigationPreferences(identity?.userId, company?.companyId);
  const [openGroups, setOpenGroups] = useState<NavGroupKey[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  // Aziende vere dell'utente sotto «Panoramica»: compaiono solo con più appartenenze. Il clic usa lo stesso cambio azienda del selettore «Azienda attiva».
  const companyNav = identity && identity.memberships.length > 1 ? identity.memberships : null;
  const showSummaryLink = Boolean(companyNav && identity?.memberships.some((membership) => membership.roles.includes("amministratore")));
  const [overviewOpen, setOverviewOpen] = useState(true);

  // La preferenza è locale al dispositivo: letta dopo l'apertura della pagina, così il rendering iniziale resta identico.
  useEffect(() => {
    setCollapsed(loadSidebarCollapsed());
  }, []);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    saveSidebarCollapsed(next);
  }

  useEffect(() => {
    if (isSuccess && identity && !hasCompany(identity) && !isHome) navigate({ to: "/onboarding", replace: true });
  }, [identity, isSuccess, navigate, isHome]);

  // Pagine non pertinenti al profilo aziendale: anche aperte dall'indirizzo si torna alla Panoramica.
  const blocked = Boolean(isSuccess && company && !isPathAllowedForProfile(pathname, company.capabilities));
  useEffect(() => {
    if (blocked) navigate({ to: "/dashboard", replace: true });
  }, [blocked, navigate]);

  const authorized = authorizedNavItems(identity);
  // Carrello in alto solo a chi può aprire la Lista della Spesa.
  const showCart = !allScope && companyBuys(identity) && authorized.some((item) => item.key === "acquisti.lista-spesa");
  const byKey = new Map(authorized.map((item) => [item.key, item]));
  const ordered = orderedKeys(authorized.map((item) => item.key), preferences.sidebar).flatMap((key) => byKey.get(key) ?? []);
  const menuItems = ordered.filter((item) => item.menu && (!preferences.sidebar.hidden.includes(item.key) || item.alwaysVisible));
  const home = menuItems.find((item) => item.key === "panoramica");
  const groups = NAV_GROUPS.map((group) => ({ ...group, parent: menuItems.find((item) => item.key === group.key), children: menuItems.filter((item) => item.group === group.key && item.key !== group.key) })).filter((group) => group.parent);
  const mobileItems = [home, ...groups.map((group) => group.parent)].filter((item): item is NavItem => Boolean(item)).slice(0, 5);

  useEffect(() => {
    const current = groups.find((group) => group.parent?.to && (pathname === group.parent.to || group.children.some((item) => item.to && pathname.startsWith(item.to))));
    if (current && !openGroups.includes(current.key)) setOpenGroups((value) => [...value, current.key]);
  }, [pathname, groups.length]);

  async function handleCompanyChange(companyId: string) {
    if (!identity) return;
    await queryClient.cancelQueries();
    selectActiveCompany(identity.userId, companyId, queryClient);
    // Non rimuovere l'identità osservata: aggiorna i dati aziendali con le loro chiavi.
    await Promise.all([
      queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "identity" }),
      navigate({ to: "/dashboard" }),
    ]);
  }

  // Elenco e selettore condividono l'aggiornamento immediato.
  function openCompany(companyId: string) {
    if (identity) {
      rememberScope(identity.userId, false);
      markCompanyChosen(identity.userId, true);
      // Il ritorno a «Tutte le aziende» resta visibile a chi è partito da lì.
      markOpenedFromAll(identity.userId, allScope || cameFromAll);
    }
    return handleCompanyChange(companyId);
  }

  // Selettore unico di ambito: «Tutte le aziende» oppure una singola azienda.
  function chooseScope(value: string) {
    if (value === ALL_SCOPE) openAllScope();
    else void openCompany(value);
  }
  const scopeValue = allScope ? ALL_SCOPE : company?.companyId ?? "";
  const scopeItems = <>{canAll ? <SelectItem value={ALL_SCOPE}>Tutte le aziende</SelectItem> : null}{identity?.memberships.map((membership) => <SelectItem key={membership.companyId} value={membership.companyId}>{membership.companyName}</SelectItem>)}</>;

  return <div className="min-h-screen bg-background">
    <aside className={sidebarRailClass(collapsed)}>
      <TooltipProvider delayDuration={150}>
      <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "justify-between px-2")}>
        <BrandMark tone="dark" showName={!collapsed} />
        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          {showCart ? <HeaderCart companyId={company?.companyId} userId={identity?.userId} className="text-sidebar-foreground hover:bg-sidebar-accent" /> : null}
          <NotificationBell companyId={company?.companyId} className="text-sidebar-foreground hover:bg-sidebar-accent" />
          <Button variant="ghost" size="icon" onClick={toggleSidebar} aria-label={sidebarToggleLabel(collapsed)} aria-pressed={collapsed} className="text-sidebar-foreground hover:bg-sidebar-accent">
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>
        </div>
      </div>
      {collapsed
        ? allScope ? <Tooltip><TooltipTrigger asChild><Button type="button" variant="ghost" onClick={toggleSidebar} aria-label="Tutte le aziende — tocca per ingrandire la barra" className="mt-4 h-10 w-10 shrink-0 border border-sidebar-border bg-sidebar-accent p-0 text-sidebar-accent-foreground hover:bg-sidebar-accent"><LayoutGrid className="h-4 w-4" aria-hidden="true" /></Button></TooltipTrigger><TooltipContent side="right" sideOffset={8}>Tutte le aziende — tocca per ingrandire la barra</TooltipContent></Tooltip> : company ? <Tooltip><TooltipTrigger asChild><Button type="button" variant="ghost" onClick={toggleSidebar} className="mt-4 h-10 w-10 shrink-0 border border-sidebar-border bg-sidebar-accent p-0 text-xs font-semibold text-sidebar-accent-foreground hover:bg-sidebar-accent">{companyInitials(company.companyName)}</Button></TooltipTrigger><TooltipContent side="right" sideOffset={8}>{company.companyName} — tocca per ingrandire la barra</TooltipContent></Tooltip> : null
        : identity && identity.memberships.length > 1 ? <div className="mt-5 px-2">{canAll ? <p className="px-1 pb-1 text-[11px] font-semibold uppercase text-sidebar-foreground/50">Ambito</p> : null}<Select value={scopeValue} onValueChange={chooseScope}><SelectTrigger className="border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground" aria-label="Ambito di lavoro"><SelectValue /></SelectTrigger><SelectContent>{scopeItems}</SelectContent></Select></div> : company ? <p className="mt-5 truncate px-3 text-xs font-medium text-sidebar-foreground/60">{company.companyName}</p> : null}
        {!collapsed && !allScope ? <div className="mt-2 px-2"><DestinationSelect tone="sidebar" /></div> : null}
        {allScope ? <AdminScopeNav collapsed={collapsed} pathname={pathname} search={{ ...scopeFilters, ...(scopeSection ? { sezione: scopeSection } : {}) }} memberships={identity?.memberships ?? []} onOpen={(companyId) => void openCompany(companyId)} /> : <nav className={cn("mt-4 flex flex-1 flex-col", collapsed ? "items-center gap-2" : "gap-4")}>
          <div className={cn(collapsed ? "flex flex-col items-center gap-1" : "space-y-1")}>
            {/* Sottomenu della Panoramica: aziende vere dell'utente (company_members). Nessuna regola nuova: handleCompanyChange. */}
            {home && companyNav && !collapsed
              ? <><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center"><NavLink item={home} pathname={pathname} /><button type="button" onClick={() => setOverviewOpen((value) => !value)} aria-expanded={overviewOpen} aria-label={`${overviewOpen ? "Chiudi" : "Apri"} le aziende`} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary"><ChevronDown className={cn("h-4 w-4 transition-transform", overviewOpen && "rotate-180")} aria-hidden="true" /></button></div>{overviewOpen ? <CompanyNavList memberships={companyNav} activeId={company?.companyId ?? null} showSummary={showSummaryLink} summaryActive={pathname === "/riepilogo-aziende"} onSelect={(companyId) => void openCompany(companyId)} /> : null}</>
              : home ? <NavLink item={home} pathname={pathname} collapsed={collapsed} /> : null}
            {collapsed && showSummaryLink ? <Tooltip><TooltipTrigger asChild><Link to="/riepilogo-aziende" search={{ ambito: "tutte" }} aria-label="Tutte le aziende" className={cn("flex h-8 w-8 items-center justify-center rounded-md transition-colors", pathname === "/riepilogo-aziende" ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground")}><LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" /></Link></TooltipTrigger><TooltipContent side="right" sideOffset={8}>Tutte le aziende</TooltipContent></Tooltip> : null}
          </div>
          {(["OPERATIVITÀ", "SISTEMA"] as const).map((section) => {
            const sectionGroups = groups.filter((group) => group.section === section);
            if (!sectionGroups.length) return null;
            return <div key={section}>{collapsed ? <div className="mb-1 h-px w-6 bg-sidebar-border" aria-hidden="true" /> : <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase text-sidebar-foreground/50">{section}</p>}<div className={cn(collapsed ? "flex flex-col items-center gap-1" : "space-y-1")}>{sectionGroups.map((group) => {
              if (collapsed) {
                // Con la barra compressa si vedono i gruppi; le sotto-voci compaiono per il gruppo in corso, come nella barra larga.
                return <div key={group.key} className="flex flex-col items-center gap-0.5"><NavLink item={group.parent as NavItem} pathname={pathname} collapsed />{openGroups.includes(group.key) ? <div className="flex flex-col items-center gap-0.5">{group.children.map((item) => <NavLink key={item.key} item={item} pathname={pathname} nested collapsed />)}</div> : null}</div>;
              }
              const isOpen = openGroups.includes(group.key);
              return <Collapsible key={group.key} open={isOpen} onOpenChange={(open) => setOpenGroups((value) => open ? [...new Set([...value, group.key])] : value.filter((key) => key !== group.key))}><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center"><NavLink item={group.parent as NavItem} pathname={pathname} /><CollapsibleTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 text-sidebar-foreground" aria-label={`${isOpen ? "Chiudi" : "Apri"} ${group.label}`}><ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} /></Button></CollapsibleTrigger></div><CollapsibleContent className="mt-1 space-y-0.5">{group.children.map((item) => <NavLink key={item.key} item={item} pathname={pathname} nested />)}</CollapsibleContent></Collapsible>;
            })}</div></div>;
          })}
        </nav>}
      <div className={cn("border-t border-sidebar-border pt-3", collapsed && "flex flex-col items-center")}>
        {collapsed ? null : <p className="truncate px-3 pb-2 text-xs text-sidebar-foreground/60">{identity?.email}</p>}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" onClick={() => setSupportOpen(true)} aria-label={collapsed ? "Assistenza e idee" : undefined} className={cn("text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground", collapsed ? "h-10 w-10 p-0" : "w-full justify-start")}>
              <LifeBuoy className="h-4 w-4" />{collapsed ? null : "Assistenza e idee"}
            </Button>
          </TooltipTrigger>
          {collapsed ? <TooltipContent side="right" sideOffset={8}>Assistenza e idee</TooltipContent> : null}
        </Tooltip>
        {/* Nell'ambito «Tutte le aziende» il menu non ha Impostazioni: da qui si raggiunge anche «Esci». */}
        {allScope ? <Button asChild variant="ghost" className={cn("text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground", collapsed ? "h-10 w-10 p-0" : "w-full justify-start")}><Link to="/impostazioni" aria-label="Impostazioni e uscita"><Settings className="h-4 w-4" />{collapsed ? null : "Impostazioni e uscita"}</Link></Button> : null}
      </div>
      </TooltipProvider>
    </aside>
    <div className={cn(sidebarMainClass(collapsed), fixedContent && "flex h-dvh min-h-0 flex-col overflow-hidden pb-[calc(3rem_+_env(safe-area-inset-bottom))] lg:pb-0")}>
      <header className="sticky top-0 z-20 flex min-w-0 items-center justify-between gap-2 bg-sidebar px-4 pb-3 pt-[calc(env(safe-area-inset-top)_+_0.75rem)] lg:hidden"><div className="min-w-0"><BrandMark tone="dark" /></div><div className="flex shrink-0 items-center gap-1">{!showSummaryLink && identity && identity.memberships.length > 1 ? <Select value={scopeValue} onValueChange={chooseScope}><SelectTrigger className="h-8 max-w-40 border-sidebar-border bg-sidebar-accent text-xs text-sidebar-accent-foreground" aria-label="Ambito di lavoro"><SelectValue /></SelectTrigger><SelectContent>{scopeItems}</SelectContent></Select> : null}<Button variant="ghost" size="icon" onClick={() => setSupportOpen(true)} aria-label="Assistenza e idee" className="text-sidebar-foreground hover:bg-sidebar-accent"><LifeBuoy className="h-5 w-5" /></Button>{allScope ? <Button asChild variant="ghost" size="icon" className="text-sidebar-foreground hover:bg-sidebar-accent"><Link to="/impostazioni" aria-label="Impostazioni e uscita"><Settings className="h-5 w-5" /></Link></Button> : null}{showCart ? <HeaderCart companyId={company?.companyId} userId={identity?.userId} className="text-sidebar-foreground hover:bg-sidebar-accent" /> : null}<NotificationBell companyId={company?.companyId} className="text-sidebar-foreground hover:bg-sidebar-accent" /></div></header>
      <main className={cn("mx-auto w-full px-3 sm:px-5 lg:pb-10", isHome ? "pb-20 pt-3" : "pb-28 pt-4", wide ? "max-w-none lg:px-4" : "max-w-6xl", compact ? "lg:pt-3" : "lg:pt-7", fixedContent && "flex min-h-0 flex-1 flex-col !pb-3")}>{!isHome ? <div className={cn("min-w-0 shrink-0", compact ? "mb-2" : "mb-4 lg:mb-6")}><div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 items-start gap-1.5">{allScope && pathname === "/riepilogo-aziende" ? null : <Button variant="ghost" size="icon" onClick={handleBack} aria-label="Torna alla pagina precedente" className="-ml-2 mt-0.5 h-8 w-8 shrink-0 text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Button>}<div className="min-w-0" data-tour="pagina.titolo"><div className="flex min-w-0 items-center gap-1"><h1 className={cn("min-w-0 break-words font-semibold", compact ? "text-xl" : "text-xl sm:text-2xl lg:text-3xl")}>{title}</h1>{guide ? <GuideButton guide={guide} /> : null}{(fixedContent || descriptionInInfo) && description ? <Popover><PopoverTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Informazioni sulla pagina"><Info className="h-4 w-4" /></Button></PopoverTrigger><PopoverContent className="whitespace-pre-line border-2 border-primary/35 text-sm text-popover-foreground" align="start">{description}</PopoverContent></Popover> : null}</div>{description && !fixedContent && !descriptionInInfo ? <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{description}</p> : null}</div></div>{actions || showSummaryLink ? <div className={cn("flex min-w-0 items-center gap-2", descriptionInInfo ? "w-full flex-row-reverse justify-end lg:w-auto lg:flex-row" : "flex-wrap")}>{actions}{showSummaryLink ? <OpenCompanyContext.Provider value={(companyId) => void openCompany(companyId)}><div className="min-w-0"><DashboardCompanyMenu /></div></OpenCompanyContext.Provider> : null}</div> : null}</div></div> : null}<OpenCompanyContext.Provider value={(companyId) => void openCompany(companyId)}>{blocked ? null : children}</OpenCompanyContext.Provider></main>
    </div>
    <nav data-hide-on-keyboard className="fixed inset-x-0 bottom-0 z-30 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"><ul className="flex items-stretch">{allScope ? ADMIN_SCOPE_NAV.map((item) => <li key={item.key} className="min-w-0 flex-1">{item.to
      ? <Link to={item.to} search={{ ...scopeFilters, ambito: "tutte", ...(item.sezione ? { sezione: item.sezione } : {}) }} aria-current={isAdminScopeNavActive(item, pathname, scopeSection ?? null) ? "page" : undefined} className={cn("flex h-12 flex-col items-center justify-end gap-0.5 px-0.5 pb-1 text-[10px] font-medium", isAdminScopeNavActive(item, pathname, scopeSection ?? null) ? "text-sidebar-primary" : "text-sidebar-foreground/70")}><item.icon className="h-4 w-4" /><span className="w-full truncate text-center">{item.short}</span></Link>
      : <span aria-disabled="true" title={`${item.label}: in arrivo`} className="flex h-12 cursor-not-allowed flex-col items-center justify-end gap-0.5 px-0.5 pb-1 text-[10px] font-medium text-sidebar-foreground/35"><item.icon className="h-4 w-4" aria-hidden="true" /><span className="w-full truncate text-center">{item.short}</span><span className="sr-only"> in arrivo</span></span>}</li>) : mobileItems.map((item) => <li key={item.key} className="min-w-0 flex-1"><Link to={item.to ?? "/dashboard"} className={cn("flex h-12 flex-col items-center justify-end gap-0.5 px-1 pb-1 text-[10px] font-medium", pathname === item.to ? "text-sidebar-primary" : "text-sidebar-foreground/70")}><item.icon className="h-4 w-4" /><span className="w-full truncate text-center">{item.short}</span></Link></li>)}</ul></nav>
    <SupportRequestDialogMockup open={supportOpen} onOpenChange={setSupportOpen} />
  </div>;
}

export function PlaceholderCard({ title, items }: { title: string; items: string[] }) {
  return <section className="rounded-lg border border-border bg-card p-5 shadow-sm"><h2 className="font-display text-base font-semibold">{title}</h2><ul className="mt-3 space-y-2">{items.map((item) => <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{item}</li>)}</ul></section>;
}

const COMPANY_ROW = "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-3 text-left text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary";
const COMPANY_IDLE = "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const COMPANY_ACTIVE = "bg-sidebar-accent text-sidebar-accent-foreground";

/** Elenco delle aziende vere dell'utente: il clic cambia l'azienda attiva (stesso comando del selettore). «Tutte le aziende» apre il riepilogo dell'amministratore. */
function CompanyNavList({ memberships, activeId, showSummary, summaryActive, onSelect, onNavigate, roomy = false }: { memberships: readonly Membership[]; activeId: string | null; showSummary: boolean; summaryActive: boolean; onSelect: (companyId: string) => void; onNavigate?: () => void; roomy?: boolean }) {
  const pad = roomy ? "py-2.5" : "py-1.5";
  return (
    <ul aria-label="Le tue aziende" className="space-y-0.5">
      {showSummary ? <li><Link to="/riepilogo-aziende" search={{ ambito: "tutte" }} onClick={onNavigate} aria-current={summaryActive ? "page" : undefined} className={cn(COMPANY_ROW, pad, summaryActive ? "bg-sidebar-primary text-sidebar-primary-foreground" : COMPANY_IDLE)}><LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">Tutte le aziende</span></Link></li> : null}
      {memberships.map((membership) => {
        const active = membership.companyId === activeId;
        return <li key={membership.companyId}><button type="button" onClick={() => onSelect(membership.companyId)} aria-current={active ? "true" : undefined} className={cn(COMPANY_ROW, pad, active ? COMPANY_ACTIVE : COMPANY_IDLE)}><Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{membership.companyName}</span></button></li>;
      })}
    </ul>
  );
}

const ADMIN_ROW = "flex items-center gap-2.5 rounded-md text-sm font-medium transition-colors";

/** Menu dell'amministratore nell'ambito «Tutte le aziende»: sola lettura, voci non pronte spente, aziende vere apribili con un clic. */
function AdminScopeNav({ collapsed, pathname, search, memberships, onOpen }: { collapsed: boolean; pathname: string; search: SummarySearch; memberships: readonly Membership[]; onOpen: (companyId: string) => void }) {
  const { cursore: _cursor, sezione: section, ...filters } = search;
  return (
    <nav aria-label="Menu amministratore" className={cn("mt-4 flex flex-1 flex-col", collapsed ? "items-center gap-2" : "gap-4")}>
      <div className={cn(collapsed ? "flex flex-col items-center gap-1" : "space-y-1")}>
        {collapsed ? null : <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase text-sidebar-foreground/50">Tutte le aziende</p>}
        {ADMIN_SCOPE_NAV.map((item) => {
          const size = collapsed ? "h-10 w-10 justify-center" : "px-3 py-2";
          const body = <><item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />{collapsed ? null : <span className="min-w-0 flex-1 truncate">{item.label}</span>}</>;
          const row = item.to
            ? <Link to={item.to} search={{ ...filters, ambito: "tutte", ...(item.sezione ? { sezione: item.sezione } : {}) }} aria-label={collapsed ? item.label : undefined} aria-current={isAdminScopeNavActive(item, pathname, section ?? null) ? "page" : undefined} className={cn(ADMIN_ROW, size, isAdminScopeNavActive(item, pathname, section ?? null) ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground")}>{body}</Link>
            : <span aria-disabled="true" aria-label={collapsed ? `${item.label}: in arrivo` : undefined} className={cn(ADMIN_ROW, size, "cursor-not-allowed text-sidebar-foreground/40")}>{body}{collapsed ? null : <span className="shrink-0 rounded-full border border-sidebar-border px-1.5 py-0.5 text-[10px] font-medium">In arrivo</span>}</span>;
          return collapsed ? <Tooltip key={item.key}><TooltipTrigger asChild>{row}</TooltipTrigger><TooltipContent side="right" sideOffset={8}>{item.to ? item.label : `${item.label} — in arrivo`}</TooltipContent></Tooltip> : <div key={item.key}>{row}</div>;
        })}
      </div>
      {collapsed || !memberships.length ? null : <div><p className="px-3 pb-1.5 text-[11px] font-semibold uppercase text-sidebar-foreground/50">Le tue aziende · clic per entrare</p><ul aria-label="Le tue aziende" className="space-y-0.5">{[...sortScopeCompanies(adminScopeCompanies(memberships), (membership) => membership.companyName).map((membership, index) => ({ membership, color: scopeCompanyColor(index) as string | null })), ...memberships.filter((membership) => !membership.roles.includes("amministratore")).map((membership) => ({ membership, color: null }))].map(({ membership, color }) => <li key={membership.companyId}><button type="button" onClick={() => onOpen(membership.companyId)} className={cn(COMPANY_ROW, "py-1.5", COMPANY_IDLE)}>{color ? <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" /> : <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}<span className="truncate">{membership.companyName}</span></button></li>)}</ul></div>}
    </nav>
  );
}
