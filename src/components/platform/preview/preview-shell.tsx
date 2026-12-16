import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3, Bell, Building2, CalendarDays, ClipboardList, FileCheck2, LayoutDashboard, LayoutGrid, LifeBuoy, Loader2, MapPin, RefreshCw,
  ScrollText, ShoppingCart, StickyNote, Tag, TrendingUp, Truck, Users, UsersRound, Images, MousePointerClick,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getPlatformAccess } from "@/lib/platform.functions";
import { cn } from "@/lib/utils";
import { PREVIEW_SECTIONS, UPCOMING_GROUPS, type PreviewSection } from "./preview-sections";
import { StickyDesk } from "./sticky-notes";

type Icon = typeof LayoutDashboard;
const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const NAV_ITEM = "relative flex min-h-12 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-semibold leading-tight sm:min-h-11 sm:w-auto sm:flex-row sm:gap-2 sm:px-3 sm:text-sm";
const IDLE = "text-sidebar-foreground/85 hover:bg-sidebar-accent";
const ACTIVE = "bg-accent text-accent-foreground";

const SECTION_ICONS: Record<PreviewSection, Icon> = {
  ordini: ShoppingCart, aziende: Building2, articoli: BarChart3, prezzi: Tag, zone: MapPin, fornitori: Truck, uso: MousePointerClick,
  "ordini-nuovi": ClipboardList, registro: ScrollText, avvisi: Bell, assistenza: LifeBuoy, sincronizzazione: RefreshCw, consenso: FileCheck2, calendario: CalendarDays, "post-it": StickyNote,
};
const REAL_PAGES = [
  { to: "/piattaforma/registro", label: "Registro attività", icon: ScrollText },
  { to: "/piattaforma/team", label: "Team interno", icon: UsersRound },
  { to: "/piattaforma/libreria-immagini", label: "Libreria immagini", icon: Images },
  { to: "/piattaforma/statistiche", label: "Statistiche di oggi", icon: TrendingUp },
] as const;
const MENU_LINK = "flex min-h-11 items-center gap-3 rounded-lg px-3 text-base text-foreground hover:bg-muted";

function GroupTitle({ children }: { children: ReactNode }) {
  return <h3 className="px-3 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">{children}</h3>;
}

function AllMenu({ current, isSuper }: { current: PreviewSection | null; isSuper: boolean }) {
  const [open, setOpen] = useState(false);
  const sections = (group: "mercato" | "controllo" | "agenda") =>
    (Object.keys(PREVIEW_SECTIONS) as PreviewSection[]).filter((key) => PREVIEW_SECTIONS[key].group === group && key !== "assistenza");
  const entry = (key: PreviewSection) => {
    const Icon = SECTION_ICONS[key];
    return (
      <li key={key}>
        <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: key }} onClick={() => setOpen(false)} aria-current={current === key ? "page" : undefined} className={cn(MENU_LINK, FOCUS, current === key && "bg-accent/30 font-semibold")}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden />{PREVIEW_SECTIONS[key].title}
        </Link>
      </li>
    );
  };
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={cn(NAV_ITEM, FOCUS, current && current !== "assistenza" ? ACTIVE : IDLE)}>
        <LayoutGrid className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Tutto
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-sm">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl">Tutte le aree</SheetTitle>
          <SheetDescription>Le voci «in arrivo» fanno parte dei prossimi blocchi.</SheetDescription>
        </SheetHeader>
        <nav aria-label="Tutte le aree" className="px-2 pb-6">
          {isSuper && <><GroupTitle>Mercato</GroupTitle><ul>{sections("mercato").map(entry)}</ul></>}
          <GroupTitle>Agenda</GroupTitle>
          <ul>{sections("agenda").map(entry)}</ul>
          <GroupTitle>Controllo</GroupTitle>
          <ul>{sections("controllo").map(entry)}</ul>
          {UPCOMING_GROUPS.map((group) => (
            <div key={group.label}>
              <GroupTitle>{group.label}</GroupTitle>
              <ul>{group.items.map((item) => (
                <li key={item} className="flex min-h-11 items-center justify-between gap-3 px-3 text-base text-muted-foreground"><span className="min-w-0">{item}</span><Badge variant="outline" className="shrink-0">in arrivo</Badge></li>
              ))}</ul>
            </div>
          ))}
          <GroupTitle>Altro · pagine vere</GroupTitle>
          <ul>{REAL_PAGES.map((page) => (
            <li key={page.to}><Link to={page.to} onClick={() => setOpen(false)} className={cn(MENU_LINK, FOCUS)}><page.icon className="h-5 w-5 shrink-0" aria-hidden />{page.label}</Link></li>
          ))}</ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

/** Guscio del nuovo Pannello: stesso controllo d'accesso dell'area piattaforma e menu ridotto; la Home canonica è /piattaforma. */
export function PlatformPreviewShell({ section, children, operational = false }: { section: PreviewSection | null; children: (access: { isSuper: boolean }) => ReactNode; operational?: boolean }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { data: access, isLoading, isError } = useQuery({ queryKey: ["platform-access"], queryFn: () => getPlatformAccess(), retry: false });

  useEffect(() => {
    if (isError || (!isLoading && access && !access.isAdmin)) void navigate({ to: "/piattaforma-accesso", replace: true });
  }, [isError, isLoading, access, navigate]);

  if (isLoading || !access) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Caricamento" /></div>;
  }
  if (!access.isAdmin) return null;
  const home = ["/piattaforma", "/piattaforma-anteprima"].includes(pathname.replace(/\/+$/, ""));
  const pageActive = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

  return (
    <div className="min-h-screen bg-background pb-24 sm:pb-8">
      <header className="sticky top-0 z-10 bg-sidebar text-sidebar-foreground">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-semibold">Amministrazione piattaforma</p>
            <p className="truncate text-sm text-sidebar-foreground/75">{operational ? "Trevi Fruit — area riservata" : "Nuovo Pannello · dati veri in sola lettura"}</p>
          </div>
          <Badge className="shrink-0 bg-sidebar-primary text-sidebar-primary-foreground">In prova</Badge>
        </div>
        <nav aria-label="Menu piattaforma" className="fixed inset-x-0 bottom-0 z-20 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] sm:static sm:border-t-0 sm:pb-2">
          <ul className="mx-auto grid max-w-6xl grid-cols-6 gap-0.5 px-1 py-1 sm:flex sm:gap-1 sm:px-3 sm:py-0">
            <li className="min-w-0"><Link to="/piattaforma" aria-current={home ? "page" : undefined} className={cn(NAV_ITEM, FOCUS, home ? ACTIVE : IDLE)}><LayoutDashboard className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Pannello</Link></li>
            <li className="min-w-0"><Link to="/piattaforma/aziende" aria-current={pageActive("/piattaforma/aziende") ? "page" : undefined} className={cn(NAV_ITEM, FOCUS, pageActive("/piattaforma/aziende") ? ACTIVE : IDLE)}><Building2 className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Aziende</Link></li>
            <li className="min-w-0"><Link to="/piattaforma/richieste-vendo" aria-current={pageActive("/piattaforma/richieste-vendo") ? "page" : undefined} aria-label="Richieste Vendo" className={cn(NAV_ITEM, FOCUS, pageActive("/piattaforma/richieste-vendo") ? ACTIVE : IDLE)}><ClipboardList className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden /><span className="sm:hidden">Richieste</span><span className="hidden sm:inline">Richieste Vendo</span></Link></li>
            <li className="min-w-0"><Link to="/piattaforma/utenti" aria-current={pageActive("/piattaforma/utenti") ? "page" : undefined} className={cn(NAV_ITEM, FOCUS, pageActive("/piattaforma/utenti") ? ACTIVE : IDLE)}><Users className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Utenti</Link></li>
            <li className="min-w-0"><Link to="/piattaforma-anteprima/$sezione" params={{ sezione: "assistenza" }} aria-current={section === "assistenza" ? "page" : undefined} className={cn(NAV_ITEM, FOCUS, section === "assistenza" ? ACTIVE : IDLE)}><LifeBuoy className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Assistenza</Link></li>
            <li className="min-w-0"><AllMenu current={section} isSuper={access.isSuper} /></li>
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5">
        {section !== "post-it" && <StickyDesk pageKey={section ?? "pannello"} />}
        {children({ isSuper: access.isSuper })}
      </main>
    </div>
  );
}
