import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { CONSENT_VERSION, USAGE_RETENTION_MONTHS } from "@/components/platform/preview/consent-preview";
import { MIN_COMPANIES } from "@/components/platform/preview/market-rules";

const TITLE = "Informativa privacy (bozza) — Suitefficio";
const DESCRIPTION = "Bozza dell'informativa privacy di Suitefficio: quali dati raccogliamo, perché, per quanto tempo e come vengono letti solo in forma aggregata e anonima.";

export const Route = createFileRoute("/informativa-privacy-anteprima")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PrivacyPreviewPage,
});

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-2"><h2 className="font-display text-xl font-bold text-foreground">{title}</h2><div className="space-y-2 text-base leading-7 text-foreground">{children}</div></section>;
}

function PrivacyPreviewPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <p className="rounded-xl border border-warning/50 bg-warning/15 p-3 text-sm font-semibold text-foreground">Bozza in anteprima ({CONSENT_VERSION}): testo proposto, non ancora rivisto da un legale e non ancora in vigore.</p>
      <h1 className="font-display text-3xl font-bold text-foreground">Informativa privacy</h1>

      <Part title="Chi tratta i dati">
        <p>Titolare del trattamento: <strong>[ragione sociale, sede e contatto del titolare — da indicare]</strong>.</p>
      </Part>

      <Part title="Dati che ci dai tu">
        <p>Nome, cognome, indirizzo, telefono, email e i dati della tua azienda. Servono per creare l'account, farti lavorare con clienti e fornitori e darti assistenza. Li vede solo chi gestisce la piattaforma, nelle schede dell'azienda e dell'utente.</p>
      </Part>

      <Part title="Dati su come usi la piattaforma">
        <p>Registriamo quali pagine vengono aperte e quali comandi vengono usati, insieme al solo ruolo (per esempio «compratore»). Non registriamo chi sei, la tua azienda, i testi che cerchi o i contenuti che scrivi.</p>
        <p>Per riconoscere una visita usiamo un codice casuale che resta nella scheda del browser finché è aperta e non dice chi sei.</p>
        <p>Questi dati sono conservati per {USAGE_RETENTION_MONTHS} mesi e poi cancellati automaticamente.</p>
      </Part>

      <Part title="Dati di mercato">
        <p>Ordini, articoli, quantità, prezzi e zone vengono letti da chi gestisce la piattaforma solo in forma aggregata e anonima, per capire come va il servizio e migliorarlo.</p>
        <p>Ogni media o confronto è calcolato su almeno {MIN_COMPANIES} aziende diverse: sotto questa soglia il numero non viene mostrato. Nessuno vede cosa compra o vende la tua azienda, da chi, né i tuoi prezzi o il tuo listino.</p>
      </Part>

      <Part title="Accesso all'account">
        <p>Quando entri, il browser conserva sul tuo dispositivo i dati che ti tengono collegato, fino a quando esci. L'accesso è gestito dal nostro fornitore tecnico, che riceve email e password in forma protetta.</p>
      </Part>

      <Part title="Statistiche del sito">
        <p>Il sito usa le statistiche di Lovable, che non usano cookie, non salvano nulla sul tuo dispositivo, non conservano gli indirizzi IP e non ti identificano. Registrano: le pagine visitate, da dove arrivi, paese, browser, sistema operativo e tipo di dispositivo, quanto resti, quanto sono veloci le pagine, gli errori e i clic su pulsanti e collegamenti. I dati di dettaglio sono conservati per 90 giorni, i riepiloghi giornalieri per un anno.</p>
        <p>Registriamo i clic per ogni visitatore, a meno che il tuo browser invii un segnale Global Privacy Control.</p>
        <p>Contiamo le statistiche di base per ogni visitatore: pagine visitate, tempo sulla pagina, velocità ed errori. Questo non usa cookie e non ti identifica.</p>
        <p>Lovable raccoglie questi dati per noi. <a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">L'informativa privacy di Lovable</a> spiega come li tratta.</p>
      </Part>

      <Part title="Cookie e servizi esterni">
        <p>Il nostro fornitore di hosting imposta un solo cookie strettamente necessario. Serve a far arrivare ogni pagina dalla stessa versione del sito. Non contiene informazioni su di te e scade entro 7 giorni.</p>
        <p>I caratteri del sito vengono scaricati da Google Fonts: per farlo il tuo browser contatta i server di Google, che ricevono il tuo indirizzo IP.</p>
      </Part>

      <Part title="I tuoi diritti">
        <p>Puoi chiedere di vedere, correggere o cancellare i tuoi dati scrivendo al titolare. I dati d'uso e di mercato aggregati non permettono di risalire a te.</p>
      </Part>

      <p className="text-sm text-muted-foreground">Versione del testo: {CONSENT_VERSION}.</p>
      <Link to="/" className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-base font-semibold text-foreground hover:bg-muted">Torna all'app</Link>
    </main>
  );
}
