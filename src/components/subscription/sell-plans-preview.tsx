import { useState } from "react";
import { Check, CreditCard, Gift, Store } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { fillOfferText, giftCodeMatches, offerValues, selectableOffers } from "@/lib/subscription-offers";
import { DEMO_OFFERS, DEMO_RULES, DEMO_SELL_INTRO } from "./subscription-demo-data";

type Step = "scelta" | "carta" | "fatto";

/** Presentation only: texts and offers come from example containers; nothing is saved, paid or activated. */
export function SellPlansPreview() {
  const offers = selectableOffers(DEMO_OFFERS);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("scelta");
  const [offerId, setOfferId] = useState("");
  const [giftCode, setGiftCode] = useState("");
  const [accepted, setAccepted] = useState(false);
  const chosen = offers.find((o) => o.id === offerId) ?? null;
  const giftOk = chosen?.kind !== "buono_regalo" || giftCodeMatches(chosen, giftCode);
  const intro = fillOfferText(DEMO_SELL_INTRO.text, { giorni_prova: String(DEMO_RULES.trialDays) }).text;
  const textOf = (id: string) => {
    const offer = offers.find((o) => o.id === id);
    return offer ? fillOfferText(offer.text, offerValues(offer, DEMO_RULES.trialDays)).text : "";
  };

  function start() {
    setStep("scelta"); setOfferId(""); setGiftCode(""); setAccepted(false); setOpen(true);
  }

  return (
    <section aria-labelledby="sell-intro-title" className="space-y-4">
      <div className="space-y-1">
        <h3 id="sell-intro-title" className="flex items-center gap-2 font-display text-base font-semibold">
          <Store className="size-5 shrink-0 text-primary" aria-hidden="true" />
          {DEMO_SELL_INTRO.title}
        </h3>
        <p className="text-sm font-medium">{DEMO_SELL_INTRO.subtitle}</p>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{intro}</p>

      <ul className="space-y-2 text-sm" aria-label="Soluzioni per vendere">
        {offers.map((offer) => (
          <li key={offer.id} className="flex items-start gap-2">
            {offer.kind === "buono_regalo"
              ? <Gift className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              : <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />}
            <span className="min-w-0 break-words"><span className="font-semibold">{offer.name}:</span> {textOf(offer.id)}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <Button className="min-h-11" onClick={start}>Scegli come attivare Vendo</Button>
        <Badge variant="secondary">Anteprima · importi di esempio</Badge>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {step === "scelta" && <>
            <DialogHeader>
              <DialogTitle>Scegli la soluzione</DialogTitle>
              <DialogDescription>Prova gratuita di {DEMO_RULES.trialDays} giorni: durante la prova non viene addebitato nulla.</DialogDescription>
            </DialogHeader>
            <RadioGroup value={offerId} onValueChange={setOfferId} className="gap-3" aria-label="Soluzioni disponibili">
              {offers.map((offer) => (
                <Label key={offer.id} htmlFor={`offer-${offer.id}`} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
                  <RadioGroupItem id={`offer-${offer.id}`} value={offer.id} className="mt-1" />
                  <span className="min-w-0 space-y-1">
                    <span className="block font-semibold">{offer.name}</span>
                    <span className="block break-words text-sm text-muted-foreground">{textOf(offer.id)}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
            {chosen?.kind === "buono_regalo" && (
              <div className="space-y-2">
                <Label htmlFor="gift-code">Codice del buono regalo</Label>
                <Input id="gift-code" className="min-h-11" value={giftCode} onChange={(e) => setGiftCode(e.target.value)} autoComplete="off" />
                <p className="text-xs text-muted-foreground">Nell’anteprima il codice di esempio è {chosen.giftCode}.</p>
                {giftCode.trim() !== "" && !giftOk && <p className="text-sm text-destructive">Codice non riconosciuto.</p>}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>Annulla</Button>
              <Button className="min-h-11" disabled={!chosen || !giftOk} onClick={() => setStep("carta")}>Continua</Button>
            </DialogFooter>
          </>}

          {step === "carta" && chosen && <>
            <DialogHeader>
              <DialogTitle>Carta e conferma</DialogTitle>
              <DialogDescription>Hai scelto «{chosen.name}».</DialogDescription>
            </DialogHeader>
            <p className="break-words text-sm">{textOf(chosen.id)}</p>
            <div className="flex items-start gap-3 rounded-md border border-border bg-muted p-3 text-sm">
              <CreditCard className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <p>La carta si inserisce nella pagina protetta del servizio di pagamento, non in questa app. In questa anteprima il passaggio è solo simulato.</p>
            </div>
            <div className="flex min-h-11 items-start gap-3">
              <Checkbox id="sell-offer-accept" className="mt-1" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} />
              <Label htmlFor="sell-offer-accept" className="font-normal">Ho letto come funziona Vendo, il prezzo e il rinnovo automatico.</Label>
            </div>
            <DialogFooter>
              <Button variant="outline" className="min-h-11" onClick={() => setStep("scelta")}>Indietro</Button>
              <Button className="min-h-11" disabled={!accepted} onClick={() => setStep("fatto")}>Inserisci la carta e conferma</Button>
            </DialogFooter>
          </>}

          {step === "fatto" && chosen && <>
            <DialogHeader>
              <DialogTitle>Simulazione completata</DialogTitle>
              <DialogDescription>Soluzione scelta: «{chosen.name}».</DialogDescription>
            </DialogHeader>
            <p className="text-sm">Nell’app vera, dopo la conferma della carta inizierebbe la prova di {DEMO_RULES.trialDays} giorni e Vendo si attiverebbe.</p>
            <p className="text-sm text-muted-foreground">Qui non è stata chiesta nessuna carta, non c’è stato nessun pagamento e Vendo non è stato attivato.</p>
            <DialogFooter>
              <Button className="min-h-11" onClick={() => setOpen(false)}>Chiudi</Button>
            </DialogFooter>
          </>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
