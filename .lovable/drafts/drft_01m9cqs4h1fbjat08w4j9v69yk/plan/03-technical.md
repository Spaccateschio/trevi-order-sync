## Piano tecnico proposto — NON implementato

### Tabelle nuove, separate dai dati operativi

| Tabella proposta | Campi principali / scopo |
|---|---|
| `push_user_preferences` | `company_id`, `user_id`, `enabled`, `switched_off_types`, `updated_at`; unica per utente/azienda |
| `push_devices` | `company_id`, `user_id`, `device_id`, token FCM protetto, piattaforma, `enabled`, `last_seen_at`, `revoked_at`; scollegamento senza cancellare appartenenze |
| `push_order_events` | `id`, `company_id` venditrice, `order_id`, `event_type`, `event_key`, `source`, `actor_user_id` nullable, `occurred_at`, `created_at`; registro idempotente, nessun payload operativo integrale |
| `push_deliveries` | `event_id`, `company_id`, `user_id`, `device_id`, `status`, tentativi, `next_attempt_at`, lease, `sent_at`, codice errore non sensibile; UNIQUE evento/utente/dispositivo |

RLS su tutte; isolamento tramite `company_id = get_user_company_id()` coerente con l’azienda attiva, controllo aggiuntivo `user_id = auth.uid()` per preferenze/dispositivi, verifica dell’appartenenza attiva e revoche. Nessun `company_id` arbitrario dal browser: le RPC ricavano l’azienda dall’appartenenza autenticata. Grant espliciti nella stessa migrazione; nessun accesso anonimo; eventi/coda non scrivibili dal browser; token mai esposti ad altri utenti e mai nei log. Nessuna cancellazione a cascata.

### Funzioni nuove

- `push_allowed_types(member_id)`: ricava azienda e ruoli da `company_members` + `company_member_roles`; unione dei ruoli esistenti. È la regola riutilizzabile dei destinatari.
- `push_settings(member_id)` / `manage_push_preferences(member_id, ...)` / `register_push_device(member_id, ...)` / `revoke_push_device(member_id, device_id)`: solo la persona autenticata, controllo appartenenza; nessun ruolo nuovo.
- `_enqueue_order_push(order_id, type, source, actor_user_id, request_id)`: azienda dalla relazione dell’ordine, cliente dall’acquirente, numero dall’ordine; evento unico e destinatari senza autore, nel medesimo blocco atomico. Per richieste, la chiave comprende `request_id`; per i cinque passi è una sola per ordine/tipo.
- `_push_on_order()`, `_push_on_preparation_event()`, `_push_on_delivery_document()`, `_push_on_change_request()`: funzioni trigger **aggiuntive** e non bloccanti.
- `claim_push_deliveries(...)`, `finish_push_delivery(...)`: riservate al servizio di invio; lease e vincoli evitano elaborazione concorrente. Ricontrollo appartenenza, ruoli, preferenze e revoca dispositivo prima dell’invio.

Funzioni DB `SECURITY DEFINER SET search_path = public`, EXECUTE revocato a PUBLIC/anon; helper interni non esposti agli utenti. Autorizzazione del servizio prima di qualunque accesso privilegiato. Firebase viene chiamato **fuori** dalla transazione operativa, mai da un trigger. Credenziali solo nei segreti. Si aggiunge il futuro servizio di invio, senza modificare endpoint/RPC Incassi, Danea o Preparazione.

### Trigger aggiuntivi e campi esatti

| Tabella esistente osservata | Condizione proposta | Avviso |
|---|---|---|
| `purchase_orders`, AFTER INSERT/UPDATE | `sent_at` acquisito per la prima volta, stato inviato, relazione venditrice verificata; `origin <> 'telefonico_ddt'` | Inserito |
| `purchase_orders`, AFTER INSERT | `origin = 'telefonico_ddt'`, `source_document_id` presente; autore `created_by` | Preparato sempre, indipendente da presa in carico preesistente |
| `order_preparation_events`, AFTER INSERT | `action IN ('take','assign')`, `assigned_member_id` valorizzato; autore `actor_user_id` | Primo In preparazione |
| `order_preparation_events`, AFTER INSERT | `action = 'ready'`; autore `actor_user_id` | Preparato |
| `supplier_delivery_documents`, AFTER INSERT/UPDATE | DDT effettivamente collegato (`doc_type='ddt'`, `link_status='collegato'`, `purchase_order_id`), primo collegamento/arrivo che rende Pronto | Preparato, chiave condivisa col pulsante |
| stessa tabella | nuovo `in_carico_at` non NULL su DDT già collegato / primo arrivo con questo fatto | In consegna |
| stessa tabella | esito passa a `consegna_stato='consegnato'` / primo arrivo con questo esito, DDT collegato; orario `consegna_at` | Consegnato |
| `purchase_order_change_requests`, AFTER INSERT | nuova richiesta `status='in_attesa'`, chiave `id`; autore `requested_by` | Richiesta di modifica, senza leggere `note` per il messaggio |

Per documenti collegati successivamente già in carico/consegnati, non inventare una nuova presa in carico/consegna: il collegamento produce Preparato; gli altri avvisi riguardano fatti nuovi, non una ricostruzione automatica dello storico. Nessuna modifica alle righe `purchase_order_items`.

### Rischi e limiti da conoscere prima dell’ok

1. **Autore Incassi non disponibile:** il contratto attuale non trasmette l’identificativo del trasportatore/autore; `supplier_delivery_documents` non lo conserva. Per `ready`, `take`, `assign`, telefonico e richiesta possiamo escludere l’autore certo. Per gli aggiornamenti automatici Incassi **non possiamo garantire questa esclusione** senza una corrispondenza certa già disponibile. `auth.uid()` del servizio non identifica il trasportatore. Non modifico il ponte e non invento un autore: questo punto va risolto/confermato prima della fase vera.
2. **Pronto da documento:** la regola attuale `_order_preparation_stage` considera qualsiasi documento collegato, senza filtro `doc_type`; per il nuovo avviso useremo solo DDT come richiesto, senza cambiare gli stati esistenti. Un preventivo collegato può dunque rendere Pronto la schermata senza un nuovo avviso da DDT: differenza esistente da segnalare, non da correggere in questo intervento.
3. **Errori dei trigger:** inserimento di evento+destinatari in un sub-blocco con gestione degli errori e rollback delle sole scritture push; il trigger restituisce NEW. Nessuna chiamata esterna. Gestire esplicitamente anche cancellazione query/assertion failure, non solo `WHEN OTHERS`. Questo evita di far fallire il salvataggio per gli errori delle notifiche intercettabili; non può garantire il salvataggio contro guasto del database, timeout dell’intera transazione o connessione interrotta. Un errore assorbito può perdere l’avviso: diagnosi minimali senza token, note o importi, ed eventuale recupero read-only delle sorgenti con scritture solo nella coda push.
4. **Storico e attivazione:** definire un punto di attivazione e una baseline nella sola nuova tabella per non inviare gli ordini/DDT vecchi quando vengono ritrasmessi. Nessun aggiornamento di dati operativi, nessun invio retroattivo. Un telefonico davvero nuovo dopo l’attivazione deve avvisare sempre, anche con DDT vecchio già in carico.
5. **Doppioni di rete:** UNIQUE elimina eventi e destinatari duplicati; FCM può comunque accettare un invio e perdere la risposta. Includere `event_id` e deduplicare sul dispositivo; non promettere consegna «esattamente una volta» su ogni sistema operativo. Token scaduti disattivati, retry limitati.
6. **Più DDT per ordine:** un avviso per ordine/tipo. Il primo DDT collegato con esito consegnato produce l’avviso previsto; non significa carico magazzino completato né che tutte le eventuali consegne parziali siano concluse. La chiusura automatica e la merce restano invariate.
7. **Privacy:** il cliente e il numero ordine possono apparire sulla schermata bloccata del telefono; restano esclusi importi e note. Non riutilizzare il corpo delle notifiche interne esistenti, che può contenere la nota cliente.

### Verifiche prima di attivare la fase reale

Ruoli singoli/multipli, autore escluso, interruttori e dispositivi revocati; `ready→DDT` e `DDT→ready` concorrenti; telefonico nuovo con DDT già in carico; primo take/assign e riassegnazioni; presa in carico distinta da consegnato/non consegnato; ritrasmissioni/storico; richieste distinte; errore forzato nella coda senza variazione del risultato operativo. Prove reali solo autorizzate su dati di prova di 3 EMME, mai su aziende reali, e nessun invio reale senza autorizzazione.

## Risultato di questa fase

19 test automatici passati. Anteprima verificata a 390 e 1280 px con identità dimostrativa: sei avvisi, default 6/2/1 per amministratore/operatore/trasportatore, spegnimento e notifica di prova solo finta, nessun allargamento o errore JavaScript.

File applicativi toccati: `push-notification-rules.ts`, `push-notification-rules.test.ts`, `push-notifications-mockup.tsx` (tutti in `src/components/settings-mockup/`), più `roadmap.md` e i tre segmenti del piano. **Nessuna funzione DB creata e nessuna pubblicazione. La fase reale resta in attesa del tuo ok e della decisione sul limite dell’autore Incassi.**
