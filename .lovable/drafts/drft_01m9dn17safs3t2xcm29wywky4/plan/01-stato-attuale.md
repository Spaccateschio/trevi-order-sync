# Pannello «Da fare adesso» e Controllo come unico registro

Nessuna modifica fatta finora: solo letture. Niente pubblicazione. Il collegamento vero parte solo dopo il tuo ok.

## 1. Cosa c'è oggi nel registro (verificato)

Tabella `platform_audit_log`: `id`, `actor_user_id` (chi ha agito), `section`, `action`, `details` (JSON), `created_at`. Il campo si chiama `details`, non `detail`. Nessuna relazione dichiarata verso altre tabelle: nomi di persone e aziende vanno ricavati dagli identificativi.

Azioni che il codice può scrivere (solo due funzioni del database scrivono nel registro):

| section | action | scritta da | cosa contiene `details` |
| --- | --- | --- | --- |
| team | `aggiungi_membro` | `manage_platform_team_member` | `user_id` della persona aggiunta |
| team | `modifica_membro` | `manage_platform_team_member` | `member_id` (riga di `platform_team_members`). Non dice quali permessi sono cambiati |
| team | `disattiva_membro` | `manage_platform_team_member` | `member_id` |
| aziende | `sell_request.approved` | `decide_company_sell_request` | `request_id`, `company_id`, `reason` (può essere vuoto) |
| aziende | `sell_request.rejected` | `decide_company_sell_request` | `request_id`, `company_id`, `reason` |

Chi ha agito è sempre in `actor_user_id`, mai dentro `details`. Il motivo esiste solo per le richieste di vendita.

Righe presenti oggi nell'app: due in tutto.
- `aziende` / `sell_request.rejected` (20/10), con `request_id`, `company_id`, `reason`.
- `team` / `riattiva_membro` (21/11), con `member_id`, `user_id`, `origine` = «richiesta_titolare».

Punti non chiari dal codice, che ti segnalo invece di interpretarli:
- `riattiva_membro` non è scritta da nessuna funzione né pagina: la riga è stata inserita a mano. Dal nome e dai campi si capisce solo «un membro del team è stato riattivato, su richiesta del titolare». Nell'app non esiste un comando «riattiva».
- `disattiva_membro` viene registrata anche quando la disattivazione non ha avuto effetto (per esempio se uno prova a disattivare sé stesso): la frase direbbe «ha disattivato» anche se non è successo. Lo segnalo, non lo correggo in questo lavoro.
- `modifica_membro` non registra cosa è cambiato: la frase può dire solo «ha modificato i permessi di…».

## 2. Cosa mostra oggi Controllo

Controllo → Registro (`/piattaforma/registro`) legge con `listPlatformEvents` le ultime 200 righe di `platform_audit_log` (stessa lettura di «Eventi recenti» del Pannello, che ne mostra 5). Mostra `action` e `section` così come sono, `details` come JSON grezzo, data e ora; ricerca libera e filtro per `section`. Non mostra chi ha agito. Controllo → Assistenza è ancora tutta a dati finti.

## 3. Da dove arriverebbero i dati della nuova Home

| Voce | Stato | Fonte |
| --- | --- | --- |
| Richieste di vendita in attesa | Esiste | `company_sell_requests.status = 'in_attesa'`; `company_id` → `companies.id`; campi `requested_by`, `created_at`, `origin`. Lettura già pronta: `platform_sell_requests` (nome azienda, partita IVA, email) |
| Problemi di sincronizzazione Danea | Esiste | `danea_sync_runs`: `company_id` → `companies.id`, `outcome` (`in_corso` / `completato` / `fallito`), `error_message`, `started_at`, `finished_at`, `source`, `skipped_count`. `danea_sync_issues`: `sync_run_id` → `danea_sync_runs.id`, `company_id`, `product_code`, `field_name`, `reason`. `danea_auth_failures`: `attempted_username`, `reason`, `remote_hint`, `created_at`; non ha `company_id`, quindi non si può dire di quale azienda è l'accesso fallito |
| Avvisi da gestire | Non esiste | Nessuna tabella per gli avvisi della piattaforma (`notifications` è solo delle aziende). Va creata nella fase vera |
| Richieste di assistenza aperte | Non esiste | Nessuna tabella di assistenza. Va creata nella fase vera |
| Ordini (destinazione di «Ordini oggi») | Pagina mancante | I numeri vengono da `purchase_orders.created_at`, ma nell'area piattaforma non c'è una pagina degli ordini |

Della bozza «Home piattaforma» già accettata: `/piattaforma-anteprima` è interamente a dati finti (da fare, numeri, avvisi, assistenza, sincronizzazione). Collegato davvero oggi c'è solo ciò che esisteva prima: i tre numeri del Pannello (`getPlatformStats`), il registro (`listPlatformEvents`) e la pagina Richieste Vendo (`platform_sell_requests` + decisione). Avvisi, assistenza e sincronizzazione non sono collegati a nulla.
