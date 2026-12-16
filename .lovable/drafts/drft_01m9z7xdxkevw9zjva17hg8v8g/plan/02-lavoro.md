## Cosa viene costruito

Letture (tutte SECURITY DEFINER, `search_path = public`, controllo `_is_active_platform_super()`, restituiscono solo aggregati, parametri `_days` in 7/30/90/365 e `_include_test`)
- `platform_home_todo()`, `platform_home_today(_include_test)`
- `platform_orders_trend(_days, _include_test)`
- `platform_market_products`, `platform_market_prices`, `platform_market_zones`, `platform_market_sellers`, `platform_market_usage`
- `platform_recent_orders(_limit)`: solo ora, acquirente, fornitore
- `log_platform_analysis_view(_section)`: scrive in `platform_audit_log` (`section = 'analisi'`, `action = 'aperta'`, sezione nei `details`)
- Soglia: funzione interna unica `_platform_min_companies()` = 5; sotto soglia la funzione restituisce `null` per il valore, mai il numero. Lo schermo mostra «dati insufficienti».

Consenso reale
- Tabella `platform_consents` (`user_id`, `text_version`, `accepted_at`, `source`), sicurezza `user_id = auth.uid()` in sola lettura, scrittura solo con `accept_platform_consent(_text_version, _source)`.
- Fascia in fondo al primo accesso (non blocca), casella alla registrazione (`src/routes/auth.tsx`), pagina `/informativa-privacy` con segnaposto per il titolare.
- «Non ora» ricordato solo sul dispositivo; chi non accetta usa l'app normalmente.
- `record_platform_usage_event` registra solo se l'utente ha accettato la versione corrente; poi aggiunge `role` e `company_kind` facoltativi a `platform_usage_events`. Mai utente né azienda.
- Conservazione 13 mesi: `purge_platform_usage_events()` richiamata ogni notte.

File toccati
- Nuovi: `src/lib/platform-analytics.functions.ts`, `src/lib/platform-consent.functions.ts`, `src/components/consent/consent-banner.tsx`, `src/routes/informativa-privacy.tsx`, test delle regole.
- Modificati: `src/components/platform/preview/home-preview.tsx`, `detail-preview.tsx`, `charts.tsx` (stato «non ancora disponibile»), `market-rules.ts`, `preview-shell.tsx`; `src/lib/platform-audit-labels.ts` (frase «{persona} ha aperto le analisi: {sezione}»); `platform-usage-tracking.ts`, `platform-usage.functions.ts`; `src/routes/auth.tsx`, `__root.tsx`; `AGENTS.md` dell'area, `roadmap.md`.
- `market-demo-data.ts` resta solo per Incassi, coupon, social e assistenti.
- Non toccati: `platform.functions.ts`, Pannello, Registro e Statistiche attuali.

## Migrazioni
In questa bozza le migrazioni si applicano solo ai dati separati della bozza, per poterle provare. Accettando la bozza entrano nell'app, senza altri passaggi; i dati della bozza non si spostano mai.
Vanno live all'accettazione:
1. `platform_test_companies` + funzioni di lettura delle analisi e degli ordini nuovi.
2. `log_platform_analysis_view`.
3. `platform_consents` + `accept_platform_consent`.
4. Colonne `role`, `company_kind`, controllo del consenso in `record_platform_usage_event`, `purge_platform_usage_events`.
Dopo l'accettazione resta un passo a parte: attivare la pulizia notturna sull'app (non viaggia con le migrazioni).
Per provare soglia e grafici aggiungo a questa bozza dati di esempio (almeno 6 aziende finte); non arrivano mai nell'app.

## Due errori noti, segnalati e non corretti
- Ultima attività uguale per tutte le aziende: in `listPlatformCompanies` (`src/lib/platform.functions.ts`) `lastActivity` è una sola variabile per tutti gli ordini del mese, non una per azienda.
- Ruolo utenti vuoto: in `listPlatformUsers` i ruoli sono indicizzati per `company_member_roles.member_id` ma cercati per `user_id`; manca il passaggio da `company_members.id`.
Li correggo solo se lo dici.

## Rischi
- Poche aziende: con la soglia a 5 molti riquadri del Mercato diranno «dati insufficienti», soprattutto a 7 giorni e per singolo articolo o provincia. Da questa bozza non posso contare le aziende reali.
- Prezzi consegnati: i DDT arrivano oggi da un solo venditore, quindi la media è di fatto il suo prezzo verso almeno 5 clienti.
- Visite: oggi si registrano per tutti. Con il consenso scendono quasi a zero finché gli utenti non accettano, e i confronti col passato non sono omogenei.
- Nomi articolo non uniformi tra aziende: la stessa merce può risultare divisa su più righe.
- Il testo del consenso è una bozza: serve una revisione legale prima della pubblicazione.

## Cosa serve da te
1. Conferma che la soglia conta le aziende acquirenti.
2. Ok al blocco del tracciamento senza consenso (visite in calo all'inizio).
3. Dati del titolare per l'informativa, o conferma del segnaposto.
4. Se correggere i due errori noti.

## Verifica
Test delle regole (soglia, confronti, frase del registro), prove nel browser come super amministratore e come utente normale (accesso respinto), controllo che sotto soglia il numero non esca dalla funzione.
