import { useState } from "react";
import { MapPin } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { destinationCount, destinationCountLabel, exampleDestinationsFor } from "@/lib/sites-preview";

/** Indicatore «N destinazioni» vicino al nome del cliente: compare solo sul cliente d'esempio. `compact` (tabella) lo mette sotto il nome senza icona, perché la colonna è stretta. */
export function DestinationCountBadge({ customerId, compact = false }: { customerId: string; compact?: boolean }) {
  const destinations = exampleDestinationsFor(customerId);
  if (destinations.length === 0) return null;
  return (
    <Badge variant="secondary" className="shrink-0 gap-1 px-1.5 py-0 text-[10px] font-medium">
      {compact ? null : <MapPin className="size-3" aria-hidden="true" />}
      {destinationCountLabel(destinationCount(destinations))}
    </Badge>
  );
}

/**
 * Anteprima «Destinazioni merce» nella scheda del cliente d'esempio: i soprannomi restano nello stato
 * del componente, nessuna lettura o scrittura. La sezione vera «Destinazioni» resta separata e invariata.
 */
export function CustomerDestinationsPreview({ customerId }: { customerId: string }) {
  const destinations = exampleDestinationsFor(customerId);
  const [nicknames, setNicknames] = useState<Record<string, string>>({});
  if (destinations.length === 0) return null;
  return (
    <section aria-label="Destinazioni merce" className="mt-4 space-y-2 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">Destinazioni merce</h3>
        <Badge variant="secondary">{destinationCountLabel(destinationCount(destinations))}</Badge>
        <Badge variant="outline">Anteprima — nessun salvataggio</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        Destinazioni = luoghi di consegna della stessa azienda; Associa aziende = più aziende sotto un solo accesso.
      </p>
      <ul className="space-y-2">
        {destinations.map((destination) => (
          <li key={destination.id} className="grid gap-2 rounded-lg border border-border bg-card p-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto] sm:items-center">
            <label className="block text-[11px] font-medium text-muted-foreground">
              Soprannome
              <Input
                className="mt-0.5 h-8 text-sm"
                aria-label={`Soprannome di ${destination.name}`}
                value={nicknames[destination.id] ?? destination.nickname}
                onChange={(event) => setNicknames((current) => ({ ...current, [destination.id]: event.target.value }))}
              />
            </label>
            <div className="min-w-0 text-xs">
              <p className="truncate font-medium">
                {destination.name}
                {destination.main ? <span className="ml-1 font-normal text-muted-foreground">· principale</span> : null}
              </p>
              <p className="truncate text-muted-foreground">
                {destination.address}, {destination.postcode} {destination.city} ({destination.province})
              </p>
              {destination.headOffice ? <p className="text-muted-foreground">In Danea: nessun campo di consegna</p> : null}
            </div>
            <Badge variant={destination.matched ? "secondary" : "destructive"} className="justify-self-start sm:justify-self-end">
              Abbinata a Danea: {destination.matched ? "sì" : "no"}
            </Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
