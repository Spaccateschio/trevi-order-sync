import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useIdentity } from "@/hooks/use-identity";
import { getAdminScopeRecords } from "@/lib/admin-scope-records.functions";
import { resolvePeriod, romeToday, type SummarySearch } from "@/lib/admin-companies-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const WHEN = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" });
const STATES: Record<string, string> = { aperta: "Aperta", confermata: "Confermata", chiusa: "Chiusa", annullata: "Annullata", in_corso: "In corso", completata: "Completata" };

/** Only consultation: filters and pagination never invoke operational commands. */
export function AdminScopeRecords({ search, onSearch, kind }: { search: SummarySearch; onSearch: (next: SummarySearch) => void; kind: "liste" | "attivita" }) {
  const { data: identity } = useIdentity();
  const period = resolvePeriod(search, romeToday());
  const selected = identity?.memberships.find((row) => row.companyId === search.azienda && row.roles.includes("amministratore"))?.companyId;
  const read = useServerFn(getAdminScopeRecords);
  const records = useQuery({
    queryKey: ["admin-scope-records", identity?.userId, kind, selected ?? "tutte", period.from, period.to, search.cursore ?? "inizio"],
    enabled: !!identity?.memberships.some((row) => row.roles.includes("amministratore")),
    queryFn: () => read({ data: { kind, from: period.from, to: period.to, ...(selected ? { companyId: selected } : {}), ...(search.cursore ? { cursor: search.cursore } : {}) } }),
  });
  return <section aria-label={kind === "liste" ? "Liste e inventari" : "Chi ha fatto cosa"} className="space-y-2">
    <p className="text-xs text-muted-foreground">{kind === "liste" ? "Liste e inventari creati nel periodo, anche se ancora aperti." : "Solo azioni già registrate. Il nome compare se l’autore è stato salvato."}</p>
    {records.isPending ? <p role="status" className="text-sm text-muted-foreground">Caricamento delle registrazioni…</p> : records.isError ? <Card><CardContent className="p-3"><p role="alert" className="text-sm text-destructive">Non riesco a leggere le registrazioni.</p><Button variant="outline" size="sm" className="mt-2" onClick={() => void records.refetch()}>Riprova</Button></CardContent></Card> : <Card><CardContent className="p-0">
      {!records.data?.rows.length ? <p className="p-4 text-sm text-muted-foreground">{kind === "liste" ? "Nessuna lista o inventario nel periodo." : "Nessuna attività registrata nel periodo."}</p> : <ul className="divide-y divide-border">{records.data.rows.map((row) => <li key={`${row.source}:${row.id}`} className="space-y-1 p-3">
        <div className="flex items-start justify-between gap-2"><p className="min-w-0 break-words text-sm font-semibold">{row.title}</p>{row.status ? <Badge variant="secondary" className="shrink-0">{STATES[row.status] ?? row.status}</Badge> : null}</div>
        <p className="break-words text-xs font-medium text-primary">{row.companyName}</p>
        <p className="text-xs text-muted-foreground">{row.actor ? `${row.actor} · ` : ""}<time dateTime={row.date}>{WHEN.format(new Date(row.date))}</time></p>
        {row.note ? <p className="break-words text-xs text-muted-foreground">{row.note}</p> : null}
      </li>)}</ul>}
    </CardContent></Card>}
    <div className="flex flex-wrap justify-between gap-2">
      {search.cursore ? <Button variant="outline" size="sm" onClick={() => { const { cursore: _drop, ...rest } = search; onSearch(rest); }}>Torna alle più recenti</Button> : <span />}
      {records.data?.next ? <Button variant="outline" size="sm" onClick={() => { const next = records.data?.next; if (next) onSearch({ ...search, cursore: next }); }}>Successive</Button> : null}
    </div>
  </section>;
}