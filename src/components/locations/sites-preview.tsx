import { useMemo, useState } from "react";
import { AlertTriangle, Building2, Check, FileText, Link2, Store, Users } from "lucide-react";
import { toast } from "sonner";

import { LocationsTabsMockup, type Locale } from "@/components/locations/locations-tabs-mockup";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  daneaDelivery,
  linkedCompanyIds,
  memberSeesPrices,
  memberSites,
  type CompanyLink,
  type DaneaDestination,
  type PreviewMember,
} from "@/lib/sites-preview";
import { cn } from "@/lib/utils";

type Section = "lavoro" | "collaboratori" | "collega" | "danea";
type Company = { id: string; name: string; vat: string };
type Site = Locale & { companyId: string };

// Aziende dell'esempio indicate da Andrea; i locali e le persone sono inventati.
const COMPANIES: Company[] = [
  { id: "alder", name: "ALDER SRL", vat: "05580771003" },
  { id: "riposati-sas", name: "RIPOSATI GIOVANNI SAS", vat: "04367801000" },
  { id: "riposati-srl", name: "RIPOSATI GIOVANNI SRL", vat: "07278431007" },
];

const SITES: Site[] = [
  { id: "alder-bar", companyId: "alder", name: "Bar", address: "Via delle Muratte 11, Roma" },
  { id: "alder-cucina", companyId: "alder", name: "Cucina", address: "Via delle Muratte 11 (interno), Roma" },
  { id: "sas-negozio", companyId: "riposati-sas", name: "Negozio", address: "Via delle Muratte 8, Roma" },
  { id: "srl-ristorante", companyId: "riposati-srl", name: "Ristorante", address: "Via delle Muratte 11, Roma" },
];

const OWNER_ID = "owner";
const START_MEMBERS: PreviewMember[] = [
  { id: OWNER_ID, name: "Proprietario", email: "proprietario@esempio.it", admin: true, siteIds: [], priceCompanyIds: [] },
  { id: "giulia", name: "Giulia (collaboratrice)", email: "giulia@esempio.it", admin: false, siteIds: ["alder-bar"], priceCompanyIds: [] },
  { id: "marco", name: "Marco (collaboratore)", email: "marco@esempio.it", admin: false, siteIds: ["alder-cucina", "srl-ristorante"], priceCompanyIds: [] },
];

const START_LINKS: CompanyLink[] = [
  { companyId: "alder", status: "accettato" },
  { companyId: "riposati-srl", status: "in_attesa" },
];

// Destinazioni come sono scritte in Danea per il cliente d'esempio (codice 1372).
const DANEA_DESTINATIONS: DaneaDestination[] = [
  { id: "sede", name: "(Sede operativa)", address: "Via del Babuccio, 21", postcode: "00187", city: "Roma", province: "RM", headOffice: true },
  { id: "manthia", name: "AL MANTHIA", address: "Via Dei Giardini 35/B", postcode: "00187", city: "Roma", province: "RM", headOffice: false },
  { id: "lucchesi", name: "Albergo Trevi", address: "Via dei Lucchesi 29", postcode: "00187", city: "Roma", province: "RM", headOffice: false },
  { id: "sala", name: "Sala nuova", address: "Indirizzo di esempio 1", postcode: "00187", city: "Roma", province: "RM", headOffice: false },
];

type CustomerSite = { id: string; customerName: string; nickname: string; destinationId: string | null };
const START_CUSTOMER_SITES: CustomerSite[] = [
  { id: "c1", customerName: "Ristorante Manthia", nickname: "Manthia", destinationId: "manthia" },
  { id: "c2", customerName: "Hotel — colazioni", nickname: "Babuccio", destinationId: "sede" },
  { id: "c3", customerName: "Bistrot Lucchesi", nickname: "Lucchesi", destinationId: "lucchesi" },
  { id: "c4", customerName: "Sala eventi", nickname: "", destinationId: null },
];

const NONE = "nessuna";
const SECTIONS: { key: Section; label: string; side: string; icon: typeof Store }[] = [
  { key: "lavoro", label: "Lavoro per locale", side: "Cliente", icon: Store },
  { key: "collaboratori", label: "Collaboratori", side: "Cliente", icon: Users },
  { key: "collega", label: "Collega azienda", side: "Fornitore", icon: Link2 },
  { key: "danea", label: "Locali e Danea", side: "Fornitore", icon: FileText },
];

/** Anteprima isolata «Locali e più aziende»: tutto resta nello stato della pagina, nessun dato vero. */
export function SitesPreview() {
  const [section, setSection] = useState<Section>("lavoro");
  const [members, setMembers] = useState(START_MEMBERS);
  const [links, setLinks] = useState(START_LINKS);
  const [personId, setPersonId] = useState(OWNER_ID);
  const [companyId, setCompanyId] = useState("alder");
  const [toLink, setToLink] = useState("riposati-sas");
  const [customerSites, setCustomerSites] = useState(START_CUSTOMER_SITES);

  const person = members.find((m) => m.id === personId) ?? members[0];
  const ownerCompanies = linkedCompanyIds(links);
  // Il proprietario vede le aziende collegate e confermate; il collaboratore solo i locali assegnati.
  const sites = useMemo(() => {
    if (!person) return [];
    const reachable = SITES.filter((site) => ownerCompanies.includes(site.companyId));
    return memberSites(person, reachable);
  }, [person, ownerCompanies]);
  const companies = COMPANIES.filter((company) => sites.some((site) => site.companyId === company.id));
  const company = companies.find((c) => c.id === companyId) ?? companies[0] ?? null;
  const companySites = company ? sites.filter((site) => site.companyId === company.id) : [];
  const unlinked = COMPANIES.filter((c) => !links.some((link) => link.companyId === c.id));

  function patchMember(id: string, patch: Partial<PreviewMember>) {
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function patchCustomerSite(id: string, patch: Partial<CustomerSite>) {
    setCustomerSites((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">Anteprima — nessun salvataggio</Badge>
        <span className="text-xs text-muted-foreground">Aziende dell'esempio; locali, persone e quantità inventati</span>
      </div>

      <nav aria-label="Parti dell'anteprima" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        {SECTIONS.map((item) => {
          const selected = item.key === section;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              aria-current={selected ? "page" : undefined}
              onClick={() => setSection(item.key)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                selected ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card hover:bg-muted",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>
                <span className={cn("block text-[10px] uppercase tracking-wide", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>{item.side}</span>
                <span className="block font-medium">{item.label}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {section === "lavoro" ? (
        <section aria-label="Lavoro per locale" className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-medium text-muted-foreground">
              Stai guardando come
              <Select value={person?.id ?? OWNER_ID} onValueChange={setPersonId}>
                <SelectTrigger className="mt-1" aria-label="Persona"><SelectValue /></SelectTrigger>
                <SelectContent>{members.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <label className="block text-xs font-medium text-muted-foreground">
              Azienda
              <Select value={company?.id ?? ""} onValueChange={setCompanyId} disabled={companies.length === 0}>
                <SelectTrigger className="mt-1" aria-label="Azienda"><SelectValue placeholder="Nessuna azienda" /></SelectTrigger>
                <SelectContent>{companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </label>
          </div>
          {company && person ? (
            <>
              <p className="text-xs text-muted-foreground">
                {company.name} · P.IVA {company.vat} · {memberSeesPrices(person, company.id) ? "prezzi visibili" : "prezzi nascosti in questa azienda"}
                {person.admin ? "" : " · vede solo i locali assegnati"}
              </p>
              <LocationsTabsMockup
                key={`${person.id}:${company.id}:${companySites.map((s) => s.id).join(",")}:${memberSeesPrices(person, company.id)}`}
                startLocali={companySites}
                showPrices={memberSeesPrices(person, company.id)}
                canManage={person.admin}
              />
            </>
          ) : (
            <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
              Questa persona non ha ancora aziende o locali assegnati: non vede nulla finché l'amministratore non li assegna.
            </p>
          )}
        </section>
      ) : null}

      {section === "collaboratori" ? (
        <section aria-label="Collaboratori" className="space-y-3">
          <p className="text-sm text-muted-foreground">L'amministratore di ogni azienda assegna i locali al collaboratore e, nella stessa scheda, decide se in quella azienda vede i prezzi. L'amministratore vede sempre tutto.</p>
          <ul className="space-y-2">
            {members.filter((m) => !m.admin).map((m) => (
              <li key={m.id} className="space-y-3 rounded-lg border border-border bg-card p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{m.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{m.email} · {m.siteIds.length ? `${m.siteIds.length} locali` : "nessun locale"}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {COMPANIES.map((c) => (
                    <fieldset key={c.id} className="min-w-0 rounded-md border border-border p-2">
                      <legend className="max-w-full truncate px-1 text-xs font-medium text-muted-foreground">{c.name}</legend>
                      {SITES.filter((s) => s.companyId === c.id).map((s) => (
                        <label key={s.id} className="mt-1.5 flex items-center gap-2 text-sm">
                          <Checkbox
                            aria-label={`${s.name} di ${c.name} per ${m.name}`}
                            checked={m.siteIds.includes(s.id)}
                            onCheckedChange={(on) => patchMember(m.id, { siteIds: on === true ? [...m.siteIds, s.id] : m.siteIds.filter((id) => id !== s.id) })}
                          />
                          <span className="truncate">{s.name}</span>
                        </label>
                      ))}
                      <label className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2 text-xs font-medium">
                        Vede i prezzi
                        <Switch
                          aria-label={`Prezzi di ${c.name} visibili a ${m.name}`}
                          checked={m.priceCompanyIds.includes(c.id)}
                          disabled={!SITES.some((s) => s.companyId === c.id && m.siteIds.includes(s.id))}
                          onCheckedChange={(on) => patchMember(m.id, { priceCompanyIds: on ? [...m.priceCompanyIds, c.id] : m.priceCompanyIds.filter((id) => id !== c.id) })}
                        />
                      </label>
                    </fieldset>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {section === "collega" ? (
        <section aria-label="Collega azienda" className="space-y-3">
          <p className="text-sm text-muted-foreground">Dalla pagina Clienti il fornitore collega più partite IVA alla stessa email. L'email vede un'azienda solo dopo che quell'azienda ha confermato.</p>
          <div className="space-y-3 rounded-lg border border-border bg-card p-3">
            <label className="block text-xs font-medium text-muted-foreground">
              Email del proprietario
              <Input className="mt-1" readOnly value="proprietario@esempio.it" />
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <label className="block min-w-0 text-xs font-medium text-muted-foreground">
                Azienda da collegare
                <Select value={unlinked.some((c) => c.id === toLink) ? toLink : (unlinked[0]?.id ?? "")} onValueChange={setToLink} disabled={unlinked.length === 0}>
                  <SelectTrigger className="mt-1" aria-label="Azienda da collegare"><SelectValue placeholder="Tutte già collegate" /></SelectTrigger>
                  <SelectContent>{unlinked.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.vat}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <Button
                type="button"
                disabled={unlinked.length === 0}
                onClick={() => {
                  const target = unlinked.find((c) => c.id === toLink) ?? unlinked[0];
                  if (!target) return;
                  setLinks((list) => [...list, { companyId: target.id, status: "in_attesa" }]);
                  toast.success(`${target.name} collegata nella demo: aspetta la conferma`);
                }}
              >
                <Link2 aria-hidden="true" />Collega azienda
              </Button>
            </div>
          </div>
          <ul className="space-y-2">
            {links.map((link) => {
              const c = COMPANIES.find((x) => x.id === link.companyId);
              if (!c) return null;
              const accepted = link.status === "accettato";
              return (
                <li key={link.companyId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-semibold"><Building2 className="size-4 shrink-0" aria-hidden="true" />{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">P.IVA {c.vat} · {accepted ? "Collegata: visibile al proprietario" : "In attesa della conferma dell'azienda"}</p>
                  </div>
                  {accepted ? (
                    <Badge variant="secondary"><Check className="mr-1 size-3.5" aria-hidden="true" />Collegata</Badge>
                  ) : (
                    <Button type="button" size="sm" variant="outline" onClick={() => setLinks((list) => list.map((l) => (l.companyId === link.companyId ? { ...l, status: "accettato" } : l)))}>
                      Simula conferma
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {section === "danea" ? (
        <section aria-label="Locali e Danea" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Cliente d'esempio con codice 1372. Il fornitore dà un soprannome a ogni locale (lo vede solo lui) e lo abbina a una destinazione letta da Danea. Lo scarico copia nome e indirizzo così come sono scritti in Danea.
          </p>
          <ul className="space-y-2">
            {customerSites.map((site) => {
              const outcome = daneaDelivery(site.destinationId, DANEA_DESTINATIONS);
              return (
                <li key={site.id} className={cn("space-y-2 rounded-lg border bg-card p-3", outcome.status === "da_abbinare" ? "border-destructive" : "border-border")}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Nome del cliente</p>
                      <p className="truncate text-sm font-semibold">{site.customerName}</p>
                    </div>
                    {outcome.status === "da_abbinare" ? (
                      <Badge variant="destructive"><AlertTriangle className="mr-1 size-3.5" aria-hidden="true" />Locale da abbinare</Badge>
                    ) : (
                      <Badge variant="secondary"><Check className="mr-1 size-3.5" aria-hidden="true" />Abbinato</Badge>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-muted-foreground">
                      Soprannome del fornitore
                      <Input className="mt-1" aria-label={`Soprannome di ${site.customerName}`} placeholder="Solo per te" value={site.nickname} onChange={(event) => patchCustomerSite(site.id, { nickname: event.target.value })} />
                    </label>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Destinazione in Danea
                      <Select value={site.destinationId ?? NONE} onValueChange={(value) => patchCustomerSite(site.id, { destinationId: value === NONE ? null : value })}>
                        <SelectTrigger className="mt-1" aria-label={`Destinazione Danea di ${site.customerName}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>Nessuna</SelectItem>
                          {DANEA_DESTINATIONS.map((d) => <SelectItem key={d.id} value={d.id}>{d.name} — {d.address}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </label>
                  </div>
                  {outcome.status === "da_abbinare" ? (
                    <p className="text-xs font-medium text-destructive">L'ordine di questo locale resta fuori dallo scarico finché non lo abbini.</p>
                  ) : (
                    <pre aria-label={`Documento Danea per ${site.customerName}`} className="overflow-x-auto rounded-md bg-muted p-2 text-[11px] leading-relaxed">
                      {[
                        "<Document>",
                        "  <CustomerCode>1372</CustomerCode>",
                        ...(outcome.status === "destinazione"
                          ? Object.entries(outcome.fields).map(([tag, value]) => `  <${tag}>${value}</${tag}>`)
                          : ["  (sede operativa: nessun campo Delivery)"]),
                        "  <Rows>…</Rows>",
                        "</Document>",
                      ].join("\n")}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">Un ordine per locale, un documento Danea per locale: gli ordini di locali diversi non vengono mai uniti.</p>
        </section>
      ) : null}
    </div>
  );
}
