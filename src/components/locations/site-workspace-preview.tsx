import { useState } from "react";
import { ArrowLeft, Building2, ClipboardList, EyeOff, FileText, PackageCheck, Receipt, ShoppingBasket, ShoppingCart, Store, Truck, Users, type LucideIcon } from "lucide-react";

import { LocationsTabsMockup } from "@/components/locations/locations-tabs-mockup";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  OVERVIEW_DOCUMENTS,
  OVERVIEW_ORDERS,
  OVERVIEW_PURCHASES,
  overviewTotals,
  pricesVisibleInSite,
  type OverviewCompany,
  type OverviewSite,
} from "@/lib/admin-overview-preview";
import type { PreviewMember } from "@/lib/sites-preview";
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
  member: PreviewMember;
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
          <LocationsTabsMockup
            key={`${site.id}-${current.key}`}
            startLocali={[{ id: site.id, name: site.name, address: site.address }]}
            showPrices={prices}
            canManage={false}
            fixedArea={current.key}
            singleSite
          />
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
