# Email di accesso: il link deve portare a scegliere la password

Solo lettura eseguita. Nessun file, dato o impostazione è stato cambiato e nessuna email è stata inviata.

## 1. Cosa ho trovato (percorso di ogni link)

| Email | Dove punta il link oggi | Cosa succede |
|---|---|---|
| «Associa aziende» (Clienti → Associa aziende) | Indirizzo fisso `suitefficio.com/dashboard` | Chi non è collegato viene mandato alla pagina «Accedi» con email e password. Il link non contiene nulla che riconosca la persona. |
| Invito collaboratore | `/invito-collaboratore/<codice>` | Mostra l'invito; a chi non è collegato dice «Accedi o registrati, poi riapri questo link» e manda ad «Accedi» senza ricordare l'invito. |
| Invito di collegamento B2B | `/invito/<codice>` | Ricorda il codice, poi manda ad «Accedi / Registrati»; dopo la conferma dell'email torna all'invito. |
| «Password dimenticata» (Accedi e accesso piattaforma) | Chiede il ritorno su `/reset-password` | La pagina `/reset-password` legge correttamente il link, anche quando è scaduto. Se però il ritorno avviene sulla pagina iniziale del sito, nessuna parte dell'app lo riconosce. |

Fatti confermati leggendo il codice:

- L'email «Associa aziende» non crea alcun accesso e non contiene un link personale: è solo un avviso con il pulsante «Apri la tua Dashboard».
- Le email di sistema (conferma registrazione, password dimenticata) usano il modello predefinito: non esistono modelli personalizzati in questo progetto.
- «Password dimenticata» mostra sempre «Ti abbiamo inviato il link», anche quando per quell'email non esiste alcun accesso (in quel caso non parte nessuna email).
- Solo `/reset-password` sa gestire un link di recupero. La pagina iniziale `/` è una vetrina: se il link atterra lì, la persona viene collegata in silenzio oppure non vede nulla, e la password non viene mai chiesta.
- Il controllo generale dell'app ignora l'evento «recupero password»: reagisce solo ad accesso, uscita e modifica utente.
- La pagina «Link scaduto» non ha un comando per chiederne uno nuovo: dice solo di tornare ad «Accedi».

Non ancora confermato (lo verifica il primo passo): dove atterra davvero il link di «Password dimenticata» su suitefficio.com. Dalla bozza non posso leggere l'elenco degli indirizzi di ritorno autorizzati; se `/reset-password` non è tra quelli, il link ricade sulla pagina iniziale, che è esattamente il difetto descritto.

## 2. Dove atterra il link, caso per caso

| Caso | «Associa aziende» | «Password dimenticata» |
|---|---|---|
| Persona nuova (nessun accesso) | Pagina «Accedi». Non ha password e nessuno gliela chiede; deve capire da sola di premere «Registrati» e compilare nome, cognome, cellulare, password, poi confermare un'altra email. | Nessuna email parte, ma l'app dice di averla inviata. |
| Persona già registrata | Pagina «Accedi» (corretto), ma l'email non è precompilata e dopo l'accesso non c'è un richiamo alla richiesta. | L'email arriva. Se il ritorno è su `/reset-password` compare il modulo; se ricade sulla pagina iniziale entra senza che venga chiesta la password. |
| Email già confermata | Come sopra. | Come sopra. |
| Registrata ma email mai confermata | «Accedi» risponde «Devi prima confermare l'email». | Il link conferma anche l'email; vale quanto sopra. |
| Link aperto su un altro dispositivo | Funziona, il link non dipende dal dispositivo. | Funziona, per lo stesso motivo. |
| Link già usato o scaduto | Non applicabile: non è un link personale (la richiesta scade dopo 14 giorni). | Su `/reset-password` compare «Link scaduto o già usato», senza comando per rifarlo. Se ricade sulla pagina iniziale non compare alcun messaggio. |

Nota: alcuni programmi di posta aprono i link in automatico per controllarli e così «consumano» un link che vale una sola volta. La correzione qui sotto ne tiene conto.

## 3. Correzione proposta (piccola, in tre passi separati)

Ogni passo si ferma e aspetta il tuo ok prima del successivo.

### Passo 1 — «Password dimenticata» porta sempre a «Scegli la tua password»

1. Verifica nella bozza, con un utente inventato e senza inviare email, dove atterra il link e cosa mostra la pagina (nuovo, già usato, scaduto).
2. Ovunque atterri un link di recupero (anche sulla pagina iniziale), l'app porta a `/reset-password`.
3. La pagina si intitola «Scegli la tua password»; dopo il salvataggio si entra e si arriva alla Dashboard, dove ci sono le aziende da confermare.
4. «Link scaduto o già usato»: campo email e pulsante **«Inviami un nuovo link»** direttamente lì.
5. Il messaggio dopo «Password dimenticata» diventa: «Se questa email ha un accesso, riceverai il link», così non promette un'email che non parte.

### Passo 2 — Email «Associa aziende»

Al momento dell'invio il sistema guarda se l'email destinataria ha già un accesso con password:

- **Non ce l'ha** → viene preparato un accesso senza password e il pulsante dell'email diventa **«Scegli la tua password»**. Il link apre una pagina con il pulsante «Continua» (così la posta che apre i link da sola non lo consuma), poi nuova password, poi Dashboard con le aziende da confermare.
- **Ce l'ha già** → il pulsante resta **«Accedi»**, con l'email già scritta nella pagina di accesso; dopo l'accesso si arriva alla Dashboard.
- Link scaduto o già usato → stessa schermata del passo 1 con «Inviami un nuovo link».

### Passo 3 — Inviti (collaboratore e collegamento B2B)

Stessa regola del passo 2, riusando lo stesso meccanismo; dopo la password o l'accesso la persona torna all'invito da accettare, senza doverlo riaprire.

## 4. Regole rispettate

- La password la sceglie solo la persona. Il fornitore non la vede e non la decide.
- Nessuna password nell'email, nei registri o nello storico: nell'email c'è solo un link monouso.
- Nessun accesso alle aziende prima della conferma dalla Dashboard: il link serve solo a entrare.
- Nessun invio reale e nessun dato reale durante il lavoro. Prove con email e utenti inventati della bozza; solo dopo il tuo ok, una prova con una tua email personale.
- Nessuna parte esistente viene eliminata.

## 5. Da sapere prima di approvare

- **Serve una piccola modifica al database** (passo 2): la funzione che prepara l'invio deve dire anche se il destinatario ha già una password. Non cambia tabelle né dati. Vale solo nella bozza finché non la accetti; accettandola arriva nell'app senza altri passaggi.
- **Durata del link «Scegli la tua password»**: è breve (di norma un'ora), mentre la richiesta di associazione vale 14 giorni. Oltre quel tempo la persona preme «Inviami un nuovo link». Se preferisci una durata più lunga, è un'impostazione da cambiare a parte.
- **Rischio da accettare**: se il fornitore scrive un'email sbagliata, quella persona riceve il link e può creare un accesso; resta però senza aziende finché non conferma, e la conferma è registrata.
- Se la verifica del passo 1 mostra che il ritorno su `/reset-password` non è autorizzato per suitefficio.com, il punto 2 lo risolve comunque dentro l'app.

## Dettagli tecnici

- Passo 1: `src/routes/__root.tsx` (evento `PASSWORD_RECOVERY` e frammento `type=recovery` / `error_code=otp_expired` → `/reset-password`), `src/routes/reset-password.tsx` (titolo, `token_hash` + `type` con `verifyOtp` al clic su «Continua», schermata scaduto con `resetPasswordForEmail`, destinazione dopo il salvataggio), `src/routes/auth.tsx` e `src/routes/piattaforma-accesso.tsx` (solo testo del messaggio), parametro `email` in `/auth`.
- Passo 2: nuova versione di `reserve_customer_link_email` (SECURITY DEFINER, `search_path = public`) che aggiunge all'esito `recipientHasPassword` letto da `auth.users`; `src/lib/customer-link.functions.ts` genera il link lato server con il client privilegiato (`generateLink` di tipo invito o recupero, senza invio da parte del sistema) e lo passa al modello `associazione-aziende.tsx`; origine sempre `https://suitefficio.com`.
- Passo 3: stesso aiuto in `collaborator-invite-email.functions.ts` e `invitation-email.functions.ts`; `invito-collaboratore.$token.tsx` ricorda il codice come fa già `/invito/$token`.
- Da controllare in costruzione: che la creazione di un accesso senza nome e cellulare non blocchi il profilo (nella bozza non risulta alcun automatismo su `auth.users`).
- Test: regola «ha password → Accedi, non ha password → Scegli la tua password» come funzione pura con test; prove nel browser con utenti inventati per nuovo, esistente, scaduto, già usato.
