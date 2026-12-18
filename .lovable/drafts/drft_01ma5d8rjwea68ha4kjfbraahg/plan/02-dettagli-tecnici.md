## Dettagli tecnici

### Migrazione (serve, solo aggiunte) — `0197_account_email_change`

- Nuova tabella `account_email_change_requests`: persona, vecchia e nuova email, stato (`in_attesa`, `in_conferma`, `confermata`, `bloccata`, `annullata`, `scaduta`), impronta del token di conferma e del token di blocco, scadenza del link, data conferma, `block_until` (= conferma + 24 ore), data blocco. Indice unico: una sola richiesta aperta per persona.
- RLS attivo, nessun accesso per `anon`/`authenticated`: si legge e scrive solo tramite funzioni. **Eccezione alla regola `company_id = get_user_company_id()`**: la riga appartiene alla persona, non a un'azienda (chi ha più aziende ha un solo accesso).
- Funzioni `SECURITY DEFINER`, `search_path = public`, `EXECUTE` solo `service_role`, ognuna con blocco di riga e nessuno stato a metà:
  - `request_account_email_change` — controlla che la nuova email non sia di un altro accesso né in un'altra richiesta aperta, annulla la richiesta precedente, emette i due token (restituiti una sola volta), scrive il registro;
  - `claim_account_email_change` / `complete_account_email_change` — il link di conferma passa a `in_conferma`, il server sostituisce l'indirizzo, poi `confermata` + registro; se la sostituzione fallisce torna `in_attesa`;
  - `block_account_email_change` — valida solo se `in_attesa`/`in_conferma` oppure `confermata` entro `block_until`; scrive il registro;
  - `cancel_account_email_change`, `my_account_email_change` (stato per la pagina Account).
- Nessuna modifica a tabelle esistenti, nessuna riga cambiata: accettando la bozza arriva nell'app solo la struttura nuova.

### Codice

- `src/lib/account-email-change.ts` (regole pure: formato email, mascheratura, messaggi) con test.
- `src/lib/account-email-change.functions.ts`:
  - `requestEmailChange` (con accesso): persona ricavata dalla sessione, password verificata sul server con `verifyOwnPassword`, risposta sempre uguale;
  - `cancelEmailChange`, `getMyEmailChange` (con accesso);
  - `previewEmailChangeLink`, `confirmEmailChange`, `blockEmailChange` (pubbliche: decide il token).
- `src/lib/account-email-change.server.ts`: sostituzione dell'indirizzo (alla conferma) e ritorno alla vecchia email (al blocco entro 24 ore) tramite le funzioni amministrative del sistema di accesso; mai SQL sulle tabelle di accesso, nessuna modifica a password o sessioni.
- Modelli `cambio-email-conferma.tsx` e `cambio-email-avviso.tsx`, aggiunti a `registry.ts`.
- Pagine pubbliche `src/routes/cambio-email.conferma.tsx` e `src/routes/cambio-email.blocca.tsx`.
- `account.tsx`: sezione «Email di accesso» con «Cambia email» (finestra con nuova email e password attuale) e stato in attesa. La sezione Password resta invariata.
- Etichette italiane delle tre nuove azioni dove «Attività» traduce le azioni del registro (da individuare al primo passo).
- Interruttore `ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED = false`: finché è spento non parte nessun messaggio.

### Da verificare come primo passo nella bozza

1. Che la sostituzione dell'indirizzo già verificato (e il ritorno alla vecchia email) non faccia partire un messaggio predefinito del sistema di accesso.

### Prove

- Solo utenti inventati creati in questa bozza (dati separati dall'app), invio spento: i link li leggo dal server della bozza.
- Casi: password sbagliata; email già usata (stessa risposta, nessun messaggio); conferma; link scaduto; link usato due volte; blocco prima della conferma (richiesta annullata, email e password invariate, il link di conferma non funziona più); blocco entro 24 ore (email tornata la vecchia, password invariata e ancora valida, dispositivi ancora collegati, consiglio con collegamento ad Account); blocco dopo 24 ore rifiutato; tre righe nel registro senza password né link.
- Dopo il tuo ok: accendo l'invio e una sola prova reale con la tua email personale.

## Da decidere (non blocca il piano)

- **Email titolare delle associazioni**: se il titolare scelto dal fornitore cambia email, in `customer_link_groups.owner_email` resta scritta la vecchia. In questo intervento non la tocco; va deciso se deve seguire il cambio o se resta al fornitore.
- **Inviti in sospeso** alla vecchia email: restano legati alla vecchia.

## Idee facoltative

- Secondo avviso alla vecchia email al momento della conferma («hai 24 ore per bloccare»).
- Portare anche conferma registrazione e «Password dimenticata» sui modelli dell'app.
