import { useQuery } from "@tanstack/react-query";

import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { emptyDaneaSendNote } from "@/lib/danea-sheet";
import type { SheetAnalysis } from "@/lib/danea-sheet-import.server";
import { dateTime } from "@/lib/product-grid";

/** Nota discreta: l'ultimo invio «solo modifiche» della postazione Danea era vuoto. */
export function DaneaEmptySendNote({ companyId }: { companyId: string | null }) {
  const runs = useQuery({
    queryKey: ["danea-ultimi-invii", companyId],
    enabled: Boolean(companyId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("danea_sync_runs")
        .select("source, mode, outcome, received_count, started_at")
        .eq("company_id", companyId!)
        .eq("source", "postazione")
        .eq("outcome", "completato")
        .order("started_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const note = emptyDaneaSendNote(runs.data ?? []);
  if (!note) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="danea-empty-send-note">
      Ultimo invio da Danea: {dateTime(note.emptyAt)}, 0 prodotti ricevuti.{" "}
      {note.lastWithProductsAt
        ? `Ultimo invio con prodotti: ${dateTime(note.lastWithProductsAt)}.`
        : "Nessun invio recente con prodotti."}
    </p>
  );
}

function CodeList({ title, items }: { title: string; items: { code: string; description: string | null }[] }) {
  if (!items.length) return null;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-muted-foreground">{title}</summary>
      <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto pl-3">
        {items.map((item) => (
          <li key={item.code}>
            <span className="font-medium">{item.code}</span> {item.description ?? ""}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Anteprima dell'elenco Prodotti Danea (.ods/.xlsx/.csv) prima della conferma. */
export function SheetPreview({
  analysis,
  applyRemovals,
  onApplyRemovalsChange,
}: {
  analysis: SheetAnalysis;
  applyRemovals: boolean;
  onApplyRemovalsChange: (value: boolean) => void;
}) {
  const row = (label: string, value: number) => (
    <p>
      <span className="text-muted-foreground">{label}: </span>
      {value}
    </p>
  );
  const toRemove = analysis.unpublishInFile.length + analysis.missing.length;
  return (
    <div className="mt-3 space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
      {row("Prodotti nel file", analysis.received)}
      {row("Nuovi", analysis.toCreate)}
      <CodeList title="Vedi i nuovi" items={analysis.newCodes} />
      {row("Aggiornati", analysis.toUpdate)}
      {row("Invariati", analysis.unchanged)}
      {row("Da togliere dal catalogo", toRemove)}
      {toRemove ? (
        <p className="text-xs text-muted-foreground">
          {analysis.unpublishInFile.length} con E-commerce diverso da «Sì» nel file, {analysis.missing.length} non
          presenti nel file.
        </p>
      ) : null}
      <CodeList title="Vedi quelli con E-commerce diverso da «Sì»" items={analysis.unpublishInFile} />
      {analysis.notInEcommerce ? (
        <p className="text-xs text-muted-foreground">
          {analysis.notInEcommerce} righe senza E-commerce «Sì» e mai arrivate in Hub: non vengono create.
        </p>
      ) : null}

      {analysis.errorCount ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-2">
          <p className="text-xs font-medium text-destructive">
            {analysis.errorCount === 1 ? "Una riga da correggere" : `${analysis.errorCount} righe da correggere`}:
            finché ci sono errori non viene salvato nulla.
          </p>
          <ul className="ml-4 mt-1 list-disc text-xs text-destructive">
            {analysis.errors.map((issue, index) => (
              <li key={index}>{issue.reason}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-1 border-t border-border pt-2">
          <label className="flex items-start gap-2">
            <Checkbox
              className="mt-0.5"
              checked={applyRemovals}
              disabled={!analysis.missing.length}
              onCheckedChange={(checked) => onApplyRemovalsChange(checked === true)}
            />
            <span>
              Togli dal catalogo i prodotti non presenti nel file ({analysis.missing.length})
            </span>
          </label>
          {analysis.partial ? (
            <p className="text-xs font-medium text-destructive">
              File parziale: contiene {analysis.publishedInFile} dei {analysis.publishedNow} prodotti oggi pubblicati.
              La rimozione è spenta: accendila solo se il file è l'elenco completo.
            </p>
          ) : null}
          <CodeList title="Vedi i prodotti non presenti nel file" items={analysis.missing} />
          <p className="text-xs text-muted-foreground">
            Nessun prodotto viene cancellato: quelli tolti diventano «non pubblicati» e tornano al prossimo invio.
            Prezzi, listini e fornitori non cambiano con questo file.
          </p>
        </div>
      )}
    </div>
  );
}
