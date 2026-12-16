import { Link } from "@tanstack/react-router";
import { CheckCircle2, Scale, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Explain } from "./charts";

/** Testo proposto, non ancora rivisto da un legale: cambiare il testo significa cambiare la versione. */
export const CONSENT_VERSION = "bozza 1 · 16/12/2026";
export const USAGE_RETENTION_MONTHS = 13;
export const CONSENT_TEXT = `Per gestire e migliorare il servizio raccogliamo dati su come viene usata la piattaforma (pagine aperte e comandi usati, con il solo ruolo) e dati di mercato (articoli, quantità, prezzi, zone). Li leggiamo solo in forma aggregata e anonima: nessuno vede cosa fa la tua azienda, cosa compra o vende, né i tuoi prezzi. I dati d'uso sono conservati per ${USAGE_RETENTION_MONTHS} mesi.`;

export const LEGAL_CHECKS = [
  "Il testo del consenso e dell'informativa.",
  "Se serve un consenso vero e proprio o basta una presa visione.",
  "Che cosa succede a chi non accetta (proposta: usa comunque l'app, senza raccolta dei suoi dati d'uso).",
  `La durata di conservazione dei dati d'uso (proposta: ${USAGE_RETENTION_MONTHS} mesi).`,
  "Chi è il titolare del trattamento e come contattarlo.",
];

/** Anteprima del consenso: lo stato vive solo in questa pagina, nulla viene salvato. */
export function ConsentPreview() {
  const [accepted, setAccepted] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const accept = () => setAccepted(new Date().toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }));

  return (
    <div className="space-y-5">
      <p className="rounded-xl border border-dashed border-border bg-card p-3 text-sm font-semibold text-foreground">Anteprima: il messaggio non compare ancora agli utenti e nessuna accettazione viene salvata.</p>

      <section aria-labelledby="consent-first" className="space-y-2">
        <h3 id="consent-first" className="font-display text-xl font-bold text-foreground">Al primo accesso</h3>
        <p className="text-base text-muted-foreground">Una fascia in fondo alla pagina, che non blocca il lavoro: l'utente può continuare e rispondere dopo.</p>
        <div className="overflow-hidden rounded-xl border border-border bg-muted/40">
          <div className="space-y-2 p-4" aria-hidden>
            <div className="h-4 w-2/5 rounded bg-muted" /><div className="h-16 rounded-lg bg-muted" /><div className="h-16 rounded-lg bg-muted" />
          </div>
          {accepted === null ? (
            <div role="region" aria-label="Informativa sulla raccolta dei dati" className="animate-in slide-in-from-bottom-4 border-t border-border bg-card p-4 duration-300 motion-reduce:animate-none">
              <p className="flex items-start gap-3 text-base leading-6 text-foreground"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden /><span>{CONSENT_TEXT} <Link to="/informativa-privacy-anteprima" className="font-semibold underline underline-offset-4">Leggi l'Informativa privacy</Link>.</span></p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button asChild variant="outline" className="min-h-11"><Link to="/informativa-privacy-anteprima">Leggi l'informativa</Link></Button>
                <Button className="min-h-11" onClick={accept}>Ho capito e accetto</Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-success/40 bg-success/15 p-4">
              <p className="flex min-w-0 items-center gap-2 text-base font-semibold text-foreground"><CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden />Accettato: la fascia non compare più.</p>
              <Button variant="ghost" className="min-h-11 shrink-0" onClick={() => setAccepted(null)}>Riprova</Button>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="consent-proof" className="rounded-xl border border-border bg-card p-4">
        <h3 id="consent-proof" className="font-display text-xl font-bold text-foreground">Prova che verrebbe salvata</h3>
        <dl className="mt-2 grid gap-x-6 gap-y-2 text-base sm:grid-cols-3">
          <div><dt className="text-sm text-muted-foreground">Utente</dt><dd className="font-semibold text-foreground">{accepted ? "Marco Neri (esempio)" : "—"}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Data e ora</dt><dd className="font-semibold tabular-nums text-foreground">{accepted ?? "—"}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Versione del testo</dt><dd className="font-semibold text-foreground">{accepted ? CONSENT_VERSION : "—"}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="consent-signup" className="rounded-xl border border-border bg-card p-4">
        <h3 id="consent-signup" className="font-display text-xl font-bold text-foreground">Alla registrazione</h3>
        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
          <Checkbox id="consent-signup-box" checked={checked} onCheckedChange={(value) => setChecked(value === true)} className="mt-1 h-5 w-5" />
          <Label htmlFor="consent-signup-box" className="text-base font-normal leading-6 text-foreground">{CONSENT_TEXT} Ho letto l'Informativa privacy.</Label>
        </div>
      </section>

      <section aria-labelledby="consent-legal" className="rounded-xl border border-warning/50 bg-warning/15 p-4">
        <h3 id="consent-legal" className="flex items-center gap-2 font-display text-xl font-bold text-foreground"><Scale className="h-5 w-5 shrink-0" aria-hidden />Da far rivedere a un legale prima del lancio</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-base text-foreground">{LEGAL_CHECKS.map((item) => <li key={item}>{item}</li>)}</ul>
        <p className="mt-2 text-sm text-muted-foreground">Questi testi sono una proposta: la loro validità legale non è stata verificata.</p>
      </section>

      <Explain title="Chi ha già un account">
        <p>Oggi nell'app non esiste un'accettazione di termini o privacy: la fascia comparirà a tutti al prossimo accesso, una sola volta per versione del testo.</p>
        <p>Se il testo cambia, cambia la versione e la fascia ricompare.</p>
      </Explain>
    </div>
  );
}
