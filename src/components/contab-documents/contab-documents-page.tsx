import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, FileDown, FileText, Receipt, Send, Wallet } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getContabDocumentPdf, getMyContabilita, getMyDocumentRequest, requestContabDocument } from "@/lib/contab-documents.functions";
import { PDF_NOT_UPLOADED, pdfInitialState } from "@/lib/incassi/contabilita-pdf";
import {
  byDestination, customerTotal, docStatus, inPeriod, isInvoice, isOpen, isSummaryInvoice, paymentsFor, shortDate,
  type ContabDoc, type Period,
} from "@/lib/incassi/contabilita-view";

export type ContabView = { vista: "documenti" | "fatture" | "pagamenti" | "saldo"; doc?: string | undefined };

const euro = (n: number | null | undefined) => (typeof n === "number" ? n.toLocaleString("it-IT", { style: "currency", currency: "EUR" }) : "—");
const PERIODS: { key: Period; label: string }[] = [
  { key: "tutti", label: "Tutto lo storico" }, { key: "mese", label: "Mese corrente" }, { key: "mese_scorso", label: "Mese scorso" },
  { key: "anno", label: "Anno" }, { key: "altro", label: "Altro" },
];
const docLabel = (d: ContabDoc) =>
  d.sottotipo === "nota_credito" ? `Nota di credito ${d.numero ?? ""}` : d.tipo === "I" ? `Fatt. ${d.numero ?? ""}` : `DDT ${d.numero ?? ""}`;

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`shrink-0 rounded-full border px-3 py-1 text-xs ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground"}`}>{children}</button>;
}

function Updating() {
  return <Card><CardContent className="p-4 text-sm text-muted-foreground">Dati in aggiornamento</CardContent></Card>;
}

function RequestDocumentBox({ documentoId }: { documentoId: string }) {
  const readRequest = useServerFn(getMyDocumentRequest);
  const sendRequest = useServerFn(requestContabDocument);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["my-doc-request", documentoId], queryFn: () => readRequest({ data: { documentoId } }) });
  const m = useMutation({
    mutationFn: () => sendRequest({ data: { documentoId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-doc-request", documentoId] }),
  });
  const sentAt = q.data?.open ? q.data.createdAt : m.data?.ok ? m.data.createdAt : null;
  return <Card><CardContent className="space-y-2 p-4">
    <p className="font-medium">{PDF_NOT_UPLOADED}</p>
    {sentAt ? <p className="text-sm text-muted-foreground">Richiesta già inviata il {dayMonth(sentAt)}</p>
      : <Button className="w-full" disabled={q.isLoading || m.isPending} onClick={() => m.mutate()}>
          <Send className="mr-2 h-4 w-4" />{m.isPending ? "Invio richiesta…" : "Richiedi il documento"}
        </Button>}
    {m.data && !m.data.ok ? <p role="alert" className="text-sm text-destructive">{m.data.message}</p> : null}
    {m.isError ? <p role="alert" className="text-sm text-destructive">Riprova tra poco</p> : null}
  </CardContent></Card>;
}

function dayMonth(iso: string) {
  return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", timeZone: "Europe/Rome" });
}

function DocumentPdfButton({ documentoId, haPdf }: { documentoId: string; haPdf?: boolean | null | undefined }) {
  const requestPdf = useServerFn(getContabDocumentPdf);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(pdfInitialState(haPdf) === "missing");

  if (missing) return <RequestDocumentBox documentoId={documentoId} />;

  const openPdf = async () => {
    setPending(true);
    setError(null);
    const popup = window.open("", "_blank");
    if (popup) popup.opener = null;
    try {
      const result = await requestPdf({ data: { documentoId } });
      if (!result.ok) {
        popup?.close();
        if (result.notUploaded) setMissing(true);
        else setError(result.message);
        return;
      }
      if (popup) popup.location.replace(result.url);
      else window.location.assign(result.url);
    } catch {
      popup?.close();
      setError("Riprova tra poco");
    } finally {
      setPending(false);
    }
  };

  return <div className="space-y-2">
    <Button variant="outline" className="w-full" disabled={pending} onClick={() => void openPdf()}>
      <FileDown className="mr-2 h-4 w-4" />{pending ? "Apertura PDF…" : "Scarica PDF"}
    </Button>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}

function ExtractPdfButton() {
  return <Button variant="outline" className="w-full" disabled><FileDown className="mr-2 h-4 w-4" />Scarica estratto PDF — Estratto PDF non ancora disponibile</Button>;
}

export function ContabDocumentsPage({ view, go }: { view: ContabView; go: (v: ContabView) => void }) {
  const fetchData = useServerFn(getMyContabilita);
  const q = useQuery({ queryKey: ["my-contabilita"], queryFn: () => fetchData() });
  const [period, setPeriod] = useState<Period>("tutti");
  const [dest, setDest] = useState<string>("tutte");
  const data = q.data;
  const docs = data?.documenti ?? [];
  const pays = data?.pagamenti ?? [];
  const dests = useMemo(() => [...new Map(docs.filter((d) => d.destinazione).map((d) => [d.destinazione!.id, d.destinazione!.nome])).entries()], [docs]);
  const today = new Date();
  const filtered = docs.filter((d) => inPeriod(d.data, period, today) && (dest === "tutte" || d.destinazione?.id === dest));

  if (q.isLoading) return <p className="text-sm text-muted-foreground">Caricamento…</p>;
  if (q.isError || !data?.available) return <Updating />;

  const total = customerTotal(data.saldi);
  const open = docs.filter(isOpen);

  if (view.doc) {
    const d = docs.find((x) => x.documento_id === view.doc);
    if (!d) return <Updating />;
    const dp = paymentsFor(d.documento_id, pays);
    return (
      <div className="space-y-3">
        <Card><CardContent className="space-y-1 p-4">
          <p className="text-lg font-semibold">{docLabel(d)}{d.data ? ` del ${shortDate(d.data)}` : ""}</p>
          {d.destinazione ? <p className="text-sm text-muted-foreground">{d.destinazione.nome}{d.destinazione.indirizzo ? ` · ${d.destinazione.indirizzo}` : ""}</p> : null}
          <p className="text-sm">{docStatus(d, pays)}</p>
        </CardContent></Card>
        <Card><CardContent className="divide-y p-0 text-sm">
          {([["Importo", d.totale], ...((d.abbuono ?? 0) > 0 ? [["Abbuono", -(d.abbuono ?? 0)]] : []), ...((d.rettifiche ?? 0) !== 0 ? [["Nota di credito / rettifica", -Math.abs(d.rettifiche ?? 0)]] : []), ["Pagato", d.pagato], ["Residuo", d.residuo]] as [string, number | null][]).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] p-3"><span className="text-muted-foreground">{k}</span><span className="font-medium">{euro(v)}</span></div>
          ))}
        </CardContent></Card>
        <Card><CardContent className="space-y-2 p-4">
          <p className="font-medium">Come hai pagato</p>
          {dp.length === 0 ? <p className="text-sm text-muted-foreground">Nessun pagamento registrato.</p> : dp.map((p) => (
            <div key={p.pagamento_id} className="grid grid-cols-[minmax(0,1fr)_auto] text-sm"><span className="capitalize">{p.metodo ?? "—"} · {p.data ? shortDate(p.data) : "—"}</span><span>{euro(p.importo)}</span></div>
          ))}
        </CardContent></Card>
        {d.fattura ? <Card><CardContent className="p-4 text-sm"><p className="font-medium">Fattura collegata</p><p>Fatt. {d.fattura.numero} del {shortDate(d.fattura.data)}</p></CardContent></Card> : null}
        <DocumentPdfButton key={d.documento_id} documentoId={d.documento_id} haPdf={d.ha_pdf} />
      </div>
    );
  }

  if (view.vista === "saldo") {
    const rows = byDestination(docs, data.saldi);
    return (
      <div className="space-y-3">
        {rows.map((r) => (
          <Card key={r.id}><CardContent className="space-y-1 p-4 text-sm">
            <p className="font-medium">{r.nome}</p>
            <div className="grid grid-cols-3 gap-2">
              <span><span className="block text-xs text-muted-foreground">Documenti</span>{r.documenti}</span>
              <span><span className="block text-xs text-muted-foreground">Pagato</span>{euro(r.pagato)}</span>
              <span><span className="block text-xs text-muted-foreground">Saldo</span>{r.saldo === null ? "In aggiornamento" : euro(r.saldo)}</span>
            </div>
          </CardContent></Card>
        ))}
        <Card className="bg-sidebar text-sidebar-foreground"><CardContent className="p-4">
          <p className="text-xs opacity-80">Totale cliente</p>
          <p className="text-2xl font-semibold">{total === null ? "Dati in aggiornamento" : euro(total)}</p>
        </CardContent></Card>
        <ExtractPdfButton />
      </div>
    );
  }

  const row = (d: ContabDoc) => (
    <Card key={d.documento_id}>
      <button type="button" onClick={() => go({ ...view, doc: d.documento_id })} className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 p-3 text-left">
        <span className="min-w-0">
          <span className="block truncate font-medium">{docLabel(d)}{d.data ? ` · ${shortDate(d.data)}` : ""}</span>
          <span className="block truncate text-xs text-muted-foreground">{docStatus(d, pays)}{d.destinazione ? ` · ${d.destinazione.nome}` : ""}</span>
          {(d.abbuono ?? 0) > 0 ? <span className="block text-xs text-muted-foreground">Abbuono {euro(d.abbuono)}</span> : null}
          {(d.rettifiche ?? 0) !== 0 ? <span className="block text-xs text-muted-foreground">Nota di credito / rettifica {euro(Math.abs(d.rettifiche ?? 0))}</span> : null}
        </span>
        <span className="shrink-0 text-sm font-semibold">{euro(d.totale)}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    </Card>
  );

  const list = view.vista === "fatture" ? filtered.filter((d) => isInvoice(d) && !isSummaryInvoice(d)) : filtered.filter((d) => !isInvoice(d));
  const summaries = filtered.filter(isSummaryInvoice);

  return (
    <div className="space-y-3 pb-20">
      <button type="button" onClick={() => go({ vista: "saldo" })} className="block w-full rounded-xl bg-sidebar p-4 text-left text-sidebar-foreground">
        <span className="block text-xs opacity-80">Saldo da pagare</span>
        <span className="block text-2xl font-semibold">{total === null ? "Dati in aggiornamento" : euro(total)}</span>
        <span className="mt-1 block text-xs opacity-80">{open.length} documenti aperti · Saldo e riscontri ›</span>
      </button>
      {dests.length > 1 ? <div className="no-scrollbar flex gap-2 overflow-x-auto">
        <Chip on={dest === "tutte"} onClick={() => setDest("tutte")}>Tutte le destinazioni</Chip>
        {dests.map(([id, nome]) => <Chip key={id} on={dest === id} onClick={() => setDest(id)}>{nome}</Chip>)}
      </div> : null}
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {PERIODS.map((p) => <Chip key={p.key} on={period === p.key} onClick={() => setPeriod(p.key)}>{p.label}</Chip>)}
      </div>

      {view.vista === "pagamenti" ? (
        pays.length === 0 ? <Updating /> : pays.filter((p) => inPeriod(p.data?.slice(0, 10) ?? null, period, today)).map((p) => (
          <Card key={p.pagamento_id}><CardContent className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 text-sm">
            <span className="min-w-0"><span className="block font-medium capitalize">{p.metodo ?? "Pagamento"} · {p.data ? shortDate(p.data) : "—"}</span>
              {p.documento ? <span className="block truncate text-xs text-muted-foreground">{p.documento.tipo === "I" ? "Fatt." : "DDT"} {p.documento.numero} del {shortDate(p.documento.data)}</span> : null}</span>
            <span className="font-semibold">{euro(p.importo)}</span>
          </CardContent></Card>
        ))
      ) : (
        <>
          {list.length === 0 ? <p className="text-sm text-muted-foreground">Nessun documento in questo periodo.</p> : list.map(row)}
          {view.vista === "fatture" && summaries.length > 0 ? <>
            <p className="pt-2 text-sm font-medium">Fatture riepilogative <Badge variant="secondary">{summaries.length}</Badge></p>
            {summaries.map(row)}
          </> : null}
        </>
      )}

      <nav className="fixed inset-x-0 bottom-16 z-20 mx-auto grid max-w-md grid-cols-3 gap-1 rounded-xl border bg-card p-1 shadow-sm md:bottom-4">
        {([["documenti", "Documenti", FileText], ["fatture", "Fatture", Receipt], ["pagamenti", "Pagamenti", Wallet]] as const).map(([k, l, Icon]) => (
          <button key={k} type="button" onClick={() => go({ vista: k })} className={`flex flex-col items-center rounded-lg py-1.5 text-xs ${view.vista === k ? "bg-primary text-primary-foreground" : ""}`}>
            <Icon className="h-4 w-4" />{l}
          </button>
        ))}
      </nav>
    </div>
  );
}
