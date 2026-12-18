# Account: cambio email con conferma sulla nuova e blocco dalla vecchia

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

- il suo messaggio non può contenere il pulsante «Blocca» per la vecchia email;
- risponde con un errore diverso quando l'email è già usata, quindi rivela se un'email esiste;
- non offre un comando per annullare una richiesta in sospeso;
- senza una rotta dedicata, il messaggio parte con il modello predefinito.

Proposta: **l'indirizzo resta custodito solo dal sistema di accesso** (nessuna copia nell'app), ma richiesta, due messaggi, conferma e blocco li governa l'app. Al momento della conferma il server chiede al sistema di accesso di sostituire l'indirizzo, già verificato. Così la vecchia email non deve confermare nulla.

## Percorso per la persona

```text
Account → «Cambia email» → nuova email + password attuale
        │
        ├─ alla NUOVA: «Conferma la nuova email» (link valido 24 ore)
        └─ alla VECCHIA: «È stata chiesta la modifica… Se non sei stato tu, blocca»

Conferma dalla nuova  → l'email di accesso cambia; il blocco resta valido 24 ore
Blocco dalla vecchia  → prima della conferma: richiesta annullata, l'email resta com'è
                        entro 24 ore dalla conferma: l'email torna quella vecchia
                        (nessun dispositivo scollegato, password invariata)
```

- Finché la nuova email non conferma, l'accesso resta sulla vecchia.
- Una sola richiesta aperta per persona: una nuova richiesta annulla la precedente. Dalla pagina Account si vede «In attesa di conferma su …» con «Annulla richiesta».
- I due link aprono una pagina con un pulsante da premere: il link da solo non fa nulla, così i controlli automatici della posta non confermano né bloccano per errore.
- Risposta sempre uguale dopo la richiesta: «Se l'indirizzo può essere usato, riceverai un link di conferma». Se l'email è già di un altro accesso non parte nessun messaggio e non lo si dice.
- Il blocco non scollega nessun dispositivo e non tocca la password. Nella pagina dopo il blocco compare solo un consiglio, non obbligatorio: «Per sicurezza ti consigliamo di cambiare la password», con collegamento ad Account.
- Registro: una riga per richiesta, conferma e blocco, in ogni azienda di cui la persona fa parte, con le email mascherate (n•••@dominio.it). Mai password, mai link.
