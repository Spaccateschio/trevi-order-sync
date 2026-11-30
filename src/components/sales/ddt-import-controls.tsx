import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pullIncassiDdt, type DdtImportSummary } from "@/lib/incassi-ddt-import.functions";
import { resolveDdtPeriod, validateCustomDdtPeriod, type DdtPeriodKey } from "@/lib/incassi/ddt-import";

const periods: { value: DdtPeriodKey; label: string }[] = [
  { value: "oggi", label: "Oggi" },
  { value: "ieri", label: "Ieri" },
  { value: "settimana_corrente", label: "Settimana corrente" },
  { value: "settimana_scorsa", label: "Settimana scorsa" },
  { value: "ultimi_7_giorni", label: "Ultimi 7 giorni" },
  { value: "personalizzato", label: "Personalizzato" },
];

export function DdtImportControls() {
  const cache = useQueryClient();
  const pull = useServerFn(pullIncassiDdt);
  const [period, setPeriod] = useState<DdtPeriodKey>("oggi");
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  const [summary, setSummary] = useState<DdtImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (period === "personalizzato") {
        const invalid = validateCustomDdtPeriod(dal, al);
        if (invalid) throw new Error(invalid);
        return pull({ data: { dal, al } });
      }
      return pull({ data: resolveDdtPeriod(period) });
    },
    onSuccess: async (result) => {
      if (!result.ok) {
        setSummary(null);
        setError(result.message);
        return;
      }
      setError(null);
      setSummary(result.summary);
      await cache.invalidateQueries({ queryKey: ["incassi-pending-documents"] });
    },
    onError: (cause: Error) => {
      setSummary(null);
      setError(cause.message || "Prelievo non riuscito: riprova tra poco");
    },
  });

  const choosePeriod = (value: DdtPeriodKey) => {
    setPeriod(value);
    setSummary(null);
    setError(null);
  };

  return <section className="space-y-3 rounded-lg border border-dashed border-border p-3" aria-label="Preleva DDT da Trevi Incassi">
    <div className="flex flex-col gap-2 sm:flex-row">
      <Select value={period} onValueChange={(value) => choosePeriod(value as DdtPeriodKey)}>
        <SelectTrigger className="w-full sm:w-[230px]" aria-label="Periodo da prelevare"><SelectValue /></SelectTrigger>
        <SelectContent>{periods.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
      </Select>
      <Button type="button" className="w-full sm:w-auto" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
        {mutation.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
        {mutation.isPending ? "Prelievo in corso…" : "Preleva da Trevi Incassi"}
      </Button>
    </div>
    {period === "personalizzato" ? <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
      <label className="space-y-1 text-xs font-medium">Dal<Input type="date" value={dal} max={al || undefined} onChange={(event) => setDal(event.target.value)} /></label>
      <label className="space-y-1 text-xs font-medium">Al<Input type="date" value={al} min={dal || undefined} onChange={(event) => setAl(event.target.value)} /></label>
    </div> : null}
    {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
    {summary ? <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm font-medium">
      Trovati {summary.found} · nuovi {summary.created} · già presenti {summary.already} · clienti non collegati {summary.unlinked}
    </p> : null}
  </section>;
}
