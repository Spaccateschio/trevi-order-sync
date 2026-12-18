## Dettagli tecnici

### Migrazione (serve, solo aggiunte) — `0197_account_email_change`

- Nuova tabella `account_email_change_requests`: persona, vecchia e nuova email, stato (`in_attesa`, `confermata_vecchia`, `confermata_nuova`, `completata`, `rifiutata`, `annullata`, `scaduta`), impronta dei tre token («Sono io», «Non sono io», conferma nuova), scadenza (creazione + 14 giorni), data conferma vecchia, data conferma nuova, data completamento, data rifiuto. Indice unico: una sola richiesta aperta per persona.
- RLS attivo, nessun accesso per `anon`/`authenticated`: si legge e scrive solo tramite funzioni. **Eccezione alla regola `company_id = get_user_company_id()`**: la riga appartiene alla persona, non a un'azienda (chi ha più aziende ha un solo accesso).
- Funzioni `SECURITY DEFINER`, `search_path = public`, `EXECUTE` solo `service_role`, ognuna con blocco di riga e nessuno stato a metà:
  - `request_account_email_change` — controlla che la nuova email non sia di un altro accesso né in un'altra richiesta aperta, annulla la richiesta precedente, emette i token (restituiti una sola volta), scrive il registro;
  - `confirm_account_email_change` (lato vecchia o nuova) — registra la conferma e il registro; dice al server se ora ci sono entrambe;
  - `complete_account_email_change` — chiamata dopo che il server ha sostituito l'indirizzo: stato `completata` + registro. Se la sostituzione fallisce le due conferme restano registrate e ripremere il pulsante riprova;
  - `reject_account_email_change` («Non sono io») — valida finché la richiesta non è completata; stato `rifiutata` + registro;
  - `cancel_account_email_change`, `my_account_email_change` (stato per la pagina Account).
- La scadenza si applica alla lettura: una richiesta oltre i 14 giorni è trattata come `scaduta`, senza lavori programmati.
- Nessuna modifica a tabelle esistenti, nessuna riga cambiata: accettando la bozza arriva nell'app solo la struttura nuova.

### Codice

- `src/lib/account-email-change.ts` (regole pure: formato email, mascheratura, stato mostrato, messaggi) con test.
- `src/lib/account-email-change.functions.ts`:
  - `requestEmailChange` (con accesso): persona ricavata dalla sessione, password verificata sul server con `verifyOwnPassword`, risposta sempre uguale;
  - `cancelEmailChange`, `getMyEmailChange` (con accesso);
  - `previewEmailChangeLink`, `confirmEmailChange`, `rejectEmailChange` (pubbliche: decide il token).
- `src/lib/account-email-change.server.ts`: sostituzione dell'indirizzo, solo dopo le due conferme, tramite le funzioni amministrative del sistema di accesso; mai SQL sulle tabelle di accesso, nessuna modifica a password o sessioni.
- Modelli `cambio-email-vecchia.tsx` (due pulsanti) e `cambio-email-nuova.tsx`, aggiunti a `registry.ts`.
- Pagine pubbliche `src/routes/cambio-email.conferma.tsx` (vecchia e nuova) e `src/routes/cambio-email.rifiuta.tsx`.
- `account.tsx`: sezione «Email di accesso» con «Cambia email» (finestra con nuova email e password attuale) e stato in attesa. La sezione Password resta invariata.
- Etichette italiane delle nuove azioni dove «Attività» traduce le azioni del registro (da individuare al primo passo).
- Interruttore `ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED = false`: finché è spento non parte nessun messaggio.

### Da verificare come primo passo nella bozza

1. Che la sostituzione dell'indirizzo già verificato non faccia partire un messaggio predefinito del sistema di accesso.

### Prove

- Solo utenti inventati creati in questa bozza (dati separati dall'app), invio spento: i link li leggo dal server della bozza.
- Casi: password sbagliata; email già usata (stessa risposta, nessun messaggio); solo «Sono io» (email invariata); solo conferma dalla nuova (email invariata); entrambe, nei due ordini (email cambiata); «Non sono io» prima e dopo una conferma (richiesta annullata, email e password invariate, dispositivi ancora collegati, consiglio con collegamento ad Account, gli altri link non funzionano più); link oltre 14 giorni; link usato due volte; nuova richiesta che annulla la precedente; righe del registro senza password né link.
- Dopo il tuo ok: accendo l'invio e una sola prova reale con la tua email personale.

## Da decidere (non blocca il piano)

- **Email titolare delle associazioni**: se il titolare scelto dal fornitore cambia email, in `customer_link_groups.owner_email` resta scritta la vecchia. In questo intervento non la tocco; va deciso se deve seguire il cambio o se resta al fornitore.
- **Inviti in sospeso** alla vecchia email: restano legati alla vecchia.

## Idee facoltative

- Portare anche conferma registrazione e «Password dimenticata» sui modelli dell'app.
