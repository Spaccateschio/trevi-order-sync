import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { getDocumentsFreshness, refreshCompanyDocuments } from "@/lib/admin-companies-summary.functions";
import { canAskAgain, failedLabel, freshnessLabel, refreshMessage, type DocumentsFreshness as Freshness } from "@/lib/documents-freshness";
import { cn } from "@/lib/utils";

/** Chiavi delle letture che mostrano documenti: dopo un aggiornamento con documenti nuovi vengono rilette. */
const DOCUMENT_QUERY_KEYS = [["admin-companies-summary"], ["my-contabilita"], ["customer-delivery-documents"], ["home-week-charts"]] as const;

/**
 * Etichetta sempre visibile «Aggiornato alle HH:MM» con rotella. La rotella (e, con autoRefresh, l'ingresso nella pagina)
 * fa una sola richiesta, limitata a una ogni 5 minuti per azienda; se fallisce restano i dati salvati con l'avviso.
 */
export function DocumentsFreshness({ companyIds, autoRefresh = false, className }: { companyIds: readonly string[]; autoRefresh?: boolean; className?: string }) {
  const ids = [...companyIds].sort();
  const key = ids.join(",");
  const queryClient = useQueryClient();
  const fetchFreshness = useServerFn(getDocumentsFreshness);
  const refresh = useServerFn(refreshCompanyDocuments);
  const queryKey = ["documents-freshness", key] as const;
  const freshness = useQuery({ queryKey, enabled: ids.length > 0, queryFn: () => fetchFreshness({ data: { companyIds: ids } }), staleTime: 60_000 });
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(null);

  const mutation = useMutation({
    mutationFn: () => refresh({ data: { companyIds: ids } }),
    onSuccess: async (result) => {
      queryClient.setQueryData<Freshness>(queryKey, result.freshness);
      setNote({ text: refreshMessage(result), failed: result.status === "non_riuscito" });
      if (result.status === "aggiornato") await Promise.all(DOCUMENT_QUERY_KEYS.map((k) => queryClient.invalidateQueries({ queryKey: k })));
    },
    onError: () => setNote({ text: failedLabel(freshness.data), failed: true }),
  });

  // Ingresso nella pagina: una sola richiesta per insieme di aziende, e solo se l'ultimo tentativo è più vecchio di 5 minuti.
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!autoRefresh || !freshness.isSuccess || asked.current === key) return;
    asked.current = key;
    if (canAskAgain(freshness.data.lastAttemptAt)) mutation.mutate();
  }, [autoRefresh, freshness.isSuccess, key]);
  useEffect(() => setNote(null), [key]);

  if (!ids.length) return null;
  const label = note?.failed ? note.text : freshness.isLoading ? "Controllo aggiornamento…" : freshness.isError ? "Ora dell'aggiornamento non disponibile" : freshnessLabel(freshness.data);

  function onClick() {
    // Limite anche sulla rotella: entro 5 minuti dall'ultimo tentativo non parte nessuna richiesta.
    if (!canAskAgain(freshness.data?.lastAttemptAt)) {
      setNote({ text: "Già aggiornato", failed: false });
      return;
    }
    mutation.mutate();
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground", className)} role="status" aria-live="polite">
      <span className={cn("min-w-0 truncate", note?.failed && "font-medium text-destructive")}>{label}</span>
      {note && !note.failed ? <span className="shrink-0 font-medium text-foreground">· {note.text}</span> : null}
      <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={onClick} disabled={mutation.isPending} aria-label="Aggiorna documenti" title="Aggiorna documenti">
        <RefreshCw className={cn("h-3.5 w-3.5", mutation.isPending && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
      </Button>
    </div>
  );
}
