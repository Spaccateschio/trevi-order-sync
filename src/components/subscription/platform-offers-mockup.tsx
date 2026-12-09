import { useState } from "react";
import { Gift, Plus, Store } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { PlanPeriod } from "@/lib/subscription";
import { OFFER_PLACEHOLDERS, fillOfferText, offerValues, selectableOffers, type Offer, type OfferKind } from "@/lib/subscription-offers";
import { DEMO_OFFERS, DEMO_SELL_INTRO } from "./subscription-demo-data";

const PLACEHOLDER_HELP: Record<(typeof OFFER_PLACEHOLDERS)[number], string> = {
  prezzo: "prezzo con periodo",
  prezzo_al_mese: "quanto costa al mese",
  periodo: "ogni quanto si paga",
  giorni_prova: "giorni di prova",
  mesi_regalo: "mesi gratuiti del buono",
};
const toNumber = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const toWhole = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.trunc(Number(v) || 0)));

/** Preview only: containers live in local state; nothing is saved and the seller page keeps its fixed examples. */
export function PlatformOffersMockup({ generalTrialDays }: { generalTrialDays: number }) {
  const [intro, setIntro] = useState(DEMO_SELL_INTRO);
  const [offers, setOffers] = useState<Offer[]>(DEMO_OFFERS);
  const [nextId, setNextId] = useState(1);
  const patch = (id: string, change: Partial<Offer>) =>
    setOffers((list) => list.map((o) => (o.id === id ? { ...o, ...change } : o)));

  function add(kind: OfferKind) {
    const id = `nuovo-${nextId}`;
    setNextId((n) => n + 1);
    setOffers((list) => [...list, {
      id, kind, name: kind === "buono_regalo" ? "Nuovo buono regalo" : "Nuova offerta",
      amount: null, currency: "EUR", period: "mensile", trialDays: null,
      giftMonths: null, giftCode: null, active: false,
      text: kind === "buono_regalo"
        ? "Con il codice hai {mesi_regalo} mesi gratuiti, poi {prezzo}."
        : "{giorni_prova} giorni di prova gratuita, poi {prezzo}.",
    }]);
  }

  const introFilled = fillOfferText(intro.text, { giorni_prova: String(generalTrialDays) });
  const visible = selectableOffers(offers).length;

  return (
    <div className="space-y-4">
      <Alert>
        <AlertTitle>Contenitori di esempio</AlertTitle>
        <AlertDescription>
          Qui prepari offerte, buoni regalo e testi. È un’anteprima: le modifiche non vengono salvate e la pagina
          Profilo delle aziende mostra ancora gli esempi fissi.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader><CardTitle className="text-base">Testo di presentazione di Vendo</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="intro-title">Titolo</Label>
              <Input id="intro-title" className="min-h-11" value={intro.title} onChange={(e) => setIntro({ ...intro, title: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="intro-subtitle">Sottotitolo</Label>
              <Input id="intro-subtitle" className="min-h-11" value={intro.subtitle} onChange={(e) => setIntro({ ...intro, subtitle: e.target.value })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="intro-text">Testo</Label>
            <Textarea id="intro-text" rows={4} value={intro.text} onChange={(e) => setIntro({ ...intro, text: e.target.value })} />
            <p className="text-xs text-muted-foreground">Puoi usare {"{giorni_prova}"}: prende il valore dalla scheda Regole.</p>
          </div>
          <div className="rounded-md border border-border bg-muted p-3 text-sm" aria-label="Come lo vede l’utente: presentazione">
            <p className="font-semibold">{intro.title}</p>
            <p className="font-medium">{intro.subtitle}</p>
            <p className="mt-1 break-words text-muted-foreground">{introFilled.text}</p>
          </div>
          {introFilled.missing.length > 0 && (
            <p className="text-sm text-destructive">Valori non disponibili in questo testo: {introFilled.missing.map((m) => `{${m}}`).join(", ")}</p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button className="min-h-11" onClick={() => add("abbonamento")}><Plus className="size-4" aria-hidden="true" />Nuova offerta</Button>
        <Button variant="outline" className="min-h-11" onClick={() => add("buono_regalo")}><Gift className="size-4" aria-hidden="true" />Nuovo buono regalo</Button>
        <p className="text-sm text-muted-foreground">{offers.length} contenitori, {visible} visibili agli utenti.</p>
      </div>

      <ul className="space-y-3" aria-label="Contenitori">
        {offers.map((offer) => {
          const filled = fillOfferText(offer.text, offerValues(offer, generalTrialDays));
          const gift = offer.kind === "buono_regalo";
          const f = (name: string) => `${offer.id}-${name}`;
          return (
            <li key={offer.id}>
              <Card>
                <CardHeader className="pb-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                      {gift ? <Gift className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <Store className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                      <span className="truncate">{offer.name || "Senza nome"}</span>
                      <Badge variant="outline" className="shrink-0">{gift ? "Buono regalo" : "Offerta"}</Badge>
                    </CardTitle>
                    <div className="flex min-h-11 items-center gap-2">
                      <Switch id={f("active")} checked={offer.active} onCheckedChange={(v) => patch(offer.id, { active: v })} />
                      <Label htmlFor={f("active")}>{offer.active ? "Visibile" : "Nascosto"}</Label>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-2">
                      <Label htmlFor={f("name")}>Nome</Label>
                      <Input id={f("name")} className="min-h-11" value={offer.name} onChange={(e) => patch(offer.id, { name: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={f("amount")}>Prezzo (€, IVA inclusa)</Label>
                      <Input id={f("amount")} className="min-h-11" inputMode="decimal" placeholder="da definire" value={offer.amount ?? ""} onChange={(e) => patch(offer.id, { amount: toNumber(e.target.value) })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={f("period")}>Si paga</Label>
                      <Select value={offer.period} onValueChange={(v) => patch(offer.id, { period: v as PlanPeriod })}>
                        <SelectTrigger id={f("period")} className="min-h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mensile">Ogni mese</SelectItem>
                          <SelectItem value="annuale">Una volta all’anno</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={f("trial")}>Giorni di prova</Label>
                      <Input id={f("trial")} className="min-h-11" inputMode="numeric" placeholder={`regola generale (${generalTrialDays})`} value={offer.trialDays ?? ""} onChange={(e) => patch(offer.id, { trialDays: toWhole(e.target.value) })} />
                    </div>
                    {gift && <>
                      <div className="space-y-2">
                        <Label htmlFor={f("months")}>Mesi gratuiti</Label>
                        <Input id={f("months")} className="min-h-11" inputMode="numeric" value={offer.giftMonths ?? ""} onChange={(e) => patch(offer.id, { giftMonths: toWhole(e.target.value) })} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={f("code")}>Codice del buono</Label>
                        <Input id={f("code")} className="min-h-11" autoComplete="off" value={offer.giftCode ?? ""} onChange={(e) => patch(offer.id, { giftCode: e.target.value.trim() === "" ? null : e.target.value })} />
                      </div>
                    </>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={f("text")}>Testo per l’utente</Label>
                    <Textarea id={f("text")} rows={3} value={offer.text} onChange={(e) => patch(offer.id, { text: e.target.value })} />
                    <div className="flex flex-wrap gap-2" aria-label="Valori inseribili nel testo">
                      {OFFER_PLACEHOLDERS.filter((p) => gift || p !== "mesi_regalo").map((p) => (
                        <Button key={p} type="button" variant="outline" size="sm" className="min-h-11" title={PLACEHOLDER_HELP[p]}
                          onClick={() => patch(offer.id, { text: `${offer.text}${offer.text.endsWith(" ") || offer.text === "" ? "" : " "}{${p}}` })}>
                          {`{${p}}`}
                        </Button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">Tocca un valore per aggiungerlo in fondo al testo: verrà sostituito con il dato di questo contenitore.</p>
                  </div>
                  <div className="rounded-md border border-border bg-muted p-3 text-sm" aria-label={`Come lo vede l’utente: ${offer.name}`}>
                    <p className="text-xs font-medium text-muted-foreground">Come lo vede l’utente</p>
                    <p className="break-words"><span className="font-semibold">{offer.name}:</span> {filled.text}</p>
                  </div>
                  {filled.missing.length > 0 && (
                    <p className="text-sm text-destructive">Mancano i dati per: {filled.missing.map((m) => `{${m}}`).join(", ")}. Compila il campo o togli il valore dal testo.</p>
                  )}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
