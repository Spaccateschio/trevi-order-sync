import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cancellationOutcome, previewCancellation, type CancellationPreviewState } from "@/lib/subscription-onboarding";
import { DEMO_NOW, DEMO_ONBOARDING_RULES } from "./subscription-demo-data";

export function SubscriptionCancellationMockup({ inTrial, paidAt, paidUntil, paymentNumber, onCancelled }: { inTrial: boolean; paidAt: string | null; paidUntil: string | null; paymentNumber: number; onCancelled: (outcome: CancellationPreviewState) => void }) {
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const outcome = cancellationOutcome(inTrial, paidAt, DEMO_ONBOARDING_RULES.refundDays, DEMO_NOW);
  const finalState = previewCancellation(outcome, paymentNumber);
  const until = paidUntil ? new Date(paidUntil).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" }) : "fine del periodo pagato";
  const description = outcome === "trial_no_charge" ? "La prova termina subito. Non paghi nulla e non ci sono rinnovi. I dati e gli ordini esistenti restano disponibili." : finalState === "refunded" ? "Esempio da confermare: primo pagamento entro i giorni di rimborso. Rimborso automatico simulato e accesso a Vendo terminato subito. Nessun rimborso reale." : outcome === "refund_eligible" ? `Esempio da confermare: dal secondo pagamento decide la piattaforma. Richiesta entro ${DEMO_ONBOARDING_RULES.refundDays} giorni; l'accesso a Vendo termina subito solo dopo il rimborso. Qui si simula la richiesta.` : `Nessun rimborso: il rinnovo viene fermato. L'accesso resta disponibile fino al ${until}.`;
  return <div className="space-y-2">
    {cancelled ? <p role="status" className="text-sm font-medium">{outcome === "trial_no_charge" ? "Prova annullata · nessun addebito" : finalState === "refunded" ? "Rimborso automatico simulato · accesso a Vendo terminato subito" : outcome === "refund_eligible" ? "Rinnovo fermato · richiesta di rimborso registrata (anteprima)" : `Rinnovo fermato · accesso fino al ${until}`}</p> : <Button variant="outline" className="min-h-11" disabled={outcome === "unavailable"} onClick={() => setOpen(true)}>Annulla abbonamento</Button>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{outcome === "trial_no_charge" ? "Annulla la prova" : "Annulla abbonamento"}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>Torna indietro</Button><Button className="min-h-11" onClick={() => { setCancelled(true); onCancelled(finalState); setOpen(false); }}>Conferma annullamento</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}