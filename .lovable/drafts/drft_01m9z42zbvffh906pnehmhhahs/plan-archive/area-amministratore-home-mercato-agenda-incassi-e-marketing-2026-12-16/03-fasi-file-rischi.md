## 8. Fasi

Fase 1, dati finti e stato locale, una parte alla volta e ognuna da guardare prima della successiva:
1. Home a tre domande, menu nuovo, dettagli con grafici, consenso e informativa in anteprima.
2. Post-it e Calendario.
3. Incassi.
4. Instagram, Facebook, Offerte e coupon.
5. Assistenti.

Fase 2, solo dopo il tuo «collega», un passo alla volta: Pannello, Registro e Ordini veri in sola lettura; consenso reale; post-it e calendario salvati; uso dell'app con ruolo e scadenza; mercato con soglia 5; poi, ciascuno con approvazione propria, Incassi, coupon, social e assistenti. Sostituzione del vecchio Pannello solo quando lo dici tu.

## Dettagli tecnici

Fase 1, nessuna tabella toccata:
- Aggiornati: `platform-home-demo-data.ts` (+ test), `platform-home-mockup.tsx`, `platform-home-mockup-sections.tsx`, `src/routes/piattaforma-anteprima.tsx`.
- Nuovi in `src/components/platform/preview/`: guscio e menu dell'anteprima, `market-rules.ts` (soglia e confronto periodi, + test), `detail-charts.tsx`, `sticky-notes.tsx` e `sticky-notes-rules.ts` (+ test), `calendar-preview.tsx`, `incassi-preview.tsx`, `marketing-social-preview.tsx`, `offers-preview.tsx` e `coupon-rules.ts` (+ test), `assistants-preview.tsx`, `consent-preview.tsx`, dati finti in file separati.
- Rotte nuove: `piattaforma-anteprima_.$sezione.tsx` (una pagina per sezione e dettaglio) e `informativa-privacy-anteprima.tsx`.
- Non toccati: `piattaforma.index.tsx`, `platform-shell.tsx`, `platform.functions.ts`, le pagine reali.

Fase 2, tutto additivo e da riapprovare:
- `platform_consents` (`user_id`, `text_version`, `accepted_at`): lettura propria, scrittura via funzione.
- `platform_sticky_notes` (`user_id`, `title`, `body`, `color`, `due_date`, `page_key`, `position`, `done_at`) e `platform_calendar_items`: sicurezza per riga `user_id = auth.uid()`, nessuna lettura per team o amministratori. Sono tabelle per utente, quindi non uso la regola per azienda.
- `platform_usage_events`: colonne facoltative `role`, `company_type`; pulizia programmata oltre 13 mesi.
- Funzioni di sola lettura SECURITY DEFINER con `search_path = public`, solo super amministratore, solo aggregati, soglia applicata nel database, scrittura in `platform_audit_log`: `platform_home_snapshot`, `platform_orders_trend`, `platform_market_products`, `platform_market_prices`, `platform_market_zones`, `platform_market_sellers`.
- Coupon, campagne e assistenti: tabelle e collegamenti definiti in piani separati. Per gli assistenti userò il servizio AI di Lovable; la disponibilità dei modelli Claude va verificata allora.
- «Visite» al posto di uno storico degli accessi per persona. Prezzi: consegnato da DDT, ordinato indicativo accanto.

## 9. Rischi

- Con poche aziende la soglia 5 lascerà molti riquadri su «dati insufficienti»: la Home vera sarà più vuota dell'anteprima.
- Filtri incrociati possono isolare un'azienda: la soglia va applicata nel database a ogni combinazione.
- Prezzi con unità diverse e articoli con nomi diversi fra fornitori: medie per articolo e unità, raggruppamento approssimativo e dichiarato.
- Post-it trascinabili possono coprire i contenuti su cellulare: per questo si raccolgono in un angolo.
- L'area diventa ampia: molte pagine finte possono essere scambiate per vere, quindi ogni anteprima porta l'etichetta «Anteprima» e resta fuori dal menu reale.
- Le campagne e i coupon in anteprima non provano costi, regole o risultati reali.

## 10. Cosa serve da te

1. Approvazione del piano per partire dalla parte 1 della Fase 1.
2. Ragione sociale e contatto del titolare per l'informativa (in anteprima metto un segnaposto).
3. Chi non accetta: propongo che usi comunque l'app senza raccolta dei suoi dati d'uso; da confermare col legale, insieme ai 13 mesi.
4. Incassi: mostrerà i conti di Trevi o quelli di tutte le aziende? Nel secondo caso valgono le stesse regole di aggregazione. Serve solo per la Fase 2.
5. Coupon: a chi sono destinati (sconto sull'abbonamento Vendo o sugli acquisti fra aziende)? In anteprima mostro il primo caso.
