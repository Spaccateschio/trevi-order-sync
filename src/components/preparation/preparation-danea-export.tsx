import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileDown, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { createDaneaFile, getDaneaFilePreview } from "@/lib/preparation.functions";
import { DANEA_STAMP, daneaDownloadedLabel } from "@/lib/danea-manual-export";
import { cn } from "@/lib/utils";

/** Timbro dell'ordine a metà preparazione: un avviso in una riga sua, non copre i dati e non blocca nulla. */
export function PreparationStamp({ className }: { className?: string }) {
  return (
    <span
      data-testid="prep-stamp"
      className={cn(
        "inline-block max-w-full -rotate-2 rounded-sm border-2 border-dashed border-warning bg-warning/15 px-1.5 py-0.5 text-[11px] font-black uppercase leading-tight tracking-widest text-warning-foreground sm:text-xs",
        className,
      )}
    >
      {DANEA_STAMP}
    </span>
  );
}

/** Scarica il file nel dispositivo: creato nel browser dal testo ricevuto, mai salvato altrove. */
function saveFile(name: string, xml: string) {
  const url = URL.createObjectURL(new Blob([xml], { type: "application/xml;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Riepilogo prima di «Esporta file Danea»: un foglio dal basso, una riga per ordine,
 * un solo comando. Nessun prezzo e nessun totale: i prezzi stanno solo nel file.
 */
export function PreparationDaneaExportSheet({
  orderIds,
  open,
  onClose,
  onExported,
}: {
  orderIds: string[];
  open: boolean;
  onClose: () => void;
  onExported: (exportedIds: string[]) => void;
}) {
  const readPreview = useServerFn(getDaneaFilePreview);
  const create = useServerFn(createDaneaFile);
  const preview = useQuery({
    queryKey: ["preparation-danea-file", ...orderIds],
    enabled: open && orderIds.length > 0,
    queryFn: () => readPreview({ data: { orderIds } }),
    staleTime: 0,
    gcTime: 0,
  });
  const rows = preview.data?.rows ?? [];
  const valid = rows.filter((r) => !r.reasons.length);
  const redownloads = valid.filter((r) => r.downloadedAt).length;
  const exportFile = useMutation({
    mutationFn: () => create({ data: { orderIds } }),
    onSuccess: (result) => {
      if (!result.xml || !result.fileName) {
        toast.error("Nessun ordine può entrare nel file: controlla i motivi nel riepilogo.");
        void preview.refetch();
        return;
      }
      saveFile(result.fileName, result.xml);
      toast.success(
        `File ${result.fileName} creato: ${result.exportedIds.length} ${result.exportedIds.length === 1 ? "ordine" : "ordini"}.`,
      );
      onExported(result.exportedIds);
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next && !exportFile.isPending) onClose(); }}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[88dvh] w-full max-w-[420px] flex-col gap-3 rounded-t-xl p-4"
      >
        <SheetHeader className="shrink-0 space-y-0 pr-8 text-left">
          <SheetTitle>Esporta file Danea</SheetTitle>
          <SheetDescription className="text-xs text-foreground">
            Un solo file .DefXml con gli ordini scelti, da importare in Danea.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {preview.isPending ? (
            <p role="status" className="py-6 text-sm text-muted-foreground">
              Preparo il riepilogo…
            </p>
          ) : preview.isError ? (
            <div role="alert" className="space-y-2 py-4">
              <p className="text-sm text-destructive">{preview.error.message}</p>
              <Button variant="outline" size="sm" onClick={() => void preview.refetch()}>
                <RefreshCw className="size-4" />
                Riprova
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border" aria-label="Ordini nel file">
              {rows.map((r) => (
                <li key={r.orderId} className="space-y-1 py-2 text-sm" data-testid="danea-file-row">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 break-words font-semibold">{r.customer}</p>
                    <p className="shrink-0 text-xs text-muted-foreground">
                      {r.reasons.length ? "fuori dal file" : `${r.rows} ${r.rows === 1 ? "riga" : "righe"}`}
                    </p>
                  </div>
                  <p className="break-words text-xs text-muted-foreground">
                    {r.number}
                    {r.daneaNumber !== null ? ` · N. Danea ${r.daneaNumber}` : " · N. Danea al primo scarico"}
                  </p>
                  {r.incomplete && <PreparationStamp />}
                  {r.downloadedAt && (
                    <p className="break-words text-xs font-medium text-warning-foreground">
                      già scaricato il {daneaDownloadedLabel(r.downloadedAt)}
                      {r.downloadKind === "automatico"
                        ? " · da Danea"
                        : r.downloadedBy
                          ? ` · ${r.downloadedBy}`
                          : ""}
                    </p>
                  )}
                  {r.reasons.map((reason) => (
                    <p key={reason} className="break-words text-xs text-destructive">
                      non entra nel file: {reason}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
        {redownloads > 0 && (
          <p className="shrink-0 break-words text-xs text-muted-foreground">
            {redownloads === 1 ? "Un ordine è già stato scaricato" : `${redownloads} ordini sono già stati scaricati`}: esce
            con lo stesso numero Danea. Se in Danea c'è già, eliminalo lì prima di importare.
          </p>
        )}
        <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] gap-2">
          <Button variant="outline" className="h-11" disabled={exportFile.isPending} onClick={onClose}>
            Annulla
          </Button>
          <Button
            className="h-11 min-w-0"
            disabled={preview.isPending || preview.isError || !valid.length || exportFile.isPending}
            onClick={() => exportFile.mutate()}
          >
            <FileDown className="size-4" />
            <span className="truncate">
              {exportFile.isPending
                ? "Creo il file…"
                : redownloads > 0
                  ? "Conferma ed esporta"
                  : valid.length
                    ? `Esporta ${valid.length} ${valid.length === 1 ? "ordine" : "ordini"}`
                    : "Esporta"}
            </span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
