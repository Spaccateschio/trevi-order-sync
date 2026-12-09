import { Info } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_PRICE_POPUP_TEXT,
  PRICE_POPUP_MAX_LENGTH,
  priceListUpdatedLine,
  pricePopupText,
  showsPricePopupIcon,
  type PricePopupSettings,
} from "@/lib/price-popup";

/** Icona «i» accanto al prezzo: pulsante vero, area di tocco 44 px, popup con il testo del fornitore. */
export function PricePopupButton({ settings, supplier }: { settings: PricePopupSettings; supplier: string }) {
  if (!showsPricePopupIcon(settings)) return null;
  const updated = priceListUpdatedLine(settings.lastPriceUpdateAt);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Informazioni sul prezzo di ${supplier}`}
          className="-my-3 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-primary outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Info className="size-4" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(20rem,calc(100vw-2rem))] space-y-2 text-sm leading-relaxed motion-reduce:animate-none motion-reduce:transition-none">
        <p className="font-semibold text-foreground">Informazioni sul prezzo</p>
        <p className="whitespace-pre-line text-muted-foreground">{pricePopupText(settings.text)}</p>
        {updated ? <p className="border-t border-border pt-2 text-xs font-medium text-foreground">{updated}</p> : null}
      </PopoverContent>
    </Popover>
  );
}

function ProductCard({ name, code, supplier, price, settings }: { name: string; code: string; supplier: string; price: string; settings: PricePopupSettings }) {
  return (
    <article className="rounded-xl border border-border bg-card p-3 shadow-sm">
      <p className="truncate text-[11px] font-medium uppercase text-muted-foreground">{supplier}</p>
      <h3 className="mt-0.5 text-sm font-semibold leading-snug">{name}</h3>
      <p className="text-xs text-muted-foreground">{code}</p>
      <div className="mt-2 flex min-h-6 items-center gap-0.5 text-xs font-medium text-foreground">
        <span>{price}</span>
        <PricePopupButton settings={settings} supplier={supplier} />
      </div>
    </article>
  );
}

const EXAMPLES: { title: string; name: string; code: string; supplier: string; price: string; settings: PricePopupSettings }[] = [
  { title: "Fornitore senza testo: predefinito", name: "Fragole cestino 250 g", code: "FR-0120", supplier: "Ortofrutta Esempio", price: "Prezzo 4,80 € / kg netto",
    settings: { text: null, showIcon: true, lastPriceUpdateAt: "2026-12-09T05:10:00Z" } },
  { title: "Fornitore con testo proprio", name: "Olio extravergine 5 l", code: "OL-0044", supplier: "Frantoio Esempio", price: "Prezzo 42,00 € / pz netto",
    settings: { text: "Listino valido fino al 31 gennaio. I prezzi cambiano solo con comunicazione scritta.", showIcon: true, lastPriceUpdateAt: "2026-11-02T09:00:00Z" } },
  { title: "Fornitore che ha spento l'icona", name: "Sacchetti carta 1 kg", code: "IM-0310", supplier: "Imballaggi Esempio", price: "Prezzo 18,50 € / ct netto",
    settings: { text: null, showIcon: false, lastPriceUpdateAt: null } },
  { title: "Senza data del listino", name: "Basilico vaso", code: "ER-0007", supplier: "Vivaio Esempio", price: "Prezzo 1,20 € / pz netto",
    settings: { text: null, showIcon: true, lastPriceUpdateAt: null } },
];

/** Anteprima con dati finti: nessuna lettura e nessun salvataggio. */
export function PricePopupMockup() {
  const [text, setText] = useState("");
  const [showIcon, setShowIcon] = useState(true);
  const draft: PricePopupSettings = { text, showIcon, lastPriceUpdateAt: "2026-12-09T05:10:00Z" };
  const updated = priceListUpdatedLine(draft.lastPriceUpdateAt);

  return (
    <div className="mx-auto grid max-w-5xl gap-5 p-3 sm:p-4">
      <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
        Anteprima con dati di esempio: nulla viene letto o salvato. La Lista della Spesa vera resta com'è.
      </p>

      <section aria-labelledby="popup-cards">
        <h2 id="popup-cards" className="font-display text-base font-semibold">Nella Lista della Spesa</h2>
        <p className="mt-1 text-xs text-muted-foreground">Tocca la «i» accanto al prezzo per leggere la spiegazione del fornitore.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {EXAMPLES.map((ex) => (
            <div key={ex.code} className="grid content-start gap-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">{ex.title}</p>
              <ProductCard {...ex} />
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="popup-settings" className="rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
        <h2 id="popup-settings" className="font-display text-base font-semibold">Impostazioni del fornitore</h2>
        <p className="mt-1 text-xs text-muted-foreground">Come lo vedrà il fornitore nelle sue impostazioni prezzi.</p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="grid content-start gap-3">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <Label htmlFor="popup-show-icon">Mostra l'icona «i» accanto al prezzo</Label>
              <Switch id="popup-show-icon" checked={showIcon} onCheckedChange={setShowIcon} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="popup-text">Testo del popup prezzo</Label>
              <Textarea id="popup-text" rows={6} value={text} maxLength={PRICE_POPUP_MAX_LENGTH} disabled={!showIcon}
                placeholder={DEFAULT_PRICE_POPUP_TEXT} onChange={(e) => setText(e.target.value)} />
              <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>{text.trim() ? "Testo personalizzato" : "Vuoto: si usa il testo predefinito"}</span>
                <span>{text.length}/{PRICE_POPUP_MAX_LENGTH}</span>
              </div>
            </div>
            <div>
              <Button type="button" variant="outline" size="sm" disabled={!text} onClick={() => setText("")}>Ripristina testo predefinito</Button>
            </div>
          </div>
          <div className="grid content-start gap-2">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Anteprima</p>
            <ProductCard name="Fragole cestino 250 g" code="FR-0120" supplier="La tua azienda" price="Prezzo 4,80 € / kg netto" settings={draft} />
            {showIcon ? (
              <div data-testid="popup-preview" className="space-y-2 rounded-md border border-border bg-popover p-4 text-sm leading-relaxed text-popover-foreground shadow-sm">
                <p className="font-semibold">Informazioni sul prezzo</p>
                <p className="whitespace-pre-line text-muted-foreground">{pricePopupText(text)}</p>
                {updated ? <p className="border-t border-border pt-2 text-xs font-medium">{updated}</p> : null}
              </div>
            ) : (
              <p data-testid="popup-preview" className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">Icona spenta: i clienti vedono solo il prezzo, senza spiegazione.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
