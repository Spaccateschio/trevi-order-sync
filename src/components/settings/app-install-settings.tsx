import { useState } from "react";
import { RefreshCw, Smartphone } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { APP_VERSION, fetchLatestVersion, reloadToLatest } from "@/lib/app-version";

const IPHONE_STEPS = [
  "Serve iOS 16.4 o successivo (Impostazioni → Generali → Info).",
  "Se sulla schermata Home hai già un vecchio collegamento, eliminalo.",
  "Apri l’indirizzo dell’app con Safari (non da altri browser).",
  "Tocca Condividi, il quadrato con la freccia verso l’alto.",
  "Scorri e scegli «Aggiungi a schermata Home», poi «Aggiungi».",
  "Apri l’app dalla nuova icona e accedi: la prima volta l’accesso va rifatto, poi resta memorizzato.",
];
const ANDROID_STEPS = [
  "Apri l’indirizzo dell’app con Chrome.",
  "Tocca i tre puntini in alto a destra.",
  "Scegli «Installa app» oppure «Aggiungi a schermata Home» e conferma.",
  "Apri l’app dalla nuova icona e accedi.",
];

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
      {items.map((step) => <li key={step}>{step}</li>)}
    </ol>
  );
}

/** Guida all'installazione su iPhone e Android, riusata anche nelle notifiche sul telefono. */
export function AppInstallGuide({ className }: { className?: string }) {
  return (
    <Accordion type="single" collapsible {...(className ? { className } : {})}>
      <AccordionItem value="iphone">
        <AccordionTrigger className="min-h-11">Installa l’app su iPhone</AccordionTrigger>
        <AccordionContent><Steps items={IPHONE_STEPS} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="android" className="border-b-0">
        <AccordionTrigger className="min-h-11">Installa l’app su Android</AccordionTrigger>
        <AccordionContent><Steps items={ANDROID_STEPS} /></AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

/** Impostazioni → «App sul telefono»: versione, aggiornamento e guida all'installazione. Nessun dato salvato. */
export function AppInstallSettings() {
  const [busy, setBusy] = useState(false);

  async function update() {
    setBusy(true);
    const latest = await fetchLatestVersion();
    reloadToLatest(latest);
  }

  return (
    <section aria-labelledby="app-telefono" className="mt-6 rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 id="app-telefono" className="flex items-center gap-2 text-base font-semibold"><Smartphone className="h-4 w-4 shrink-0" />App sul telefono</h2>
          <p className="mt-1 text-sm text-muted-foreground">Versione attuale: <span className="font-medium text-foreground">{APP_VERSION}</span></p>
        </div>
        <Button variant="outline" className="min-h-11 shrink-0" disabled={busy} onClick={() => void update()}>
          <RefreshCw className={busy ? "h-4 w-4 motion-safe:animate-spin" : "h-4 w-4"} />Aggiorna app
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">«Aggiorna app» ricarica l’ultima versione pubblicata, senza reinstallare e senza uscire dall’account.</p>
      <AppInstallGuide className="mt-2" />
    </section>
  );
}
