import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SellPlansPreview } from "@/components/subscription/sell-plans-preview";
import { Separator } from "@/components/ui/separator";
import { identityQueryKey, type Membership } from "@/hooks/use-identity";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { cancelCompanySellRequest, disableCompanyProfile, getCompanySellRequests, requestCompanySell, setCompanyProfile } from "@/lib/sell-request.functions";
import { PROFILE_DISABLE_REASONS, PROFILE_DISABLE_TEXT_MAX, canDisableCompanyProfile, profileDisableProblem } from "@/lib/sell-request-policy";

export function CompanyProfile({ company }: { company: Membership }) {
  const queryClient = useQueryClient();
  const getRequests = useServerFn(getCompanySellRequests);
  const request = useServerFn(requestCompanySell);
  const cancel = useServerFn(cancelCompanySellRequest);
  const setProfile = useServerFn(setCompanyProfile);
  const disable = useServerFn(disableCompanyProfile);
  const [busy, setBusy] = useState(false);
  const [disabling, setDisabling] = useState<"compro" | "vendo" | null>(null);
  const [reasonCode, setReasonCode] = useState("");
  const [reasonText, setReasonText] = useState("");
  const [password, setPassword] = useState("");
  const [disableError, setDisableError] = useState<string | null>(null);
  function openDisable(profile: "compro" | "vendo") {
    setReasonCode(""); setReasonText(""); setPassword(""); setDisableError(null); setDisabling(profile);
  }
  async function confirmDisable() {
    if (!disabling) return;
    const problem = profileDisableProblem({ reasonCode, reasonText, password });
    if (problem) { setDisableError(problem); return; }
    setBusy(true); setDisableError(null);
    try {
      await disable({ data: { memberId: company.memberId, profile: disabling, reasonCode: reasonCode as (typeof PROFILE_DISABLE_REASONS)[number]["code"], reasonText: reasonText.trim(), password } });
      await Promise.all([queryClient.invalidateQueries({ queryKey: identityQueryKey }), queryClient.invalidateQueries({ queryKey: ["company-sell-requests"] })]);
      toast.success(disabling === "compro" ? "Compro disattivato." : "Vendo disattivato.");
      setDisabling(null);
    } catch (error) { setDisableError(error instanceof Error ? error.message : "Operazione non riuscita"); }
    finally { setBusy(false); setPassword(""); }
  }
  const { data: requests, isPending, isError, refetch } = useQuery({ queryKey: ["company-sell-requests", company.memberId], queryFn: () => getRequests({ data: { memberId: company.memberId } }) });
  const latest = requests?.[0];
  const { buys, sells } = company.capabilities;
  async function act(operation: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await operation();
      await Promise.all([queryClient.invalidateQueries({ queryKey: identityQueryKey }), queryClient.invalidateQueries({ queryKey: ["company-sell-requests"] })]);
      toast.success(message);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Operazione non riuscita"); }
    finally { setBusy(false); }
  }
  return <section className="space-y-5 border-b border-border pb-6">
    <h2 className="font-display text-base font-semibold">Profilo — {company.companyName}</h2>
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="space-y-3">
        <div className="flex items-center gap-3"><h3 className="font-semibold">Compro</h3><Badge variant={buys ? "default" : "secondary"}>{buys ? "Attivo" : "Disattivato"}</Badge></div>
        <Button variant="outline" disabled={busy || (buys && !canDisableCompanyProfile(buys, sells, "buys"))} onClick={() => buys ? openDisable("compro") : act(() => setProfile({ data: { memberId: company.memberId, buys: true, sells } }), "Compro attivato.")}>{buys ? "Disattiva Compro" : "Attiva Compro"}</Button>
        {buys && !sells && <p className="text-sm text-muted-foreground">Deve restare almeno un profilo attivo.</p>}
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-3"><h3 className="font-semibold">Vendo</h3><Badge variant={sells ? "default" : "secondary"}>{sells ? "Attivo" : latest?.status === "in_attesa" ? "In attesa" : "Disattivato"}</Badge></div>
        {isPending ? <p className="text-sm text-muted-foreground">Caricamento richiesta…</p> : isError ? <><p className="text-sm text-destructive">Impossibile leggere le richieste.</p><Button variant="outline" onClick={() => refetch()}>Riprova</Button></> : sells ? <><Button variant="outline" disabled={busy || !canDisableCompanyProfile(buys, sells, "sells")} onClick={() => openDisable("vendo")}>Disattiva Vendo</Button>{!buys && <p className="text-sm text-muted-foreground">Deve restare almeno un profilo attivo.</p>}</> : latest?.status === "in_attesa" ? <Button variant="outline" disabled={busy} onClick={() => act(() => cancel({ data: { requestId: latest.id } }), "Richiesta annullata.")}>Annulla richiesta</Button> : <>
          {latest?.status === "rifiutata" && <p className="break-words text-sm text-destructive">Rifiutata: {latest.decision_reason || "Motivo non indicato"}</p>}
          <Button disabled={busy} onClick={() => act(() => request({ data: { memberId: company.memberId } }), "Richiesta in attesa di approvazione.")}>Richiedi attivazione</Button>
        </>}
      </div>
    </div>
    {!sells && <><Separator /><SellPlansPreview /></>}
    <Dialog open={disabling !== null} onOpenChange={(open) => { if (!open && !busy) setDisabling(null); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Disattivare «{disabling === "compro" ? "Compro" : "Vendo"}» per {company.companyName}?</DialogTitle>
          <DialogDescription>
            {disabling === "vendo" ? "I clienti non potranno più inviarti ordini e le pagine di vendita spariranno dal menu. Per riattivarlo servirà una nuova approvazione." : "Le pagine di acquisto spariranno dal menu per tutta l'azienda."} Nessun dato viene cancellato.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void confirmDisable(); }}>
          <div className="space-y-2">
            <Label>Motivazione</Label>
            <RadioGroup value={reasonCode} onValueChange={(value) => { setReasonCode(value); setDisableError(null); }} className="gap-2">
              {PROFILE_DISABLE_REASONS.map((reason) => <div key={reason.code} className="flex items-center gap-2">
                <RadioGroupItem value={reason.code} id={`disable-reason-${reason.code}`} />
                <Label htmlFor={`disable-reason-${reason.code}`} className="font-normal">{reason.label}</Label>
              </div>)}
            </RadioGroup>
          </div>
          <div className="space-y-2">
            <Label htmlFor="disable-reason-text">{reasonCode === "altro" ? "Scrivi il motivo" : "Note (facoltative)"}</Label>
            <Textarea id="disable-reason-text" value={reasonText} maxLength={PROFILE_DISABLE_TEXT_MAX} rows={2} onChange={(event) => setReasonText(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="disable-password">La tua password</Label>
            <PasswordInput id="disable-password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <p className="text-sm text-muted-foreground">Può disattivare solo il titolare dell'azienda (un amministratore, se il titolare non è assegnato).</p>
          </div>
          {disableError && <p role="alert" className="text-sm text-destructive">{disableError}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDisabling(null)}>Annulla</Button>
            <Button type="submit" variant="destructive" disabled={busy}>{busy ? "Verifica…" : "Disattiva"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>;
}
