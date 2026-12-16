## 6. Fasi

Fase 1 (dopo la tua approvazione di questo piano), solo dati finti:
- Nuova Home a tre domande in /piattaforma-anteprima, con menu ridotto e «Altro».
- Pagine di dettaglio con indirizzo proprio e filtri periodo, con casi «dati insufficienti» visibili.
- Anteprima del messaggio di consenso e della pagina Informativa privacy, senza salvare nulla.
- Prove automatiche su soglia 5, confronto fra periodi e «Tutto a posto».

Fase 2 (solo dopo il tuo «collega»), un passo alla volta:
1. Pannello, Registro e Ordini con dati veri in sola lettura.
2. Consenso reale e informativa.
3. Uso dell'app con ruolo e tipo azienda, più pagine tracciate, scadenza a 13 mesi.
4. Analisi di mercato aggregate con soglia 5.
5. Sostituzione del vecchio Pannello, solo quando lo dici tu.

## Dettagli tecnici

File della Fase 1 (nessuna tabella toccata):
- `src/components/platform/platform-home-demo-data.ts` e relativo test: nuovi dati finti e regole pure (soglia, confronto periodi).
- `src/components/platform/platform-home-mockup.tsx`, `platform-home-mockup-sections.tsx`: nuova Home.
- Nuovi: `platform-home-detail-mockup.tsx`, `platform-market-rules.ts` (+ test), `consent-preview.tsx`.
- Rotte nuove: `src/routes/piattaforma-anteprima_.dettaglio.$vista.tsx`, `src/routes/informativa-privacy-anteprima.tsx`.
- `src/components/platform/AGENTS.md`, `roadmap.md`.
- Non toccati: `piattaforma.index.tsx`, `platform-shell.tsx`, `platform.functions.ts`, le pagine reali.

Fase 2, tutto additivo e da riapprovare:
- Tabella nuova `platform_consents` (`user_id`, `text_version`, `accepted_at`, `source`), con sicurezza a livello di riga: ognuno legge solo il proprio, scrittura solo tramite funzione `record_platform_consent`. Nota: è una tabella per utente, quindi la regola «company_id = get_user_company_id()» non si applica; uso `user_id = auth.uid()`.
- `platform_usage_events`: due colonne nuove facoltative (`role`, `company_type`) e funzione di pulizia programmata oltre 13 mesi.
- Funzioni di sola lettura SECURITY DEFINER con `search_path = public`, riservate al super amministratore, che restituiscono solo aggregati e applicano la soglia 5 nel database: `platform_home_snapshot`, `platform_orders_trend`, `platform_market_products`, `platform_market_prices`, `platform_market_zones`, `platform_market_sellers`. Ognuna scrive in `platform_audit_log`.
- `src/lib/platform-audit-labels.ts`: nuove frasi per le aperture delle analisi.
- Prezzi: consegnato da DDT come valore principale, ordinato indicativo accanto (decisione del 2/12).
- «Accessi»: propongo di contare le visite anonime già raccolte invece di creare uno storico degli accessi per persona.
- Avvisi e assistenza della piattaforma: servono tabelle nuove; in Fase 2 le righe corrispondenti della Home restano «non ancora disponibile» finché non decidi di costruirle.

## 7. Rischi

- Con poche aziende attive la soglia 5 lascerà molti riquadri su «dati insufficienti»: è corretto, ma la Home vera sarà più vuota dell'anteprima.
- Incrociando più filtri (articolo, zona, periodo) si può risalire a un'azienda: per questo la soglia va applicata nel database a ogni combinazione, non sullo schermo.
- Prezzi con unità di misura diverse non sono confrontabili: la media sarà per articolo e unità, mai mescolata.
- Lo stesso articolo ha codici e nomi diversi fra fornitori: il raggruppamento per nome sarà approssimativo e va dichiarato nella pagina.
- Le analisi leggono molti ordini: servono riepiloghi giornalieri per non rallentare.
- Tracciare più pagine cambia cosa viene raccolto: va fatto solo dopo il consenso reale.

## 8. Cosa serve da te

1. Approvazione di questo piano per partire con la Fase 1.
2. Ragione sociale e contatto del titolare da scrivere nell'informativa (in anteprima metto un segnaposto).
3. Chi non accetta: propongo che continui a usare l'app e che per lui non si raccolgano i dati d'uso. Da confermare con il legale.
4. Conferma dei 13 mesi di conservazione.
5. Un legale che riveda consenso e informativa prima del lancio pubblico.
