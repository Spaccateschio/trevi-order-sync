import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useState } from "react";

import { Hint } from "@/components/platform/image-library-shared";
import { whenLabel } from "@/components/platform/preview/market-live";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { describeAuditEvent, readableTechnicalName } from "@/lib/platform-audit-labels";
import { listPlatformCompanies, listPlatformEvents, listPlatformUsers } from "@/lib/platform.functions";

export const Route = createFileRoute("/piattaforma/registro")({
  head: () => ({
    meta: [
      { title: "Registro eventi — Amministrazione piattaforma" },
      {
        name: "description",
        content: "Registro delle azioni compiute nell'area di amministrazione della piattaforma.",
      },
      { property: "og:title", content: "Registro eventi — Amministrazione piattaforma" },
      {
        property: "og:description",
        content: "Registro delle azioni compiute nell'area di amministrazione della piattaforma.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlatformEvents,
});

function PlatformEvents() {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<string>("tutti");
  const { data: events, isLoading } = useQuery({
    queryKey: ["platform-events"],
    queryFn: () => listPlatformEvents(),
  });
  // Names are optional: without them the sentence falls back to «Una persona» / «un'azienda».
  const users = useQuery({ queryKey: ["platform-users"], queryFn: () => listPlatformUsers(), retry: false });
  const companies = useQuery({ queryKey: ["platform-companies"], queryFn: () => listPlatformCompanies(), retry: false });

  if (isLoading || !events) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Caricamento" />
      </div>
    );
  }

  const userName = new Map((users.data ?? []).map((user) => [user.id, user.name]));
  const companyName = new Map((companies.data ?? []).map((company) => [company.id, company.name]));
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const now = new Date();
  const rows = events.map((event) => {
    const details =
      event.details !== null && typeof event.details === "object" && !Array.isArray(event.details)
        ? (event.details as Record<string, unknown>)
        : {};
    return {
      event,
      described: describeAuditEvent(event, {
        actor: event.actor_user_id ? (userName.get(event.actor_user_id) ?? null) : null,
        person: userName.get(text(details["user_id"])) ?? null,
        company: companyName.get(text(details["company_id"])) ?? null,
      }),
    };
  });
  const sections = [...new Set(events.map((e) => e.section))];
  const q = query.toLowerCase();
  const filtered = rows.filter(
    ({ event, described }) =>
      (section === "tutti" || event.section === section) &&
      (described.text.toLowerCase().includes(q) || (described.reason ?? "").toLowerCase().includes(q)),
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)_12rem] sm:items-center">
        <h1 className="font-display text-xl font-semibold">Registro</h1>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca nel registro…"
          aria-label="Cerca nel registro"
          className="h-9"
        />
        <Select value={section} onValueChange={setSection}>
          <SelectTrigger className="h-9" aria-label="Filtra per sezione">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="tutti">Tutte le sezioni</SelectItem>
            {sections.map((s) => (
              <SelectItem key={s} value={s}>
                {readableTechnicalName(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Hint label="A cosa serve il Registro">
        <p>
          Mostra chi ha fatto cosa nell'area amministratore: immagini salvate nella galleria, modifiche al team,
          richieste di vendita approvate o rifiutate, aperture delle analisi. Serve per controllare e ricostruire
          un'azione; non si può modificare né cancellare.
        </p>
        <p>Sono visibili le ultime 200 azioni.</p>
      </Hint>
      {filtered.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border bg-card shadow-sm">
          {filtered.map(({ event, described }) => (
            <li key={event.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 px-3 py-1.5">
              <span className="min-w-0">
                <span className="block break-words text-sm">{described.text}</span>
                {described.reason && (
                  <span className="block text-xs text-muted-foreground">Motivo: {described.reason}</span>
                )}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {whenLabel(event.created_at, now)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Nessun evento trovato con questi filtri.
        </p>
      )}
    </div>
  );
}
