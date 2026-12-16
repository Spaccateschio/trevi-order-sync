import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Building2,
  ClipboardList,
  ChevronDown,
  CreditCard,
  Eye,
  Images,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Settings,
  Smartphone,
  TrendingUp,
  Users,
  UsersRound,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { getPlatformAccess, type PlatformSection } from "@/lib/platform.functions";
import { cn } from "@/lib/utils";
import { isPlatformDemoPath } from "./platform-demo-visibility";
import { PlatformPreviewShell } from "./preview/preview-shell";

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact: boolean;
  section: PlatformSection | null;
  superOnly?: boolean;
};

/** Menu a gruppi: ogni gruppo con più voci apre un sottomenu, così tutto resta visibile senza scorrere. */
const NAV_GROUPS: { label: string; icon: typeof LayoutDashboard; items: NavItem[] }[] = [
  { label: "Pannello", icon: LayoutDashboard, items: [
    { to: "/piattaforma", label: "Pannello", icon: LayoutDashboard, exact: true, section: null },
  ] },
  { label: "Andamento", icon: BarChart3, items: [
    { to: "/piattaforma/statistiche", label: "Statistiche", icon: BarChart3, exact: false, section: null, superOnly: true },
    { to: "/piattaforma/analisi", label: "Analisi", icon: TrendingUp, exact: false, section: null, superOnly: true },
  ] },
  { label: "Aziende", icon: Building2, items: [
    { to: "/piattaforma/aziende", label: "Aziende", icon: Building2, exact: false, section: "aziende" },
    { to: "/piattaforma/richieste-vendo", label: "Richieste Vendo", icon: ClipboardList, exact: false, section: "aziende" },
    { to: "/piattaforma/abbonamenti", label: "Abbonamenti", icon: CreditCard, exact: false, section: null, superOnly: true },
    { to: "/piattaforma/utenti", label: "Utenti", icon: Users, exact: false, section: "utenti" },
  ] },
  { label: "Controllo", icon: LifeBuoy, items: [
    { to: "/piattaforma/registro", label: "Registro", icon: ClipboardList, exact: false, section: "registro" },
    { to: "/piattaforma/assistenza", label: "Assistenza", icon: LifeBuoy, exact: false, section: "assistenza" },
  ] },
  { label: "Gestione", icon: Settings, items: [
    { to: "/piattaforma/team", label: "Team interno", icon: UsersRound, exact: false, section: null },
    { to: "/piattaforma/impostazioni", label: "Impostazioni", icon: Settings, exact: false, section: "impostazioni" },
    { to: "/piattaforma/icone-app", label: "Icone dell'app", icon: Smartphone, exact: false, section: null, superOnly: true },
    { to: "/piattaforma/libreria-immagini", label: "Libreria immagini", icon: Images, exact: false, section: null, superOnly: true },
  ] },
  { label: "Anteprime", icon: Eye, items: [
    { to: "/piattaforma/pannello-anteprima", label: "Pannello nuovo", icon: LayoutDashboard, exact: false, section: null, superOnly: true },
    { to: "/piattaforma/registro-anteprima", label: "Registro nuovo", icon: ClipboardList, exact: false, section: null, superOnly: true },
  ] },
];

const NAV_ENTRY =
  "flex min-h-12 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-0 text-[10px] font-semibold tracking-tighter sm:tracking-normal leading-tight transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-accent sm:min-h-11 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm";

export function PlatformShell({ children }: { children?: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { data: access, isLoading, isError } = useQuery({
    queryKey: ["platform-access"],
    queryFn: () => getPlatformAccess(),
    retry: false,
  });

  useEffect(() => {
    if (isError || (!isLoading && access && !access.isAdmin)) {
      navigate({ to: "/piattaforma-accesso", replace: true });
    }
  }, [isError, isLoading, access, navigate]);

  if (isLoading || !access) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Caricamento" />
      </div>
    );
  }

  if (!access.isAdmin) return null;

  // The super administrator keeps the Home frame on every operational page.
  // Team members retain their permission-filtered navigation below.
  if (access.isSuper) {
    return <PlatformPreviewShell section={null} operational>{() =>
      isPlatformDemoPath(pathname) ? (
        <div className="space-y-4">
          <h1 className="font-display text-xl font-semibold">Sezione non ancora disponibile</h1>
          <Button asChild variant="outline"><Link to="/piattaforma">Torna al pannello</Link></Button>
        </div>
      ) : (children ?? <Outlet />)
    }</PlatformPreviewShell>;
  }

  const canSee = (item: NavItem) =>
    !isPlatformDemoPath(item.to) &&
    (item.superOnly !== true || access.isSuper) &&
    (item.to !== "/piattaforma/richieste-vendo" || access.isSuper) && (
      item.section === null ||
      item.to === "/piattaforma/team" ||
      access.permissions[item.section] !== "nessuno");
  const visibleGroups = NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter(canSee) }))
    .filter((group) => group.items.length > 0);
  const isActive = (item: NavItem) => pathname === item.to || (!item.exact && pathname.startsWith(`${item.to}/`));
  const tone = (active: boolean) =>
    active ? "bg-accent text-accent-foreground shadow-sm" : "text-primary-foreground/80 hover:bg-primary-foreground/10";

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/piattaforma-accesso", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-semibold">
              Amministrazione piattaforma
            </p>
            <p className="text-xs opacity-80">Trevi Fruit — area riservata</p>
          </div>
          {access.isSuper && (
            <Badge variant="secondary" className="shrink-0">
              Super amministratore
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            aria-label="Esci dall'area riservata"
            className="shrink-0 text-primary-foreground hover:bg-primary-foreground/10"
          >
            <LogOut className="navigation-icon-motion h-4 w-4" aria-hidden />
          </Button>
        </div>
        <nav aria-label="Menu dell'area piattaforma" className="mx-auto max-w-6xl px-2 pb-2">
          <ul className="grid grid-flow-col auto-cols-fr gap-1 sm:flex">
            {visibleGroups.map((group) => {
              const only = group.items.length === 1 ? group.items[0] : undefined;
              if (only) {
                const Icon = only.icon;
                return (
                  <li key={group.label} className="min-w-0">
                    <Link to={only.to} aria-current={isActive(only) ? "page" : undefined} className={cn(NAV_ENTRY, tone(isActive(only)))}>
                      <Icon className="navigation-icon-motion h-4 w-4 shrink-0" aria-hidden />
                      <span className="max-w-full truncate">{only.label}</span>
                    </Link>
                  </li>
                );
              }
              const current = group.items.find(isActive);
              const Icon = group.icon;
              return (
                <li key={group.label} className="min-w-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger className={cn(NAV_ENTRY, "group", tone(current !== undefined))}>
                      <Icon className="navigation-icon-motion h-4 w-4 shrink-0" aria-hidden />
                      <span className="max-w-full truncate">{group.label}</span>
                      <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none sm:block" aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-60">
                      {group.items.map((item) => {
                        const ItemIcon = item.icon;
                        const active = isActive(item);
                        return (
                          <DropdownMenuItem key={item.to} asChild className={cn("min-h-11 cursor-pointer gap-3 text-base", active && "bg-accent/30 font-semibold")}>
                            <Link to={item.to} aria-current={active ? "page" : undefined}>
                              <ItemIcon className="navigation-icon-motion h-4 w-4 shrink-0" aria-hidden />
                              {item.label}
                            </Link>
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {isPlatformDemoPath(pathname) ? (
          <div className="space-y-4">
            <h1 className="font-display text-xl font-semibold">Sezione non ancora disponibile</h1>
            <Button asChild variant="outline"><Link to="/piattaforma">Torna al pannello</Link></Button>
          </div>
        ) : (children ?? <Outlet />)}
      </main>
    </div>
  );
}
