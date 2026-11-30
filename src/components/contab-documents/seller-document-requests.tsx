import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { closeDocumentRequest, listSellerDocumentRequests } from "@/lib/contab-documents.functions";

/** Richieste aperte dei clienti per documenti non ancora caricati in Incassi; nascosto se non ce ne sono. */
export function SellerDocumentRequests() {
  const list = useServerFn(listSellerDocumentRequests);
  const close = useServerFn(closeDocumentRequest);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["seller-doc-requests"], queryFn: () => list() });
  const m = useMutation({
    mutationFn: (id: string) => close({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["seller-doc-requests"] }),
  });
  const rows = q.data ?? [];
  if (rows.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><FileText className="h-4 w-4" />Documenti richiesti</CardTitle></CardHeader>
      <CardContent className="divide-y p-0">
        {rows.map((r) => (
          <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{r.customerName}</p>
              <p className="truncate text-muted-foreground">{r.documento ?? "Documento"} · richiesto il {new Date(r.createdAt).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })}</p>
            </div>
            <Button size="sm" variant="outline" className="shrink-0" disabled={m.isPending} onClick={() => m.mutate(r.id)}>Segna evasa</Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
