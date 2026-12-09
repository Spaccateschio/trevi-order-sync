# Modelli comunicazioni

Nessuna modifica fatta finora: solo letture della struttura. Niente pubblicazione, nessun invio reale.

## Parte 1 – Risposte alle sei domande (verificate)

### 1. Da dove arrivano i segnaposto

Aggancio cliente ↔ contabilità: `supplier_customer_relations.customer_record_id` → `customer_records.internal_reference` (codice Danea) = `hub_contab_*.customer_code` (confronto senza maiuscole e spazi), sempre con `seller_company_id` del fornitore. È lo stesso aggancio già usato da «Documenti e saldo».

| Segnaposto | Origine |
|---|---|
| [Dest. - Denominazione] | `customer_records.legal_name` |
| [Mitt. - Denominazione] | `companies.legal_name` del fornitore |
| [Data] | giorno dell'invio, nel fuso `company_settings.timezone` |
| [Elenco Pagamenti] | `hub_contab_documenti` del cliente, non annullati e non pagati: `numero` (+ `tipo`/`sottotipo`), `data`, `scadenza`, `residuo` |
| [Totale Pagamenti] | somma dei `residuo` dell'elenco |
| [Saldo] | `hub_contab_saldi.saldo` della riga con `totale = true` |
| [Numero documento], [Scadenza] | `hub_contab_documenti.numero` e `.scadenza` di UN documento: vedi «Da decidere» |

«Non pagato» – regola già esistente nell'app (pagina del cliente), che riuso identica: `annullato = false`, `residuo > 0` e `stato_pagamento` diverso da `pagato`. Residuo e stato arrivano già calcolati da Trevi Incassi: l'Hub non ricalcola nulla. `hub_contab_pagamenti` (data, importo, metodo, documento) contiene gli incassi registrati e non serve per il «non pagato». `hub_contab_versioni` tiene solo l'ultima versione applicata per cliente (`applied_at`).

Dati che mancano o sono incerti:
- IBAN / coordinate bancarie del fornitore: non esistono né in `companies` né in `company_settings`. Esiste solo `customer_records.our_bank` («Ns banca» di Danea, testo libero per cliente). Quindi niente segnaposto IBAN, salvo aggiungere in futuro un campo nelle impostazioni del fornitore.
- `scadenza` può essere vuota; esiste anche lo stato `fine_mese`. Nei dati di questa bozza le scadenze sono tutte vuote: sui dati veri va verificato prima del collegamento. «In scadenza / scaduto» si può calcolare solo per i documenti che hanno la data.
- Oggi il fornitore non ha una lettura diretta dei dati contabili dei propri clienti (le regole di accesso sono solo per il cliente; la Home usa una funzione dedicata). Per il collegamento vero servirà una nuova funzione di sola lettura.

Segnaposto in più possibili, perché il dato esiste già: [Dest. - Indirizzo] (`address_line`, `postal_code`, `city`, `province`), [Dest. - Referente] (`contact_name`), [Dest. - Partita IVA], [Dest. - Termini di pagamento] (`payment_terms`), [Mitt. - Indirizzo], [Mitt. - Telefono], [Mitt. - Email], [Mitt. - Partita IVA] (da `companies`), [Credito] (`hub_contab_saldi.credito`), [Dati aggiornati al] (`hub_contab_saldi.aggiornato_at`).

### 2. Clienti collegati
`supplier_customer_relations`: `seller_company_id`, `buyer_company_id`, `status` (in_attesa, attivo, sospeso, revocato, rifiutato), `seller_enabled`, `buyer_enabled`, `customer_record_id`. Collegato = `status = attivo`.
Recapiti in `customer_records`: `email`, `pec`, `phone`, `contact_name`. Non esiste un campo cellulare separato: l'importazione Danea unisce Tel. e Cell. in `phone`, che può quindi contenere due numeri o un fisso. Per WhatsApp il numero andrà controllato al momento dell'invio. (Esistono anche `companies.email` e `companies.phone` dell'azienda cliente.)

### 3. Campanella
`notifications` (`company_id`, `type`, `title`, `body`, `link`, `entity_id`): ogni riga è destinata a un'intera azienda e la leggono tutti i suoi collaboratori attivi. Nessun utente può scriverci direttamente: scrivono solo funzioni del database (eventi ordine, consegne, documenti contabili, richieste di modifica). `notification_reads` (`notification_id`, `user_id`, `read_at`, `dismissed_at`) è personale e si aggiorna con `mark_notifications_read` / `dismiss_notifications`. Per il quarto canale servirà una funzione nuova che scrive l'avviso per l'azienda cliente solo dopo aver verificato che chi invia è del fornitore e che il collegamento è attivo.

### 4. Invio email
Esiste già: servizio email di Lovable, dominio `notify.suitefficio.com` attivo, mittente «Trevi Fruit Order Hub <noreply@notify.suitefficio.com>», usato per inviti e richieste Vendo. Non servono credenziali nuove. Limiti e rischi:
- Il mittente è unico per tutta l'app: il fornitore comparirebbe nel nome e come indirizzo di risposta (`companies.email`), non come mittente proprio.
- Solleciti e avvisi sui propri documenti vanno bene. Ferie, cambio sede, problema tecnico sono ammessi come comunicazione una tantum non pubblicitaria, fino a 300 destinatari; testi promozionali non sono ammessi.
- In fondo a ogni email compare «annulla iscrizione», non rimovibile: chi lo usa non riceve più nessuna email dell'app (accesso escluso).
- PEC: il servizio non è una casella certificata. Scrivere a un indirizzo PEC da posta normale spesso viene rifiutato e non ha valore legale. In anteprima mostro l'interruttore, ma lo sconsiglio per l'invio vero.
- C'è un tetto orario di invii legato al piano.

### 5. PDF
I DDT non sono generati dall'Hub: arrivano da Trevi Incassi con un link. Esiste però un PDF generato dall'app: il foglio d'invito (`src/lib/invite-pdf.ts`, libreria jsPDF, testata blu notte/ocra). Si riusa la stessa libreria e lo stesso stile per la lettera: PDF creato sul dispositivo, da scaricare o stampare.

### 6. Dove metterla
Le impostazioni del fornitore stanno in Impostazioni → Azienda (`/amministrazione`, tabella `company_settings`). I modelli però si usano lavorando con i clienti: propongo una voce «Comunicazioni» dentro Vendite (`/vendite/comunicazioni`), visibile solo a chi vende, con tre schede: Modelli, Invia, Storico. In questa fase: pagina di anteprima separata, fuori dal menu.
