import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Building2, ChevronDown, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { selectActiveCompany, useIdentity } from "@/hooks/use-identity";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CUSTOMER_LINK_LABELS, canDecideCustomerLink, customerLinkCompanyToActivate, customerLinkRefusalError, customerLinkState, parseCustomerLinkRequests, type CustomerLinkItem } from "@/lib/customer-link-requests";

export function useCustomerLinkInbox(sellerCompanyId?: string) {
  const { data: identity } = useIdentity();
  return useQuery({
    queryKey: ["customer-link-inbox", identity?.userId, sellerCompanyId ?? null], enabled: Boolean(identity?.userId),
    queryFn: async () => {
      const result = await supabase.rpc("customer_link_inbox", sellerCompanyId ? { _seller_company_id: sellerCompanyId } : {});
      if (result.error) throw new Error(result.error.message);
      return parseCustomerLinkRequests(result.data);
    },
    refetchOnWindowFocus: true, staleTime: 0,
  });
}

export function CustomerLinkInbox() {
  const query = useCustomerLinkInbox();
  const { data: identity } = useIdentity();
  const client = useQueryClient();
  const navigate = useNavigate();
  const decision = useMutation({
    mutationFn: async ({ itemId, accept, reason, asAdmin }: { itemId: string; accept: boolean; reason: string; asAdmin: boolean }) => {
      const result = await supabase.rpc("decide_customer_link", { _item_id: itemId, _accept: accept, ...(reason ? { _reason: reason } : {}), _as_admin: asAdmin });
      if (result.error) throw new Error(result.error.message);
      return customerLinkState.parse(result.data);
    },
    onSuccess: async (state, variables) => {
      const companyId = customerLinkCompanyToActivate(query.data ?? [], variables.itemId, state);
      if (companyId && identity?.userId) {
        await client.cancelQueries();
        selectActiveCompany(identity.userId, companyId, client);
        await client.resetQueries();
        await navigate({ to: "/dashboard" });
        toast.success("Conferma salvata. Azienda aperta nella Dashboard.");
        return;
      }
      await Promise.all([client.invalidateQueries({ queryKey: ["customer-link-inbox"] }), client.invalidateQueries({ queryKey: ["identity"] }), client.invalidateQueries({ queryKey: ["notifications"] })]);
      toast.success(CUSTOMER_LINK_LABELS[state] ?? "Risposta salvata");
    },
    onError: (error) => toast.error(error.message),
  });
  if (query.isError) return <div className="rounded-xl border border-border bg-card p-3 text-sm" role="alert">Non riesco a leggere le richieste di associazione. <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Riprova</Button></div>;
  if (!query.data?.length) return null;
  return <section aria-label="Richieste di associazione aziende" className="space-y-3">
    {query.data.map((request) => <Collapsible key={request.id} defaultOpen className="rounded-xl border border-primary/40 bg-card p-3 sm:p-4">
      <div className="flex items-start gap-2"><Building2 className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0 flex-1">
        <CollapsibleTrigger className="flex w-full items-start justify-between gap-2 text-left font-semibold"><span>{request.supplierName} ti propone di gestire queste aziende con un solo accesso</span><ChevronDown className="size-4 shrink-0" /></CollapsibleTrigger>
        <p className="mt-1 text-xs text-muted-foreground">Conferma solo le aziende che sono tue. Ordini, prezzi e dati restano separati.</p>
      </div><Button size="icon" variant="ghost" aria-label="Aggiorna richieste" onClick={() => void query.refetch()}><RefreshCw className="size-4" /></Button></div>
      <CollapsibleContent className="mt-3 space-y-2">
        {request.items.map((item) => <CustomerLinkDecision key={item.id} item={item} busy={decision.isPending} onDecide={(accept, reason, asAdmin) => decision.mutate({ itemId: item.id, accept, reason, asAdmin })} />)}
        <p className="text-xs text-muted-foreground">Destinatario: {request.ownerEmail}. Nessun vecchio accesso verrà disattivato.</p>
      </CollapsibleContent>
    </Collapsible>)}
  </section>;
}

export function CustomerLinkDecision({ item, busy, onDecide }: { item: CustomerLinkItem; busy: boolean; onDecide: (accept: boolean, reason: string, asAdmin: boolean) => void }) {
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const admin = canDecideCustomerLink(item, true);
  const recipient = canDecideCustomerLink(item, false);
  return <div className="rounded-lg border border-border px-3 py-2">
    <p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">P.IVA {item.vat ?? "—"}</p>
    <div className="mt-1.5 flex flex-wrap items-center gap-2"><Badge variant="outline">{CUSTOMER_LINK_LABELS[item.state]}</Badge>
      {admin || recipient ? <><Button size="sm" disabled={busy} onClick={() => onDecide(true, "", admin)}>{admin ? "Approva accesso" : item.state === "approvata" ? "Completa accesso" : "Conferma"}</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => setRefusing((value) => !value)}>Rifiuta</Button></> : null}
    </div>
    {item.state === "in_attesa_amministratore" ? <p className="mt-1 text-xs text-muted-foreground">Premi «Conferma» con l’email che ha ricevuto la richiesta: diventa titolare di questa azienda e l’email attuale resta amministratore. Se è già collaboratrice senza ruolo di amministratore, deve approvare il titolare.</p> : null}
    {item.reason ? <p className="mt-1 text-sm">Motivo: {item.reason}</p> : null}
    {refusing && (admin || recipient) ? <div className="mt-2 space-y-2"><Label htmlFor={`reason-${item.id}`}>Motivo del rifiuto</Label><Textarea id={`reason-${item.id}`} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /><Button size="sm" variant="destructive" disabled={busy || Boolean(customerLinkRefusalError(reason))} onClick={() => onDecide(false, reason.trim(), admin)}>Conferma rifiuto</Button></div> : null}
  </div>;
}
