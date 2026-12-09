## Piano tecnico proposto — NON implementato

### Tabelle nuove, separate dai dati operativi

| Tabella proposta | Campi / scopo |
|---|---|
| `push_user_preferences` | `company_id`, `user_id`, `enabled`, `switched_off_types`, `updated_at`; unica per utente/azienda |
| `push_devices` | `company_id`, `user_id`, `device_id`, token FCM protetto, piattaforma, `enabled`, `last_seen_at`, `revoked_at` |
| `push_order_events` | `id`, azienda venditrice, `order_id`, `event_type`, `event_key`, `source`, `actor_user_id` nullable, orari; UNIQUE azienda/chiave |
| `push_deliveries` | evento, azienda, utente, dispositivo, stato, tentativi, prossimo tentativo, lease, orario invio, codice errore; UNIQUE evento/utente/dispositivo |

RLS su tutte: `company_id = get_user_company_id()`, controllo aggiuntivo `user_id = auth.uid()` per preferenze/dispositivi, appartenenza attiva verificata. Le RPC ricavano l’azienda dall’appartenenza autenticata, non da un `company_id` arbitrario del browser. Grant espliciti, nessun accesso anonimo; eventi/coda non scrivibili dal browser; token mai nei log o visibili ad altri utenti. Nessuna cancellazione a cascata.

### Funzioni nuove

- `push_allowed_types(member_id)`: ruoli da `company_members` + `company_member_roles`, unione senza duplicare utenti; unica regola dei destinatari.
- `push_settings`, `manage_push_preferences`, `register_push_device`, `revoke_push_device`: appartenenza e proprietà verificate; nessun ruolo nuovo.
- `_enqueue_order_push`: azienda dalla relazione, cliente dall’acquirente, numero dall’ordine; evento+destinatari atomici, autore escluso. Chiave unica per ordine/tipo; per richieste include `request_id`.
- `_push_on_order`, `_push_on_preparation_event`, `_push_on_delivery_document`, `_push_on_change_request`: helper trigger aggiuntivi.
- `claim_push_deliveries`, `finish_push_delivery`: solo servizio di invio, lease e retry limitati; ricontrollo ruoli, appartenenza, preferenze e revoche prima dell’invio.

Funzioni DB `SECURITY DEFINER SET search_path = public`, revoche PUBLIC/anon e helper interni non esposti. Firebase chiamato **fuori dalla transazione**, mai da trigger; credenziali nei segreti. Nuovo servizio protetto, senza modificare endpoint/RPC Incassi, Danea o Preparazione.

### Trigger aggiuntivi e campi osservati

Tutti AFTER INSERT/UPDATE, salvo eventi/richieste solo AFTER INSERT.

| Tabella esistente | Condizione | Avviso / autore |
|---|---|---|
| `purchase_orders` | primo `sent_at`, stato inviato, relazione verificata; escluso `origin='telefonico_ddt'` | Inserito; autore autenticato/creatore verificato |
| `purchase_orders` INSERT | `origin='telefonico_ddt'`, `source_document_id` presente | Preparato sempre; `created_by` |
| `order_preparation_events` INSERT | `action IN ('take','assign')`, `assigned_member_id` valorizzato | Primo In preparazione; `actor_user_id` |
| stessa tabella | `action='ready'` | Preparato; `actor_user_id` |
| `supplier_delivery_documents` | `doc_type='ddt'`, `link_status='collegato'`, `purchase_order_id`; primo arrivo/collegamento che rende Pronto | Preparato, stessa chiave del pulsante |
| stessa tabella | primo `in_carico_at` non NULL sul DDT collegato | In consegna |
| stessa tabella | passaggio a `consegna_stato='consegnato'`; orario `consegna_at` | Consegnato |
| `purchase_order_change_requests` INSERT | nuova richiesta `status='in_attesa'`, chiave `id` | Richiesta; `requested_by`, mai `note` |

Primo inserimento già in carico/consegnato: prima acquisizione del fatto, escluso storico. Collegamento successivo di un DDT già in carico/consegnato: Preparato, senza inventare nuove transizioni di consegna. Nessuna modifica alle righe `purchase_order_items`.

### Rischi prima dell’ok

1. **Autore Incassi mancante:** il contratto non trasmette l’identificativo dell’autore/trasportatore e Hub non lo conserva. Per gli eventi Hub possiamo escludere l’autore certo; per Incassi **non è garantibile** senza una corrispondenza certa già disponibile. `auth.uid()` del servizio non identifica il trasportatore. Non invento un autore né modifico il ponte: questo limite richiede una decisione prima della fase vera.
2. **Pronto da preventivo:** `_order_preparation_stage` considera qualsiasi documento collegato, senza filtro `doc_type`. Il nuovo avviso considera solo DDT, come richiesto; non cambia la regola esistente. Un preventivo può rendere Pronto la schermata senza questo avviso.
3. **Errori assorbiti:** evento+destinatari in sub-blocco con rollback delle sole scritture push e restituzione NEW. Intercettare anche cancellazione query/assertion failure, non solo `WHEN OTHERS`; nessuna chiamata esterna. Questo isola gli errori intercettabili delle notifiche, non protegge da guasto DB, timeout dell’intera transazione o connessione interrotta. Possibile avviso perso: diagnosi minimali e recupero leggendo le sorgenti, scrivendo solo la coda push.
4. **Storico:** punto di attivazione e baseline nelle sole nuove tabelle, nessun invio retroattivo o aggiornamento operativo. Il telefonico davvero nuovo avvisa sempre, anche con DDT vecchio già in carico.
5. **Rete:** UNIQUE evita doppioni nella coda, ma FCM può accettare un invio e perdere la risposta. `event_id` per deduplicazione sul dispositivo, retry limitati e token scaduti disattivati; non promettere consegna esattamente una volta su ogni telefono.
6. **Più DDT:** un avviso per ordine/tipo; il primo DDT collegato consegnato notifica, senza attestare carico magazzino o conclusione di tutte le consegne parziali. Chiusura automatica invariata.
7. **Privacy:** cliente/numero possono apparire sul telefono bloccato. Mai importi/nota; non riusare i testi delle notifiche interne esistenti, che possono contenere la nota cliente.

### Collaudo e risultato attuale

Prima dell’attivazione: ruoli multipli, autore, spegnimenti/revoche; `ready→DDT` e inverso concorrenti; telefonico con DDT già in carico; take/assign ripetuti; consegnato/non consegnato; storico/ritrasmissioni; richieste distinte; errore forzato della coda senza cambiare il risultato operativo. Prove reali solo autorizzate su dati di prova 3 EMME, mai altre aziende o invii reali non autorizzati.

**Questa fase:** 19 test passati; anteprima verificata a 390/1280 px con identità dimostrativa: sei tipi, default 6/2/1, spegnimento e prova finta; nessun allargamento/errore JavaScript.

File toccati in `src/components/settings-mockup/`: `push-notification-rules.ts` (+49/−4 righe), test (+54/−3), `push-notifications-mockup.tsx` (+3/−9); inoltre `roadmap.md` (+2/−1) e i tre segmenti del piano. **Nessuna funzione DB creata, nessuna pubblicazione. La fase reale attende il tuo ok e la decisione sull’autore Incassi.**
