# Conferma delle aziende lato cliente e ritorno al fornitore — solo anteprima

Dati finti, nessuna migrazione, nessuna scrittura, nessuna email vera, solo aggiunte. Lo stato vive in memoria nella scheda aperta e si azzera ricaricando.

## 0. Pulizia dei dati d'esempio (primo passo)
Verificato ora: i valori reali dei tre clienti sono in due punti di questa bozza.
- Dati di esempio della bozza: ALDER SRL, RIPOSATI GIOVANNI SAS, RIPOSATI GIOVANNI SRL diventano P.IVA `00000000001`, `00000000002`, `00000000003` e codici `EX001`, `EX002`, `EX003`; nomi invariati. Aggiorno anche le tre righe già presenti nei dati della bozza.
- Anteprima «Locali e più aziende» (`sites-preview.tsx`): stesse P.IVA finte e indirizzi inventati al posto di Via delle Muratte.

Dubbi, con la mia scelta:
- Due test più vecchi, non di questa bozza, usano «ALDER» con il codice `0758` (`phone-order-ddt-logic.test.ts`, `ddt-import.test.ts`). **Li sostituisco** con `EX001`: sono solo valori di prova.
- I piani già approvati e archiviati di questa bozza riportano P.IVA, codici e indirizzi veri, perché erano la verifica sui dati reali che avevi chiesto. **Non li tocco**: dimmi se vuoi ripulire anche quelli.

## 1. Pagina del cliente
Indirizzo `/conferma-aziende-anteprima`, dentro l'app (serve l'accesso, così non è raggiungibile da fuori).

- Titolo: «Trevi Fruit Srl vuole collegare queste aziende al tuo accesso (email: X)».
- Per ogni azienda solo denominazione, P.IVA e fornitore. Nessun acquisto, prezzo o ordine.
- Ogni azienda ha la spunta attiva. Togliendola compare subito «Motivo» obbligatorio (Non è la mia azienda / Non conosco questo fornitore / L'email è sbagliata / Altro) e una nota, obbligatoria solo con «Altro».
- In fondo «Messaggio per il fornitore», facoltativo.
- Pulsante: «Conferma N aziende»; con nessuna spunta diventa «Rifiuta tutte». Resta spento finché manca un motivo.
- Dopo l'invio: riepilogo di confermate, rifiutate (con motivo) e in attesa.

## 2. Aziende già collegate con un altro utente
- La riga ha la spunta spenta e la scritta «Richiede la conferma dell'amministratore attuale (a@alder.it)». Dopo l'invio resta «In attesa dell'amministratore attuale».
- L'azienda la cui email attuale è proprio quella scelta come titolare si conferma normalmente.
- Nella stessa pagina, in alto, un selettore «Guarda come»: nuovo titolare oppure amministratore attuale di ciascuna azienda. La seconda vista è una schermata semplice: «Trevi Fruit Srl chiede di unire la tua azienda all'accesso X», con **Approva** o **Rifiuta** e motivo obbligatorio.

## 3. Ritorno al fornitore
- **Campanello**: per ogni risposta una voce finta, ad esempio «ALDER SRL: confermata» oppure «RIPOSATI GIOVANNI SAS: rifiutata — Non è la mia azienda: "sono un altro gruppo"», più una voce con il messaggio per il fornitore se scritto. Toccandola si apre Clienti. Le voci finte portano l'etichetta «Anteprima»; letto e archiviato restano nella scheda, senza toccare le notifiche vere.
- **Pagina Clienti, colonna Collegamento**: In attesa / Confermata / Rifiutata. Il motivo compare al passaggio del mouse e in Azioni → «Vedi risposta» (motivo, nota, messaggio).
- Solo le aziende confermate entrano nel gruppo colorato e contano in «Collegato · N».
- Azioni → «Correggi email e reinvia» sulle rifiutate e in attesa: riapre la finestra con i dati già scelti, la richiesta torna «In attesa».
- **Cambio rispetto a oggi**: dopo «Conferma» nella finestra «Associa aziende» i clienti non diventano più subito «Collegato», ma «In attesa». Un'azienda già collegata con la sua email resta «Collegato» e mostra accanto «unione in attesa».

## 4. Come si prova
- In Clienti, sulla barra della selezione e in Azioni delle righe in attesa, il comando **«Simula risposta del cliente»** (etichetta Anteprima) apre la pagina del cliente sulla richiesta appena creata, senza ricaricare.
- Aprendo la pagina del cliente direttamente, senza una richiesta in memoria, mostra una richiesta d'esempio con ALDER e i due RIPOSATI, così si può vedere anche da sola.

## Scelte mie
- Una richiesta per email del titolare; un nuovo invio alla stessa email sostituisce quello in attesa.
- «Rifiuta tutte» chiede comunque un motivo per ogni azienda, come hai indicato.
- L'amministratore attuale, se rifiuta, dà un motivo con lo stesso menu.
- Nessun limite di tempo o scadenza dell'invito nell'anteprima.
- Il lato cliente vero (invito via email, accesso unico alle aziende) resta fuori: qui si vede solo il comportamento.

## Dettagli tecnici
File nuovi:
- `src/lib/company-link-requests.ts` — regole pure: stati per azienda (`in_attesa`, `in_attesa_amministratore`, `confermata`, `rifiutata`), `needsCurrentAdmin`, `validateResponse` (motivo obbligatorio, nota obbligatoria con «Altro»), `submitLabel` («Conferma N aziende» / «Rifiuta tutte»), `applyCustomerResponse`, `applyAdminDecision`, `notificationText`, `confirmedIds`.
- `src/lib/company-link-requests.test.ts` — test per ognuna delle regole sopra.
- `src/lib/company-link-requests-store.ts` — stato in memoria condiviso (`useSyncExternalStore`), modificato solo da azioni nel browser e con istantanea vuota lato server, così non si condivide nulla fra utenti.
- `src/components/companies/company-link-confirm-preview.tsx` — pagina del cliente e schermata dell'amministratore attuale.
- `src/routes/_authenticated/conferma-aziende-anteprima.tsx` — rotta.

File modificati, solo aggiunte:
- `src/components/navigation/notification-bell.tsx` — unisce alle notifiche vere le voci dell'anteprima; per queste letto/archivia agiscono solo sullo stato in memoria, nessuna chiamata.
- `src/components/companies/customer-records-panel.tsx` — stato della richiesta nella colonna, «Vedi risposta», «Correggi email e reinvia», «Simula risposta del cliente»; gruppi e colori calcolati sulle sole confermate.
- `src/components/companies/customer-link-preview-dialogs.tsx` — finestra «Vedi risposta» e precompilazione per il reinvio.
- `src/lib/sites-preview.ts` e test — i gruppi contano solo le aziende confermate.
- `db/seed.sql`, `src/components/locations/sites-preview.tsx`, i due test indicati al punto 0, `roadmap.md`.

Non toccati: tabelle, funzioni del database, inviti e relazioni reali, pagina Collegamenti, email.

## Verifica
- Test delle regole e ricerca nel progetto che non restino le P.IVA e i codici reali fuori dai piani archiviati.
- Prova nella bozza a 1280×1800 e 390×844: associa i tre clienti d'esempio → In attesa → pagina cliente con spunta spenta sulle aziende di un altro amministratore → una conferma, un rifiuto con motivo e messaggio → riepilogo → campanello con le voci → Clienti con Confermata/Rifiutata, «Vedi risposta», gruppo colorato solo sulle confermate → approvazione dell'amministratore attuale → reinvio. Controllo che non parta nessuna richiesta di scrittura.
- Alla fine: file e righe modificati.
