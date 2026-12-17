import { useMemo, useState } from "react";
import { ArrowLeft, Building2, ClipboardList, EyeOff, MapPin, FileText, PackageCheck, Receipt, ShoppingBasket, ShoppingCart, Store, Truck, Users, type LucideIcon } from "lucide-react";

import { InventoryCountPanel } from "@/components/inventory/inventory-count-panel";
import { useSiteScope } from "@/components/locations/use-site-scope";
import { ShoppingListPanel } from "@/components/shopping/shopping-list-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  OVERVIEW_DOCUMENTS,
  OVERVIEW_ORDERS,
  OVERVIEW_PURCHASES,
  overviewTotals,
  SITE_VIEW_LABEL,
  memberPlaces,
  pricesVisibleInSite,
  sitePlaceIds,
  siteViewOptions,
  type OverviewCompany,
  type OverviewMember,
  type OverviewSite,
  type SiteView,
} from "@/lib/admin-overview-preview";
import { productIdsInLocations } from "@/lib/location-scope";
import { cn } from "@/lib/utils";

// «de-DE» scrive gli euro come in Italia ma mette il punto anche alle migliaia a quattro cifre (3.120,50 €).
const EURO = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
export const euro = (value: number) => EURO.format(value);
export function dayLabel(daysAgo: number, form: "long" | "short" = "long"): string {
  if (form === "long") return daysAgo === 0 ? "Oggi" : daysAgo === 1 ? "Ieri" : `${daysAgo} giorni fa`;
  return daysAgo === 0 ? "Oggi" : daysAgo === 1 ? "Ieri" : `${daysAgo} gg`;
}

type PageKey = "lista" | "inventario" | "ordini" | "ricezione" | "prodotti" | "fornitori" | "saldo" | "fatture";
type MenuGroup = { key: "acquisti" | "documenti"; label: string; icon: LucideIcon; pages: { key: PageKey; label: string; icon: LucideIcon }[] };
const MENU: MenuGroup[] = [
  {
    key: "acquisti",
    label: "Acquisti",
    icon: ShoppingBasket,
    pages: [
      { key: "lista", label: "Lista della Spesa", icon: ShoppingCart },
      { key: "inventario", label: "Inventario", icon: ClipboardList },
      { key: "ordini", label: "Ordini fornitore", icon: Truck },
      { key: "ricezione", label: "Ricezione ordini", icon: PackageCheck },
      { key: "prodotti", label: "Prodotti", icon: Store },
      { key: "fornitori", label: "Fornitori", icon: Users },
    ],
  },
  {
    key: "documenti",
    label: "Documenti",
    icon: FileText,
    pages: [
      { key: "saldo", label: "Documenti e saldo", icon: Receipt },
      { key: "fatture", label: "Fatture", icon: FileText },
    ],
  },
];

/** Spazio di lavoro di un solo locale: barra fissa col locale aperto, menu dell'app e dati solo di quel locale. */
export function SiteWorkspacePreview({
  member,
  site,
  groups,
  onChangeSite,
  onBack,
}: {
  member: OverviewMember;
  site: OverviewSite;
  groups: { company: OverviewCompany; sites: OverviewSite[] }[];
  onChangeSite: (siteId: string) => void;
  onBack: () => void;
}) {
  const [page, setPage] = useState<PageKey>("lista");
  const company = groups.find((group) => group.company.id === site.companyId)?.company;
  const prices = pricesVisibleInSite(member, site);
  // Documenti e fatture mostrano importi: al collaboratore compaiono solo dove vede i prezzi.
  const menu = MENU.filter((group) => group.key !== "documenti" || prices);
  const current = menu.flatMap((group) => group.pages).find((item) => item.key === page) ?? MENU[0]?.pages[0];
  const activeGroup = menu.find((group) => group.pages.some((item) => item.key === current?.key)) ?? menu[0];
  if (!current || !activeGroup) return null;

  const documents = OVERVIEW_DOCUMENTS.filter((doc) => doc.siteId === site.id).sort((a, b) => a.daysAgo - b.daysAgo);
  const orders = OVERVIEW_ORDERS.filter((order) => order.siteId === site.id).sort((a, b) => a.daysAgo - b.daysAgo);
  const purchases = OVERVIEW_PURCHASES.filter((row) => row.siteId === site.id);
  const suppliers = [...new Set([...orders.map((o) => o.supplier), ...documents.map((d) => d.supplier)])];
  const empty = <p className="py-3 text-sm text-muted-foreground">Niente da mostrare per questo locale.</p>;

  // Lista della Spesa e Inventario: pannelli veri sull'azienda con cui si è entrati. La destinazione è l'indirizzo
  // dell'azienda con lo stesso nome del locale; i suoi luoghi di conservazione e i prodotti di quei luoghi restringono la vista.
  const scope = useSiteScope();
  const viewOptions = siteViewOptions(member);
  const [view, setView] = useState<SiteView>("locale");
  const [placeId, setPlaceId] = useState<string | null>(null);
  const destination = scope.destinations.find((item) => (item.label ?? "").trim().toLowerCase() === site.name.trim().toLowerCase()) ?? null;
  const places = useMemo(
    () => (destination ? scope.locations.filter((location) => location.destination_address_id === destination.id) : []),
    [destination, scope.locations],
  );
  const allowedPlaces = memberPlaces(member, site.id, places);
  const placeIds = places.length ? sitePlaceIds(member, site.id, places, view, placeId) : null;
  const placeKey = placeIds ? placeIds.join(",") : "tutti";
  const productIds = useMemo(
    () => (placeIds ? productIdsInLocations(scope.habitual, new Set(placeIds)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placeKey riassume placeIds
    [placeKey, scope.habitual],
  );
  const shownPlaces = placeIds ? places.filter((place) => placeIds.includes(place.id)) : [];
  const scopeLabel = !places.length
    ? "tutta l'azienda"
    : placeIds === null
      ? "tutti i locali insieme"
      : shownPlaces.length === 1 && (view === "luogo" || !member.admin)
        ? `${shownPlaces[0]?.name} · ${site.name}`
        : `${site.name} (${shownPlaces.map((place) => place.name).join(", ")})`;
  const panelKey = `${site.id}:${member.id}:${placeKey}`;

  return (
    <div className="space-y-3">
      <div
        role="region"
        aria-label="Locale aperto"
        className="sticky top-[calc(env(safe-area-inset-top)_+_3.75rem)] z-10 space-y-2 rounded-xl border border-primary bg-background/95 p-2.5 shadow-md backdrop-blur lg:top-2"
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Store className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold leading-5">{site.name}</p>
            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{company?.name}</span>
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
            <span className="hidden sm:inline">Torna alla panoramica</span>
            <span className="sm:hidden">Panoramica</span>
          </Button>
        </div>
        <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-xs font-medium text-muted-foreground">
          Cambia locale
          <Select value={site.id} onValueChange={onChangeSite}>
            <SelectTrigger aria-label="Cambia locale" className="h-8"><SelectValue /></SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectGroup key={group.company.id}>
                  <SelectLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">{group.company.name}</SelectLabel>
                  {group.sites.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>

      <nav aria-label="Menu del locale" className="space-y-2">
        <div className="flex gap-2">
          {menu.map((group) => {
            const selected = group.key === activeGroup.key;
            const Icon = group.icon;
            return (
              <button
                key={group.key}
                type="button"
                aria-expanded={selected}
                onClick={() => setPage(group.pages[0]?.key ?? "lista")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                  selected ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card hover:bg-muted",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {group.label}
              </button>
            );
          })}
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5">
          {activeGroup.pages.map((item) => {
            const selected = item.key === current.key;
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() => setPage(item.key)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  selected ? "border-primary bg-primary/15 text-foreground" : "border-border bg-card text-muted-foreground hover:bg-muted",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {!prices ? (
        <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          <EyeOff className="size-4 shrink-0" aria-hidden="true" />
          Prezzi non visibili: l'amministratore di {company?.name} non li ha attivati per te.
        </p>
      ) : null}

      <section aria-label={`${current.label} di ${site.name}`} className="space-y-2">
        {current.key === "lista" || current.key === "inventario" ? (
          <div className="space-y-2">
            <div role="group" aria-label="Cosa stai guardando" className="space-y-1.5 rounded-lg border border-border bg-card p-2">
              <p className="flex items-center gap-1.5 text-xs font-medium">
                <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 truncate">{current.label} di: <strong>{scopeLabel}</strong></span>
              </p>
              {places.length && viewOptions.length ? (
                <div className="flex flex-wrap gap-1" role="group" aria-label="Vista">
                  {viewOptions.map((option) => (
                    <Button key={option} type="button" size="sm" variant={view === option ? "default" : "outline"} className="h-8 px-2 text-xs max-md:h-10" aria-pressed={view === option} onClick={() => setView(option)}>
                      {SITE_VIEW_LABEL[option]}
                    </Button>
                  ))}
                </div>
              ) : null}
              {places.length && (view === "luogo" || !member.admin) && allowedPlaces.length > 1 ? (
                <div className="flex flex-wrap gap-1" role="group" aria-label="Luogo di conservazione">
                  {allowedPlaces.map((place) => {
                    const selected = placeIds?.length === 1 && placeIds[0] === place.id;
                    return (
                      <Button key={place.id} type="button" size="sm" variant={selected ? "secondary" : "ghost"} className="h-8 rounded-full border border-border px-2.5 text-xs max-md:h-10" aria-pressed={selected} onClick={() => setPlaceId(place.id)}>
                        {place.name}
                      </Button>
                    );
                  })}
                </div>
              ) : null}
              {!member.admin && places.length ? (
                <p className="text-[11px] text-muted-foreground">Vedi solo {allowedPlaces.length === 1 ? "il luogo assegnato" : "i luoghi assegnati"}: {allowedPlaces.map((place) => place.name).join(", ") || "nessuno"}.</p>
              ) : null}
              {!scope.loading && !places.length ? (
                <p className="text-[11px] text-muted-foreground">Questo locale non ha ancora luoghi di conservazione collegati: qui sotto c'è tutta l'azienda.</p>
              ) : null}
            </div>
            {scope.loading || !scope.companyId ? (
              <p className="text-sm text-muted-foreground">Caricamento…</p>
            ) : !member.admin && places.length > 0 && allowedPlaces.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nessun luogo assegnato in questo locale.</p>
            ) : current.key === "lista" ? (
              <ShoppingListPanel key={`lista:${panelKey}`} companyId={scope.companyId} defaultDensity="compact" hidePrices={!prices} onlyProductIds={productIds} />
            ) : (
              <InventoryCountPanel
                key={`inventario:${panelKey}`}
                companyId={scope.companyId}
                archiveId={scope.archiveId}
                isAdmin={scope.isAdmin && member.admin}
                defaultDensity="compact"
                hidePrices={!prices}
                onlyLocationIds={placeIds}
                initialDestinationId={placeIds && destination ? destination.id : null}
                onlyProductIds={productIds}
              />
            )}
          </div>
        ) : null}

        {current.key === "ordini" || current.key === "ricezione" ? (
          <div className="rounded-xl border border-border bg-card p-3">
            <h3 className="text-sm font-semibold">{current.key === "ordini" ? "Ordini di questo locale" : "Ordini da ricevere in questo locale"}</h3>
            <ul className="divide-y divide-border">
              {orders.filter((order) => current.key === "ordini" || order.open).map((order) => (
                <li key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{order.number} · {order.supplier}</p>
                    <p className="truncate text-muted-foreground">{dayLabel(order.daysAgo)} · consegna a {site.address}</p>
                  </div>
                  <Badge variant={order.open ? "secondary" : "outline"}>{order.open ? (current.key === "ricezione" ? "Da ricevere" : "Aperto") : "Ricevuto"}</Badge>
                </li>
              ))}
            </ul>
            {orders.filter((order) => current.key === "ordini" || order.open).length === 0 ? empty : null}
          </div>
        ) : null}

        {current.key === "prodotti" ? (
          <div className="rounded-xl border border-border bg-card p-3">
            <h3 className="text-sm font-semibold">Prodotti acquistati da questo locale</h3>
            <ul className="divide-y divide-border">
              {purchases.map((row) => (
                <li key={row.product} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.product}</p>
                    <p className="truncate text-muted-foreground">{prices ? `Prezzo indicativo ${row.price}` : "Prezzo non visibile"}</p>
                  </div>
                  <span className="shrink-0 tabular-nums">{row.quantity} {row.unit}</span>
                </li>
              ))}
            </ul>
            {purchases.length === 0 ? empty : null}
          </div>
        ) : null}

        {current.key === "fornitori" ? (
          <div className="rounded-xl border border-border bg-card p-3">
            <h3 className="text-sm font-semibold">Fornitori che servono questo locale</h3>
            <ul className="divide-y divide-border">
              {suppliers.map((name) => (
                <li key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-xs">
                  <span className="truncate font-medium">{name}</span>
                  <span className="shrink-0 text-muted-foreground">{orders.filter((o) => o.supplier === name && o.open).length} ordini aperti</span>
                </li>
              ))}
            </ul>
            {suppliers.length === 0 ? empty : null}
          </div>
        ) : null}

        {current.key === "saldo" || current.key === "fatture" ? (
          <div className="rounded-xl border border-border bg-card p-3">
            <h3 className="text-sm font-semibold">{current.key === "saldo" ? "Documenti e saldo di questo locale" : "Fatture di questo locale"}</h3>
            {current.key === "saldo" ? (
              <p className="text-xs text-muted-foreground">
                Da pagare per {site.name}: <span className="font-semibold text-foreground">{euro(overviewTotals(documents, [], { kind: "tutti" }, [site]).toPay)}</span> · per tutta {company?.name}:{" "}
                <span className="font-semibold text-foreground">{euro(OVERVIEW_DOCUMENTS.filter((doc) => !doc.paid && groups.find((g) => g.company.id === site.companyId)?.sites.some((s) => s.id === doc.siteId)).reduce((total, doc) => total + doc.amount, 0))}</span>
              </p>
            ) : null}
            <ul className="divide-y divide-border">
              {documents.filter((doc) => current.key === "saldo" || doc.kind === "Fattura").map((doc) => (
                <li key={doc.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{doc.number} · {doc.supplier}</p>
                    <p className="truncate text-muted-foreground">{dayLabel(doc.daysAgo)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold tabular-nums">{euro(doc.amount)}</p>
                    <p className={doc.paid ? "text-muted-foreground" : "font-medium text-destructive"}>{doc.paid ? "Pagato" : "Da pagare"}</p>
                  </div>
                </li>
              ))}
            </ul>
            {documents.filter((doc) => current.key === "saldo" || doc.kind === "Fattura").length === 0 ? empty : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
