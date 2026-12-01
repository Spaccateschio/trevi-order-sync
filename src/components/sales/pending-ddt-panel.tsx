import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { canCreatePhoneOrder, canCreateProductFromLine, canLinkToExistingOrder, ddtAmount, existingOrderWarning, ignoredCount, isIgnored, lineMatchState, lineReady, manualMatchesPayload, mapPendingDocs, unmatchedCount, visiblePendingDocs } from "./phone-order-ddt-logic";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DdtImportControls } from "./ddt-import-controls";

const eur = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });
const date = (d: string | null) => d ? new Date(d).toLocaleDateString("it-IT") : "—";

/** Supplier-only box: the DB returns DDT only to active members of the seller company. */
export function PendingDdtPanel({ companyId }: { companyId: string }) {
  const cache = useQueryClient();
  const [manual, setManual] = useState<Record<string, Record<string, string>>>({});
  const [showIgnored, setShowIgnored] = useState(false);
  const [linkAsk, setLinkAsk] = useState<{ id: string; orderId: string; number: string; doc: string } | null>(null);
  const query = useQuery({
    queryKey: ["incassi-pending-documents", companyId],
    queryFn: async () => { const { data, error } = await supabase.rpc("incassi_pending_documents"); if (error) throw new Error(error.message); return data; },
  });
  const create = useMutation({
    mutationFn: async (docId: string) => {
      const { data, error } = await supabase.rpc("create_phone_order_from_document", { _document_id: docId, _line_matches: manualMatchesPayload(manual[docId]) });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async () => {
      toast.success("Ordine telefonico creato: il cliente lo vede in «Ordini fornitore»");
      await Promise.all([cache.invalidateQueries({ queryKey: ["incassi-pending-documents"] }), cache.invalidateQueries({ queryKey: ["received-orders"] })]);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const refresh = () => Promise.all([cache.invalidateQueries({ queryKey: ["incassi-pending-documents"] }), cache.invalidateQueries({ queryKey: ["received-orders"] })]);
  const ignore = useMutation({
    mutationFn: async (v: { id: string; ignored: boolean }) => { const { error } = await supabase.rpc("set_delivery_document_ignored", { _document_id: v.id, _ignored: v.ignored }); if (error) throw new Error(error.message); return v; },
    onSuccess: async v => { toast.success(v.ignored ? "DDT ignorato: lo ritrovi con «Mostra ignorati»" : "DDT ripristinato"); await refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const link = useMutation({
    mutationFn: async (v: { id: string; orderId: string; number: string }) => { const { error } = await supabase.rpc("link_document_to_existing_order", { _document_id: v.id, _order_id: v.orderId }); if (error) throw new Error(error.message); return v; },
    onSuccess: async v => { toast.success(`DDT collegato a ${v.number}`); setLinkAsk(null); await refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const createProduct = useMutation({
    mutationFn: async (v: { id: string; idx: number; code: string }) => { const { error } = await supabase.rpc("create_product_from_document_line", { _document_id: v.id, _line_idx: v.idx }); if (error) throw new Error(error.message); return v; },
    onSuccess: async v => { toast.success(`Prodotto ${v.code} creato: nascosto ai clienti, da completare in Prodotti`); await Promise.all([refresh(), cache.invalidateQueries({ queryKey: ["products"] })]); },
    onError: (e: Error) => toast.error(e.message),
  });
  const all = mapPendingDocs(query.data, manual);
  const hidden = ignoredCount(all);
  const rows = visiblePendingDocs(all, showIgnored);
  return <Card className="mb-4 border-primary/50">
    <CardHeader className="pb-2"><CardTitle className="flex flex-wrap items-center gap-2 text-base"><FileText className="size-4" />DDT da abbinare ({all.length - hidden})</CardTitle>
      <p className="text-xs text-muted-foreground">Documenti arrivati da Incassi senza numero d'ordine. Visibili solo a te, non al cliente.</p></CardHeader>
    <CardContent className="space-y-4">
      <DdtImportControls />
      {hidden ? <Button type="button" size="sm" variant="outline" aria-pressed={showIgnored} onClick={() => setShowIgnored(v => !v)}>{showIgnored ? "Nascondi ignorati" : "Mostra ignorati"} ({hidden})</Button> : null}
      {rows.map(({ doc: d, candidates }) => { const warn = existingOrderWarning(d); const missing = unmatchedCount(d); return <section key={d.id} className="min-w-0 space-y-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{d.customerName ?? "Cliente non riconosciuto"} <span className="text-xs font-normal text-muted-foreground">cod. {d.customerCode ?? "—"}</span></p><p className="text-xs text-muted-foreground">DDT {d.docNumber} del {date(d.docDate)} · {d.lines.length} righe · {eur(ddtAmount(d))}</p></div>
          {isIgnored(d) ? <Badge variant="outline">Ignorato</Badge> : null}{missing ? <Badge variant="destructive">{missing} da abbinare</Badge> : <Badge variant="secondary">Righe abbinate</Badge>}</div>
                <ul className="space-y-2 text-sm">{d.lines.map(l => <li key={l.key} className="min-w-0 space-y-1">
          <p className="break-words">{l.code} · {l.description} — {l.qty ?? "?"} {l.um ?? "U.M. da controllare"} × {eur(l.price ?? 0)}{lineMatchState(l) === "abbinata" ? <span className="ml-2 text-xs text-muted-foreground">Abbinata</span> : null}</p>
          {lineMatchState(l) === "creata_con_ordine" ? <p className="text-xs text-muted-foreground">Il cliente non ha ancora questo articolo: verrà creato nel suo catalogo insieme all'ordine ({l.sellerProductDescription}).</p> : null}
          {lineMatchState(l) === "non_vendibile" ? <p className="text-xs font-medium text-destructive">Prodotto nascosto o non vendibile a questo cliente: riga da controllare</p> : null}
          {lineMatchState(l) === "articoli_multipli" ? <p className="text-xs font-medium text-destructive">Il cliente ha più articoli con questo codice: scegli quello giusto</p> : null}
          {lineMatchState(l) === "in_catalogo" ? <p className="text-xs text-muted-foreground">{l.sellerProductFromDdt ? "Prodotto creato da DDT, da completare" : "Codice riconosciuto nel tuo catalogo"}: {l.sellerProductDescription}. Il cliente non ha ancora questo articolo tra i suoi.</p> : null}
          {lineMatchState(l) === "creabile" ? <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-medium text-destructive">Prodotto non trovato in catalogo</p><Button type="button" size="sm" variant="outline" disabled={createProduct.isPending} onClick={() => createProduct.mutate({ id: d.id, idx: Number(l.key), code: l.code ?? "" })}>Crea prodotto da DDT</Button></div> : null}
          {lineMatchState(l) === "codice_duplicato" ? <p className="text-xs font-medium text-destructive">Codice presente in più prodotti o archivi: riga da controllare</p> : null}
          {lineMatchState(l) === "non_creabile" ? <p className="text-xs font-medium text-destructive">Riga da controllare: manca codice, descrizione o U.M.</p> : null}
          {!lineReady(l) && d.customerName && l.um ? <Select value={manual[d.id]?.[l.key] ?? ""} onValueChange={v => setManual(prev => ({ ...prev, [d.id]: { ...(prev[d.id] ?? {}), [l.key]: v } }))}><SelectTrigger className="h-9 w-full"><SelectValue placeholder="Scegli l'articolo del cliente" /></SelectTrigger><SelectContent>{candidates.map(c => <SelectItem key={c.linkId} value={c.linkId}>{c.code} · {c.description}</SelectItem>)}</SelectContent></Select> : null}
        </li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!canCreatePhoneOrder(d) || create.isPending} onClick={() => create.mutate(d.id)}>{create.isPending && create.variables === d.id ? "Creazione…" : "Crea ordine telefonico"}</Button>
          {canLinkToExistingOrder(d) ? <Button size="sm" variant="outline" disabled={link.isPending} onClick={() => setLinkAsk({ id: d.id, orderId: d.existingOrderId!, number: d.existingOrderNumber!, doc: d.docNumber ?? "—" })}>Collega a {d.existingOrderNumber}</Button> : null}
          <Button size="sm" variant="ghost" disabled={ignore.isPending} onClick={() => ignore.mutate({ id: d.id, ignored: !isIgnored(d) })}>{isIgnored(d) ? "Ripristina" : "Ignora"}</Button>
        </div>
        {warn ? <p role="alert" className="flex items-start gap-2 rounded-md border border-warning bg-warning/10 p-2 text-sm font-medium"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" /><span className="min-w-0 break-words">{warn}</span></p> : null}
      </section>; })}
    </CardContent>
    <AlertDialog open={linkAsk != null} onOpenChange={o => { if (!o) setLinkAsk(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Collegare il DDT n. {linkAsk?.doc} a {linkAsk?.number}?</AlertDialogTitle>
          <AlertDialogDescription>Il DDT diventa il documento di consegna di quell'ordine: il cliente lo vedrà nell'ordine e al carico. Non viene creato nessun ordine telefonico e le righe dell'ordine non cambiano.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Annulla</AlertDialogCancel>
          <AlertDialogAction disabled={link.isPending} onClick={e => { e.preventDefault(); if (linkAsk) link.mutate(linkAsk); }}>{link.isPending ? "Collegamento…" : "Collega"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </Card>;
}
