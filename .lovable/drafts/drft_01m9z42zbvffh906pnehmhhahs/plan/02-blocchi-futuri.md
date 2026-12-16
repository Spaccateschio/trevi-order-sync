## Blocco 2 — Denaro (pianificato, non ora)

- Incassi: andamento, saldo e stato, senza collegamento a Trevi Incassi finché non entra nell'Hub.
- Abbonamenti: riprende l'anteprima già esistente.
- Coupon e buoni: codice, valore, scadenza, numero di utilizzi; «chi lo ha usato» solo come conteggio aggregato, con soglia 5.
- Offerte per periodo.
- Da far verificare a legale e commercialista prima di usarli davvero: regole su promozioni e operazioni a premio, trattamento fiscale e IVA di coupon e buoni, condizioni e scadenze da dichiarare. Non è consulenza certa.

## Blocco 3 — Marketing (pianificato, non ora)

- Pagine separate per Instagram e Facebook, con campagne già impostate: bozze di annunci, pubblico, budget simulato, calendario dei post, risultati finti.
- Assistenti: uno prepara testi e idee per annunci e offerte, uno spiega i numeri in italiano. Preparano, tu approvi: niente parte da solo.
- Pubblicazione automatica: possibile solo con i collegamenti ufficiali Meta attivati da te; non fa parte di questo piano.
- Gli assistenti riceveranno solo dati aggregati già filtrati dalla soglia; il pubblico delle campagne non si costruisce con i dati dei clienti senza un consenso specifico.
- Da far verificare a un legale: regole sulla pubblicità, comunicazioni promozionali e uso dei dati.

## Regole che valgono per tutti i blocchi

- Dati anagrafici e di contatto solo nelle schede azienda e utente.
- Comportamento, acquisti, vendite e prezzi solo aggregati e anonimi, su almeno 5 aziende; mai il singolo cliente, documento o listino.
- Liste ordini con solo ora, acquirente e fornitore.
- Dati d'uso con solo ruolo, pagina e azione; conservazione proposta 13 mesi.
- Ogni apertura delle analisi scritta nel registro della piattaforma.

## Dettagli tecnici

Blocco 1, nessuna tabella toccata:
- Nuovi in `src/components/platform/preview/`: `sticky-notes.tsx`, `sticky-notes-rules.ts` (+ test), `calendar-preview.tsx`, `calendar-rules.ts` (+ test), dati finti in file separato.
- Aggiornati: `preview-shell.tsx` (scrivania dei post-it su ogni pagina, voci Calendario e Post-it attive), `preview-sections.ts`, `home-preview.tsx` (movimento a numero maggiore di zero, «Prossime scadenze»), `charts.tsx` (animazione della libreria spenta, entrata via CSS), `detail-preview.tsx`.
- `src/styles.css`: nuove regole per caduta dei post-it, distacco, segno del calendario, tutte spente con «riduci movimento»; riuso di `home-chart-card` e delle regole delle icone esistenti.
- Trascinamento con gli eventi puntatore del browser, senza nuove librerie; calendario con il componente già presente.
- Non toccati: Pannello vero, `platform-shell.tsx`, `platform.functions.ts`.

Collegamento reale del Blocco 1, solo dopo «collega», tutto additivo:
- `platform_consents` (`user_id`, `text_version`, `accepted_at`).
- `platform_sticky_notes` (`user_id`, `title`, `body`, `color`, `due_date`, `page_key`, `position`, `done_at`) e `platform_calendar_items`: sicurezza per riga `user_id = auth.uid()`, nessuna lettura per team o amministratori.
- Funzioni di sola lettura SECURITY DEFINER con `search_path = public`, solo super amministratore, solo aggregati con soglia applicata nel database e scrittura in `platform_audit_log`.

## Rischi

- Post-it sovrapposti possono coprire numeri e pulsanti su cellulare: per questo si raccolgono in un angolo e non intercettano i tocchi quando sono raccolti.
- In anteprima i post-it e il calendario si azzerano ricaricando la pagina: è voluto, finché non c'è la tabella.
- Molti elementi in movimento insieme stancano: movimento solo dove segnala qualcosa.
- Senza l'animazione interna i grafici compaiono già disegnati: l'effetto è l'entrata del riquadro, non la linea che si traccia.

## Cosa serve da te

1. Approvazione per costruire il resto del Blocco 1.
2. Per il collegamento reale: ragione sociale e contatto del titolare, revisione legale di consenso e informativa, conferma dei 13 mesi.
3. Per i blocchi 2 e 3, quando ci arriviamo: Incassi di Trevi o di tutte le aziende; a chi sono destinati i coupon.
