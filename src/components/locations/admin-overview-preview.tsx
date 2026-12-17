import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Building2, ClipboardList, Eye, FileText, MapPin, Package, Receipt, ShoppingCart, Store, Wallet, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { useOverviewPreviewView } from "@/components/locations/overview-nav-preview";
import { SiteWorkspacePreview, dayLabel, euro } from "@/components/locations/site-workspace-preview";
import { Badge } from "@/components/ui/badge";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  OVERVIEW_COMPANIES,
  OVERVIEW_DOCUMENTS,
  OVERVIEW_MEMBERS,
  OVERVIEW_ORDERS,
  OVERVIEW_PURCHASES,
  OVERVIEW_SITES,
  dailySpend,
  filterByScope,
  groupSitesByCompany,
  overviewSearch,
  overviewTotals,
  scopeFromValue,
  scopeSiteIds,
  scopeToValue,
  showsGroupDashboard,
  topPurchases,
  visibleSites,
  type OverviewScope,
} from "@/lib/admin-overview-preview";
import { cn } from "@/lib/utils";

const QTY = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });
const companyName = (id: string) => OVERVIEW_COMPANIES.find((c) => c.id === id)?.name ?? "";
const siteOf = (id: string) => OVERVIEW_SITES.find((s) => s.id === id);

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-xl border border-border bg-card px-1.5 py-2 text-center shadow-xs">
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="mt-1 w-full truncate text-[11px] font-medium text-muted-foreground">{label}</span>
      <span className="w-full truncate font-display text-lg font-bold leading-6 tabular-nums">{value}</span>
    </div>
  );
}

/** Anteprima isolata: tutto resta nello stato della pagina, nessun dato vero e nessun salvataggio. */
export function AdminOverviewPreview() {
  const navigate = useNavigate();
  // Persona, filtro e locale aperto stanno nell'indirizzo: il sottomenu della Panoramica e la pagina leggono la stessa scelta.
  const view = useOverviewPreviewView();
  if (!view) return null;
  const { member, scope } = view;
  const go = (target: Parameters<typeof overviewSearch>[1], who = member) => navigate({ to: "/amministratore-anteprima", search: overviewSearch(who, target) });
  const setScope = (next: OverviewScope) => go({ scope: next });
  const setOpenSiteId = (siteId: string | null) => go(siteId ? { siteId } : {});
  const sites = visibleSites(member, OVERVIEW_SITES);
  const groups = groupSitesByCompany(OVERVIEW_COMPANIES, sites);
  const openSite = view.openSite ?? undefined;

  const viewAs = (
    <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
      <Eye className="size-4 shrink-0" aria-hidden="true" />
      Guarda come
      <Select
        value={member.id}
        onValueChange={(value) => {
          const who = OVERVIEW_MEMBERS.find((m) => m.id === value);
          if (who) go({}, who);
        }}
      >
        <SelectTrigger aria-label="Guarda come" className="h-8 w-auto min-w-40"><SelectValue /></SelectTrigger>
        <SelectContent>
          {OVERVIEW_MEMBERS.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );

  // Si arriva qui dalla pagina Clienti del fornitore: questo è l'unico ritorno, nessuna voce nei menu.
  const backToCustomers = (
    <Link to="/vendite/clienti" className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10">
      <ArrowLeft className="size-3.5" aria-hidden="true" /> Torna a Clienti
    </Link>
  );

  if (openSite) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {backToCustomers}
          {/* Nello spazio del locale Lista della Spesa e Inventario sono i pannelli veri: salvano davvero. */}
          <Badge variant="outline">Anteprima</Badge>
          {viewAs}
        </div>
        <SiteWorkspacePreview member={member} site={openSite} groups={groups} onChangeSite={setOpenSiteId} onBack={() => setOpenSiteId(null)} />
      </div>
    );
  }

  const admin = showsGroupDashboard(member);
  const totals = overviewTotals(OVERVIEW_DOCUMENTS, OVERVIEW_ORDERS, scope, sites);
  const documents = [...filterByScope(OVERVIEW_DOCUMENTS, scope, sites)].sort((a, b) => a.daysAgo - b.daysAgo);
  const days = dailySpend(documents).map((d) => ({ ...d, day: dayLabel(d.daysAgo, "short") }));
  const top = topPurchases(filterByScope(OVERVIEW_PURCHASES, scope, sites));
  const topMax = Math.max(1, ...top.map((row) => row.quantity));
  const inScope = scopeSiteIds(scope, sites);
  const chartConfig = { value: { label: "Spesa", color: "var(--chart-1)" } } satisfies ChartConfig;
  const scopeLabel =
    scope.kind === "tutti" ? (groups.length === 1 ? `${groups[0]?.company.name ?? ""} · tutti i locali` : "Tutte le aziende e i locali") : scope.kind === "azienda" ? companyName(scope.companyId) : `${siteOf(scope.siteId)?.name ?? ""} · ${companyName(siteOf(scope.siteId)?.companyId ?? "")}`;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {backToCustomers}
        <Badge variant="outline">Anteprima — nessun salvataggio</Badge>
        {viewAs}
      </div>

      {admin ? (
        <section aria-label="Panoramica" className="space-y-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-semibold">Panoramica</h2>
              <p className="truncate text-xs text-muted-foreground">{scopeLabel}</p>
            </div>
            <Select value={scopeToValue(scope)} onValueChange={(value) => setScope(scopeFromValue(value))}>
              <SelectTrigger aria-label="Filtra per azienda o locale" className="h-9 w-44 sm:w-56"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tutti">Tutti</SelectItem>
                {groups.map((group) => (
                  <SelectGroup key={group.company.id}>
                    <SelectLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">P.IVA {group.company.vat}</SelectLabel>
                    <SelectItem value={`azienda:${group.company.id}`}>{group.company.name}</SelectItem>
                    {group.sites.map((site) => <SelectItem key={site.id} value={`locale:${site.id}`} className="pl-6">{site.name}</SelectItem>)}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Speso nel mese" value={euro(totals.spent)} icon={Wallet} />
            <Stat label="Documenti ricevuti" value={String(totals.documents)} icon={FileText} />
            <Stat label="Da pagare" value={euro(totals.toPay)} icon={Receipt} />
            <Stat label="Ordini aperti" value={String(totals.openOrders)} icon={Package} />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
              <h3 className="text-sm font-semibold">Spesa degli ultimi 7 giorni</h3>
              <p className="text-xs text-muted-foreground">Da fatture e documenti ricevuti</p>
              <div className="mt-2 h-36">
                <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
                  <BarChart data={days} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} accessibilityLayer>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={6} interval={0} />
                    <YAxis hide />
                    <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent formatter={(value) => <span className="font-medium tabular-nums">Spesa: {euro(Number(value))}</span>} />} />
                    <Bar dataKey="value" fill="var(--color-value)" radius={[6, 6, 2, 2]} maxBarSize={32} animationDuration={500} />
                  </BarChart>
                </ChartContainer>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
              <h3 className="text-sm font-semibold">Prodotti più acquistati</h3>
              <p className="text-xs text-muted-foreground">Primi 5 per quantità</p>
              <ul aria-label="Prodotti più acquistati" className="mt-2 space-y-1.5">
                {top.map((row) => (
                  <li key={`${row.product}-${row.unit}`} className="text-xs">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                      <span className="truncate font-medium">{row.product}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{QTY.format(row.quantity)} {row.unit}</span>
                    </div>
                    <div className="mt-0.5 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-chart-2 transition-[width] duration-500" style={{ width: `${(row.quantity / topMax) * 100}%` }} />
                    </div>
                  </li>
                ))}
                {top.length === 0 ? <li className="text-xs text-muted-foreground">Nessun acquisto nel periodo.</li> : null}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
            <h3 className="text-sm font-semibold">Fatture e documenti</h3>
            <ul aria-label="Fatture e documenti" className="mt-1 divide-y divide-border">
              {documents.map((doc) => {
                const site = siteOf(doc.siteId);
                return (
                  <li key={doc.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{doc.number} · {doc.supplier}</p>
                      <p className="truncate text-muted-foreground">{dayLabel(doc.daysAgo)} · {companyName(site?.companyId ?? "")} · {site?.name}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums">{euro(doc.amount)}</p>
                      <p className={doc.paid ? "text-muted-foreground" : "font-medium text-destructive"}>{doc.paid ? "Pagato" : "Da pagare"}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
            Qui si guarda soltanto. Liste della spesa e inventari si fanno dentro il locale.
          </p>
        </section>
      ) : (
        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Vedi solo i locali che l'amministratore ti ha assegnato. La panoramica di tutte le aziende è riservata all'amministratore.
        </p>
      )}

      <section aria-label="I tuoi locali" className="space-y-3">
        <h2 className="font-display text-lg font-semibold">I tuoi locali</h2>
        {groups.map((group) => (
          <div key={group.company.id} role="group" aria-label={group.company.name} className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{group.company.name}</span>
              <span className="shrink-0 font-normal normal-case tracking-normal">· P.IVA {group.company.vat}</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {group.sites.map((site) => {
                const openOrders = OVERVIEW_ORDERS.filter((order) => order.siteId === site.id && order.open).length;
                const highlighted = admin && scope.kind !== "tutti" && inScope.includes(site.id);
                return (
                  <button
                    key={site.id}
                    type="button"
                    aria-label={`Entra in ${site.name} di ${group.company.name}`}
                    onClick={() => setOpenSiteId(site.id)}
                    className={cn(
                      "rounded-xl border bg-card p-3 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                      highlighted ? "border-primary ring-1 ring-primary" : "border-border",
                    )}
                  >
                    <span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary"><Store className="size-4" aria-hidden="true" /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{site.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{group.company.name}</span>
                      </span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{site.address}</span>
                    </span>
                    <span className="mt-2 grid grid-cols-3 gap-1 text-center text-[11px]">
                      <span className="rounded-md bg-muted px-1 py-1">
                        <ShoppingCart className="mx-auto size-3.5 text-muted-foreground" aria-hidden="true" />
                        <span className="block text-muted-foreground">Ultima lista</span>
                        <span className="block truncate font-semibold">{site.lastList}</span>
                      </span>
                      <span className="rounded-md bg-muted px-1 py-1">
                        <ClipboardList className="mx-auto size-3.5 text-muted-foreground" aria-hidden="true" />
                        <span className="block text-muted-foreground">Ultimo inventario</span>
                        <span className="block truncate font-semibold">{site.lastInventory}</span>
                      </span>
                      <span className="rounded-md bg-muted px-1 py-1">
                        <Package className="mx-auto size-3.5 text-muted-foreground" aria-hidden="true" />
                        <span className="block text-muted-foreground">Ordini aperti</span>
                        <span className="block font-semibold tabular-nums">{openOrders}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
