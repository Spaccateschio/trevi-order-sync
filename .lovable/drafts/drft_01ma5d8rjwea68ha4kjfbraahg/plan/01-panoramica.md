# Account: cambio email con doppia conferma, dalla vecchia e dalla nuova

## Cosa ho letto oggi

- **Pagina Account** (`src/routes/_authenticated/account.tsx`): l'email è mostrata in sola lettura da `identity.email`; il cambio password verifica quella attuale con `signInWithPassword` e poi salva. Nessun comando per cambiare email.
- **Da dove arriva `identity.email`** (`src/hooks/use-identity.ts`): è l'email dell'accesso (`user.email`), non una colonna dell'app. La tabella `profiles` contiene solo nome, cognome, cellulare e stato: nessuna copia dell'email da tenere allineata.
- **Email del sistema di accesso**: nel progetto non c'è una rotta per le email di accesso (esiste solo `src/routes/lovable/email/transactional`). Oggi quindi conferma registrazione e «Password dimenticata» partono con il modello predefinito, non con i modelli dell'app.
- **Invio email dell'app**: `sendTemplateEmail` in `src/lib/email-templates/send-email.ts`, modelli elencati in `registry.ts` (mittente notify.suitefficio.com).
- **Verifica password sul server**: esiste già `verifyOwnPassword` in `src/lib/password-check.server.ts` (accesso separato chiuso subito, password mai salvata né scritta nei log).
- **Registro attività**: tabella `audit_events` (azienda, autore, azione, tipo, dettaglio), letta da «Attività» e «Chi ha fatto cosa».
- **Schema già usato per link con token**: migrazione 0196 (token conservato solo come impronta, tabella invisibile ai client, pagina pubblica dove decide il token).
- **Altri posti con un'email**: `customer_link_groups.owner_email` e `customer_link_requests.owner_email` (email titolare scelta dal fornitore), `collaborator_invitations.email`, `company_invitations.email`. Sono testi scritti al momento dell'invito, non collegati all'accesso.

## Come usare l'email di cambio del sistema di accesso

Il sistema di accesso ha un cambio email proprio, ma da solo non basta per quello che chiedi:

- il suo messaggio alla vecchia email non può avere i due pulsanti «Sono io» e «Non sono io»;
- risponde con un errore diverso quando l'email è già usata, quindi rivela se un'email esiste;
- non offre un comando per annullare una richiesta in sospeso;
- senza una rotta dedicata, il messaggio parte con il modello predefinito.

Proposta: **l'indirizzo resta custodito solo dal sistema di accesso** (nessuna copia nell'app), ma richiesta, due messaggi, conferme e rifiuto li governa l'app. Solo quando sono arrivate entrambe le conferme il server chiede al sistema di accesso di sostituire l'indirizzo.

## Percorso per la persona

```text
Account → «Cambia email» → nuova email + password attuale
        │
        ├─ alla VECCHIA (email principale): «Sono io» / «Non sono io»
        └─ alla NUOVA: «Conferma la nuova email»
           (link validi 14 giorni)

«Sono io» dalla vecchia + conferma dalla nuova, in qualsiasi ordine
                        → l'email di accesso cambia
«Non sono io»           → richiesta annullata, l'email di accesso resta com'è
Nessuna risposta        → non cambia niente; dopo 14 giorni la richiesta scade
```

- L'email di accesso cambia **solo** dopo entrambe le conferme. Con una sola non succede nulla.
- I pulsanti nelle email aprono una pagina con un pulsante da premere: il link da solo non fa nulla, così i controlli automatici della posta non confermano né rifiutano per errore.
- «Non sono io» non scollega nessun dispositivo e non tocca la password. Nella pagina compare solo un consiglio, non obbligatorio: «Per sicurezza ti consigliamo di cambiare la password», con collegamento ad Account.
- Una sola richiesta aperta per persona: una nuova richiesta annulla la precedente. In Account si legge «In attesa di conferma dalla vecchia email e dalla nuova» (dopo la prima conferma resta indicata solo quella mancante) con «Annulla richiesta».
- Risposta sempre uguale dopo la richiesta: «Se l'indirizzo può essere usato, riceverai i messaggi di conferma». Se l'email è già di un altro accesso non parte nessun messaggio e non lo si dice.
- Registro: una riga per richiesta, conferma dalla vecchia, conferma dalla nuova, completamento e rifiuto, in ogni azienda di cui la persona fa parte, con le email mascherate (n•••@dominio.it). Mai password, mai link.
- Chi non ha più accesso alla vecchia email non può cambiarla da solo: lo fa l'amministratore, fuori da questo intervento.
