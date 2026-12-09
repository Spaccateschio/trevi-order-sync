## Dettagli tecnici

Fase 1
- `public/manifest.webmanifest` (name, short_name, start_url `/`, scope `/`, display `standalone`, theme_color blu notte, background_color chiaro), icone 192/512, maskable 512, `apple-touch-icon` 180.
- `src/routes/__root.tsx`: aggiunta in `head` di `manifest`, `theme-color`, `apple-touch-icon`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, status bar `default`. Nessun service worker, nessun `vite-plugin-pwa`.

Fase 2 — servizio
- Firebase Cloud Messaging tramite il connettore Lovable (gratuito lato Google). Serve che tu crei il collegamento con «Include web push»: non è presente oggi.
- `public/firebase-messaging-sw.js`: solo messaggistica, nessuna cache, nessun intercettamento delle pagine; gestisce il tocco aprendo il link dell'avviso. Registrato solo su gesto dell'utente, mai in anteprima o dentro un riquadro.

Fase 2 — tabelle nuove (RLS attiva, GRANT espliciti)
- `push_subscriptions`: user_id, company_id, token, etichetta dispositivo, piattaforma, created_at, last_seen_at, disabled_at, disabled_reason. Lettura solo `user_id = auth.uid()` (più stretta della regola per azienda: i colleghi non devono vedere i dispositivi altrui). Nessuna scrittura diretta.
- `notification_push_preferences`: user_id, company_id, enabled, eventi scelti. Riga assente = valori di default.
- `push_outbox`: notification_id, user_id, subscription_id, stato, tentativi, errore, sent_at; unico per avviso+dispositivo (niente doppioni). Solo service_role.

Fase 2 — funzioni (SECURITY DEFINER, search_path = public)
- `register_push_subscription`, `unlink_push_subscription`, `set_push_preferences`: authenticated, utente da `auth.uid()`, azienda verificata con `is_company_member`.
- `push_recipients(notification_id)`: service_role; unica regola dei destinatari (ruolo amministratore attivo + preferenze + mappa tipo avviso → evento).
- `_enqueue_push()`: trigger AFTER INSERT su `public.notifications`; solo per i tipi mappati (`ordine_ricevuto`, `richiesta_modifica`); inserisce in `push_outbox`.
- `mark_push_subscription_invalid`: service_role.

Fase 2 — server e interfaccia
- `src/lib/push.server.ts` (invio via gateway, 404/400 → disattiva il dispositivo, 429/5xx → riprova), `src/lib/push.functions.ts` (registrazione, prova), `src/routes/api/public/jobs/push-dispatch.ts` (chiamata verificata con segreto, come gli altri job), `src/lib/push-client.ts`, `src/lib/push-message.ts` + test (testo senza importi, mappa eventi, destinatari), sezione in `src/routes/_authenticated/impostazioni.tsx` con componente dedicato.
- La campanella (`notification-bell.tsx`) non viene modificata.

Bozza
- Le modifiche alla struttura dei dati valgono solo in questa bozza; arrivano nell'app solo se accetti la bozza. I dati di prova della bozza non passano mai all'app.
