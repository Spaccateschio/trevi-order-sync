# Correzioni al passo 1 — Dashboard amministratore

Solo aggiunte. Nessun dato reale, nessuna copia di pagine, nessuna chiamata a Incassi, nessuna email. Tutto il resto del passo 1 resta com'è.

## 1) Personalizza i riquadri della Dashboard amministratore

Cosa vedrai
- Pulsante «Personalizza» accanto ad «Aggiornato alle…». Apre un pannello con un elenco di riquadri; per ognuno: interruttore mostra/nascondi e frecce su/giù. In fondo «Ripristina».
- Riquadri in elenco, in due gruppi (ognuno si riordina al proprio interno):
  - Numeri in alto: Spese, Fatture e documenti, Da pagare, Liste realizzate, Inventari fatti.
  - Sezioni: Grafico spese per azienda, Schede per azienda, Prodotti più acquistati, Chi ha fatto cosa (resta «In arrivo»), Movimenti recenti.
- Predefinito: tutto visibile, nell'ordine di oggi. Un riquadro nuovo aggiunto in futuro compare in fondo, visibile.
- Tasti alti almeno 40 px su telefono; frecce e interruttori raggiungibili con Tab, attivabili con Invio/Spazio, con nome letto dagli screen reader («Sposta su Movimenti recenti»); la prima freccia su e l'ultima giù sono disattivate.
- Solo presentazione: nessun dato cambia, nessuna lettura in più.

Dove si salva (meccanismo già esistente, riusato)
- Verificato: la personalizzazione della Home normale usa `user_home_preferences` (una riga per persona **e azienda**, scritta da `save_home_preferences`): non va bene qui, perché l'ambito «Tutte» non ha un'azienda.
- Riuso `user_grid_preferences`, già usata per le scelte di visualizzazione delle liste: campi `user_id`, `grid_key`, `device_class` ('desktop' | 'tablet' | 'smartphone'), `columns` (json), `sort`, `updated_at`; una riga per persona + chiave + tipo di dispositivo; ognuno legge e scrive solo le proprie righe (regole già presenti).
- Nuova chiave `grid_key = 'admin-dashboard'`, con `columns = { order: [...], hidden: [...], at }`. Nessuna modifica al database.
- Conseguenza del meccanismo esistente: la scelta è separata per computer, tablet e telefono (su telefono puoi tenere meno riquadri che sul computer). Copia sul dispositivo come fanno già le altre scelte, così la pagina non «salta» all'apertura.

## 2) Persone e ruoli (ambito «Tutte»)

### a) Clic sulle pillole delle aziende
- Verificato adesso con l'account d'esempio (gruppo@example.com), a 1280 px, alla larghezza della tua finestra (841 px) e su telefono con tocco: il clic su «Osteria del Ponte Snc» mostra solo quell'azienda e «Tutte» le rimostra. Nessun errore registrato nella tua anteprima. **Non sono riuscito a riprodurre il difetto**, quindi non posso indicarne la causa certa.
- Cosa ho visto che può confondere: la pillola scelta cambia colore in modo poco evidente e la scelta vive solo nella pagina (si perde ricaricando o cambiando voce).
- Correzione proposta, stesso componente (`AllCollaborators`), nessuna copia:
  1. la scelta va nell'indirizzo (`?ambito=tutte&azienda=<id>`), così resta dopo ricarica e ritorno; un id non tuo viene ignorato e si torna a «Tutte»;
  2. pillola scelta ben evidente, con il pallino colorato dell'azienda (stessi colori del menu) e il numero di persone;
  3. riprovo alla tua larghezza e su telefono. Se dopo questo a te ancora non reagisce, mi serve sapere dove clicchi esattamente (pillole in alto, titolo del riquadro o nomi nel menu a sinistra).

### b) «Il titolare non è ancora stato assegnato»
Cosa ho trovato
- Il titolare è la riga di `company_ownerships` (`company_id`, `owner_member_id`, `assigned_by`, `assigned_at`). L'unica funzione che la scrive è `initialize_company_owner(_member_id, _expected_user_id)`, eseguibile solo dal servizio interno: **nessun punto dell'app la chiama**.
- `register_company` (creazione azienda) crea l'appartenenza e il ruolo amministratore ma **non** assegna il titolare.
- `_customer_link_new_company` (azienda nuova creata alla conferma dell'associazione) fa lo stesso: amministratore sì, titolare no. `decide_customer_link`, per un'azienda esistente senza titolare, si ferma con «Questa azienda non ha un titolare registrato».
- Per questo i titolari delle aziende reali sono stati impostati a mano nei giorni scorsi. Nella bozza, i dati d'esempio assegnano il titolare solo a 2 aziende su 9: le tre di gruppo@example.com non ce l'hanno.
- Gli inviti (`create_collaborator_invitation`, `resend_…`, `revoke_…`, `accept_collaborator_invitation`) richiedono il titolare attivo: **questa regola non la tocco**.

Proposta (due parti separate)
- **B — subito, senza toccare il database dell'app:** nei dati d'esempio della bozza gruppo@example.com diventa titolare di Trattoria Da Lino, Osteria del Ponte e Hotel Belvedere. Vale solo in questa bozza e nelle bozze future; non arriva mai nell'app.
- **A — modifica al database, la registro solo dopo il tuo ok:**
  1. `register_company`: chi crea l'azienda ne diventa titolare nello stesso passaggio.
  2. `_customer_link_new_company`: chi conferma l'associazione e fa nascere un'azienda nuova ne diventa titolare.
  3. Aziende che esistono già senza titolare: **non** rendo titolare «chi conferma», perché una persona appena aggiunta potrebbe prendersi un'azienda che ha già altri amministratori. Regola più sicura: diventa titolare solo se è l'unico amministratore attivo dell'azienda; negli altri casi resta com'è oggi e decidi tu.
  4. Nessun cambio a chi può invitare, ai ruoli o alle regole di accesso. Ogni assegnazione resta nel registro delle collaborazioni già esistente.
  - Nota: accettando la bozza, queste funzioni cambiate arrivano nell'app. Non includo alcuna correzione automatica dei dati esistenti: quante aziende reali sono oggi senza titolare lo conto prima e te lo dico, poi decidi se sistemarle.
- Nella pagina: in ogni riquadro azienda dove sei titolare compare «Invita», che apre l'invito esistente per quella sola azienda (nome, cognome, email, ruoli; email automatica già fatta). Dove non sei titolare resta la frase attuale, senza comando.

### c) Ruoli da questa pagina: cosa è già possibile
Regole già nel database (`manage_company_collaborator`), che la pagina rispetta:

| Azione | Amministratore non titolare | Titolare |
| --- | --- | --- |
| Dare/togliere Operatore e Trasportatore a chi non è amministratore | Sì | Sì |
| Disattivare/riattivare chi non è amministratore | Sì | Sì |
| Dare o togliere il ruolo Amministratore | No | Sì |
| Modificare o disattivare un altro amministratore | No | Sì |
| Invitare una persona nuova | No | Sì |
| Toccare il titolare | No | No (protetto) |

Quindi già oggi imposti da qui i ruoli operativi di tutte le tue aziende; per amministratori e inviti serve essere titolare di quell'azienda. Non cambio queste regole.

## Ordine dei lavori
1. Pillole in Persone e ruoli (2a).
2. Dati d'esempio con titolare (2b-B) e comando «Invita» nei riquadri.
3. «Personalizza» (1).
4. Solo con il tuo ok: modifica alle funzioni del titolare (2b-A).

## Cosa NON tocco
- Regola «invita solo il titolare», ruoli, regole di accesso, `manage_company_collaborator`.
- Menu dell'ambito «Tutte», selettore di ambito, cambio azienda, Home normale e sua personalizzazione (`user_home_preferences`).
- Numeri e letture della Dashboard (`admin_companies_summary`): nessuna lettura nuova.
- Lista, Inventario, Ordini, Danea, Incassi, email.
- Dati reali: nessuna prova su aziende vere.

## Dettagli tecnici
- Nuovo `src/lib/admin-dashboard-layout.ts` (regole pure: chiavi dei riquadri, ordine predefinito, pulizia di chiavi sconosciute, sposta su/giù, ripristina) con test accanto; lettura/scrittura su `user_grid_preferences` dal browser con la sessione dell'utente, come `use-display-density.ts`.
- `admin-companies-summary-page.tsx`: i riquadri vengono disegnati nell'ordine scelto; pannello «Personalizza» con i componenti già in uso (Sheet su telefono, Dialog su computer).
- `persone-e-ruoli.tsx`: `validateSearch` accetta anche `azienda` (facoltativo); `AllCollaborators` riceve scelta e comando dal chiamante; la pagina Azienda → Collaboratori continua a funzionare come oggi.
- `db/seed.sql`: tre righe in `company_ownerships` per i membri d'esempio delle tre aziende di gruppo@example.com.
- Migrazione (solo dopo ok): `CREATE OR REPLACE` di `register_company` e `_customer_link_new_company` che chiamano l'assegnazione del titolare dentro la stessa transazione; `SECURITY DEFINER`, `search_path = public`; nessuna tabella, colonna o permesso nuovo.
- Controlli: test delle regole di ordinamento; prova in anteprima con gruppo@example.com (clic pillole, invito da titolare senza invio reale, personalizzazione salvata e ripristinata) su computer e telefono.
