import { Link, useRouterState } from "@tanstack/react-router";
import { Building2, ChevronDown, LayoutGrid, Store } from "lucide-react";
import { useEffect, useState } from "react";

import {
  OVERVIEW_COMPANIES,
  OVERVIEW_MEMBERS,
  OVERVIEW_SITES,
  overviewNavActive,
  overviewNavOpenCompany,
  overviewSearch,
  parseOverviewSearch,
  resolveOverviewView,
  sidebarOverviewNav,
  type OverviewNav,
  type OverviewView,
} from "@/lib/admin-overview-preview";
import { cn } from "@/lib/utils";

export const OVERVIEW_PREVIEW_PATH = "/amministratore-anteprima";

/** Vista dell'anteprima letta dall'indirizzo; fuori dalla pagina d'anteprima vale l'amministratore senza filtri. */
export function useOverviewPreviewView(): OverviewView | null {
  const onPage = useRouterState({ select: (state) => state.location.pathname === OVERVIEW_PREVIEW_PATH });
  const raw = useRouterState({ select: (state) => state.location.search as Record<string, unknown> });
  return resolveOverviewView(onPage ? parseOverviewSearch(raw) : {}, OVERVIEW_MEMBERS, OVERVIEW_COMPANIES, OVERVIEW_SITES);
}

/** Sottomenu della Panoramica nella vista cliente (anteprima, dati di esempio): null fuori dall'anteprima e per chi ha un solo locale. */
export function useOverviewNavPreview(): { nav: OverviewNav; view: OverviewView; active: string | null; onPage: boolean } | null {
  const onPage = useRouterState({ select: (state) => state.location.pathname === OVERVIEW_PREVIEW_PATH });
  const view = useOverviewPreviewView();
  if (!view) return null;
  // Vista del cliente: fuori dalla pagina d'anteprima il menu resta quello normale del fornitore.
  const nav = sidebarOverviewNav(onPage, view.member, OVERVIEW_COMPANIES, OVERVIEW_SITES);
  if (!nav) return null;
  return { nav, view, active: overviewNavActive(view), onPage };
}

const ROW = "flex min-w-0 items-center gap-2 rounded-md text-xs font-medium transition-colors";
const IDLE = "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const ACTIVE = "bg-sidebar-primary text-sidebar-primary-foreground";

/** Albero «Tutte le aziende» → aziende → locali, usato nel menu laterale e nel pannello su telefono. Solo navigazione: non scrive nulla. */
export function OverviewNavTree({ onNavigate, roomy = false }: { onNavigate?: () => void; roomy?: boolean }) {
  const state = useOverviewNavPreview();
  const current = state ? overviewNavOpenCompany(state.view, OVERVIEW_SITES) : null;
  const [open, setOpen] = useState<string[]>([]);
  useEffect(() => {
    if (current) setOpen((value) => (value.includes(current) ? value : [...value, current]));
  }, [current]);
  if (!state) return null;
  const { nav, view, active } = state;
  const pad = roomy ? "py-2.5" : "py-1.5";

  return (
    <ul aria-label="Aziende e locali" className="space-y-0.5">
      {nav.showAll ? (
        <li>
          <Link to={OVERVIEW_PREVIEW_PATH} activeOptions={{ exact: true, includeSearch: true }} search={overviewSearch(view.member)} onClick={onNavigate} aria-current={active === "tutti" ? "page" : undefined}
            className={cn(ROW, pad, "px-3", active === "tutti" ? ACTIVE : IDLE)}>
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Tutte le aziende</span>
          </Link>
        </li>
      ) : null}
      {nav.groups.map(({ company, sites }) => {
        const key = `azienda:${company.id}`;
        // Il collaboratore non ha la panoramica d'azienda: il nome resta un'intestazione e i suoi locali sono sempre visibili.
        const isOpen = !nav.companyLinks || open.includes(company.id);
        return (
          <li key={company.id}>
            {nav.flat ? null : nav.companyLinks ? (
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center">
                <Link to={OVERVIEW_PREVIEW_PATH} activeOptions={{ exact: true, includeSearch: true }} search={overviewSearch(view.member, { scope: { kind: "azienda", companyId: company.id } })} onClick={onNavigate}
                  aria-current={active === key ? "page" : undefined} className={cn(ROW, pad, "px-3", active === key ? ACTIVE : IDLE)}>
                  <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{company.name}</span>
                </Link>
                <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Chiudi" : "Apri"} i locali di ${company.name}`}
                  onClick={() => setOpen((value) => (value.includes(company.id) ? value.filter((id) => id !== company.id) : [...value, company.id]))}
                  className={cn("flex shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary", roomy ? "h-9 w-9" : "h-7 w-7")}>
                  <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <p className="flex min-w-0 items-center gap-2 px-3 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase text-sidebar-foreground/50">
                <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{company.name}</span>
              </p>
            )}
            {isOpen ? (
              <ul aria-label={`Locali di ${company.name}`} className={cn("space-y-0.5", nav.flat ? "pl-1" : "ml-4 border-l border-sidebar-border pl-1.5")}>
                {sites.map((site) => {
                  const siteKey = `locale:${site.id}`;
                  return (
                    <li key={site.id}>
                      <Link to={OVERVIEW_PREVIEW_PATH} activeOptions={{ exact: true, includeSearch: true }} search={overviewSearch(view.member, { siteId: site.id })} onClick={onNavigate}
                        aria-current={active === siteKey ? "page" : undefined} className={cn(ROW, pad, "px-2", active === siteKey ? ACTIVE : IDLE)}>
                        <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{site.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
