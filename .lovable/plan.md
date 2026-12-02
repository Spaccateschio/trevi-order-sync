# «Vendo» a pagamento con Stripe

Nessuna modifica fatta. Ho letto codice, database (sola lettura) e documentazione Lovable sui pagamenti.

## Stato di oggi (verificato)
- Solo `trevi srl` ha `companies.can_sell = true`. Le altre 8 aziende, 3 EMME compresa, hanno solo «Compro». Quindi oggi l'unica esente sarebbe Trevi.
- «Vendo» si accende solo con `request_company_sell` → `decide_company_sell_request`; il trigger `companies_sell_guard` (`_company_sell_guard`) rifiuta ogni altra accensione. Lo spegnimento passa da `disable_company_profile` (password e motivo).
- `company_sells(_company_id)` legge solo `can_sell`. La usano 9 funzioni del database; altre 11 leggono `can_sell` direttamente; nessuna regola RLS le cita in modo diretto.
- Menu: `src/lib/navigation.ts` (`capability: "sells"`, `SELL_ONLY_PREFIXES`) e `src/hooks/use-identity.ts` (`capabilities.sells`).
- `companies` ha già `legal_name`, `vat_number`, `vat_normalized`, `tax_code`, `address_line`, `postal_code`, `city`, `province`, `country`. Mancano codice SDI e PEC.
- Nel progetto non c'è nessun pagamento, piano o abbonamento.

## a) Cosa offre Lovable
- Due soluzioni integrate, non attivabili insieme: Stripe e Paddle. Per le decisioni di Andrea va usato **Stripe integrato**.
- Attivazione: si chiede nella chat dell'editor, compare un modulo «Abilita pagamenti» (serve piano Pro o superiore). Nessuna chiave passa dalla chat. Da questa sessione non posso attivarlo io: è il primo passo manuale di Andrea.
- Si parte con un ambiente di prova creato da Lovable. Per andare in produzione si «reclama» l'ambiente e lo si può collegare all'account Stripe che Andrea ha già. Prova e produzione hanno cataloghi e webhook separati; la prova resta disponibile anche dopo.
- Gestisce: abbonamenti, Checkout, Customer Portal (carta, fatture Stripe, disdetta), webhook registrati da Lovable.
- Costi: tariffe standard Stripe a transazione (stripe.com/pricing), nessun canone Lovable sui pagamenti.
- SEPA Direct Debit: si abilita dal pannello Stripe, non da Lovable; l'IBAN resta solo in Stripe. Da confermare nel pannello di Andrea per un account italiano.
- **Non confermato dalla documentazione**: Smart Retries nella soluzione integrata e uso automatico di una carta di riserva. Non mi risulta che Stripe provi da solo una seconda carta: se non lo fa, lo facciamo noi dal server al primo addebito fallito (nuovo tentativo sull'altro metodo salvato in Stripe). Prima cosa da provare in modalità test.
- **Fattura elettronica**: Lovable usa di base «Stripe Managed Payments» (Stripe fa da venditore e gestisce tasse e ricevute) solo per prodotti e paesi idonei; altrimenti Stripe è solo incasso e il venditore è Andrea. In quel caso Stripe non invia nulla allo SdI: la fattura elettronica resta a carico di Andrea, con i dati fiscali raccolti dall'app. Quale dei due casi vale per l'Italia va verificato nel modulo di attivazione e col commercialista. Il piano raccoglie comunque i dati fiscali.

## b) Dati fiscali
- Nuova tabella `company_billing_profiles` (una riga per azienda): ragione sociale, partita IVA, codice fiscale, indirizzo di fatturazione completo, `sdi_code`, `pec`. Dedicata perché l'indirizzo di fatturazione può differire dalla sede e la vedono solo titolare/amministratori. Precompilata da `companies`.
- Controlli sul server: partita IVA 11 cifre con cifra di controllo; codice fiscale 16 caratteri con carattere di controllo oppure 11 cifre; SDI 7 caratteri alfanumerici; PEC in formato email; obbligatorio almeno uno fra SDI e PEC.
- Collegamento a Stripe: il server crea il cliente Stripe con ragione sociale, indirizzo e partita IVA, e ne salva solo l'ID.
- Elenco «da fatturare» esportabile per il commercialista (pagamento, azienda, dati fiscali, importo).

## c) Modello dati
- `company_subscriptions`: azienda, piano (`annuale`/`mensile`), stato, ambiente (`test`/`reale`), inizio, periodo corrente, fine impegno 12 mesi, data richiesta disdetta, fine prevista, prezzo bloccato (importo e ID prezzo Stripe), ID cliente e abbonamento Stripe, data blocco.
- `subscription_events`: ID evento Stripe univoco, tipo, ambiente, esito: un evento ricevuto due volte non fa nulla la seconda.
- `company_terms_acceptances`: azienda, utente, versione dei testi, data.
- `company_sell_exemptions`: azienda, motivo, chi, quando, eventuale revoca. Riga iniziale per `trevi srl`.
- `companies`: sospensione della piattaforma (data, motivo, autore).
- Tutte con RLS: lettura ai soli titolare/amministratori della propria azienda e al super admin; scrittura solo da server e webhook, mai dal browser.

## d) Conciliazione con l'approvazione e blocco
- Accensione: nuova funzione riservata al server `activate_company_sell_from_subscription`, chiamata dal webhook a pagamento riuscito; `_company_sell_guard` la riconosce come seconda via ammessa. `request_company_sell`/`decide_company_sell_request` restano per le sole esenzioni concesse dal super admin.
- Super admin sopra a tutto: «Sospendi» e «Revoca» dall'area piattaforma, con motivo e `platform_audit_log`. Una sospensione vince su abbonamento ed esenzione; il pagamento non la toglie.
- `can_sell` resta «profilo scelto» e non viene spento dal mancato pagamento. Nuova funzione `company_sell_access` con tre esiti: attivo, avviso, bloccato. `company_sells` diventa: `can_sell` e non sospesa e (esente oppure abbonamento valido).
- Primo passo della fase 2, prima di cambiare `company_sells`: mappa delle 9 + 11 funzioni, divise in «nuove vendite» (si bloccano) e «completamento di ordini già inviati» (restano).
- Avviso: da primo addebito fallito a fine tentativi Stripe, banner «aggiorna la carta», tutto funziona.
- Bloccato: voci «Vendite» e Danea sostituite da una sola pagina «Abbonamento» (stato, paga, cambia carta, fatture). Le letture di vendita rispondono vuoto dal server, non solo dal menu.
- Clienti collegati: i collegamenti restano; catalogo e prezzi del venditore non visibili, nuovi ordini rifiutati con «fornitore momentaneamente non disponibile»; storico ordini del cliente intatto.
- Ordini già inviati e non consegnati, proposta: si completano. Comporta che restano attivi DDT da Incassi, ricezione del cliente, chiusura automatica e contestazioni, e che il venditore bloccato mantiene una vista ridotta «Ordini da completare» (preparazione, consegna, scarico Danea di quei soli ordini). È un'eccezione a «non vedi»: senza, il cliente resta senza merce.

## e) Rischi
- Stesso database per anteprima e sito: ogni riga porta l'ambiente. Un pagamento `test` attiva solo aziende in un elenco di prova esplicito (3 EMME); per tutte le altre vale solo `reale`. Test automatico dedicato.
- Webhook duplicati o fuori ordine: tabella eventi + rilettura dello stato da Stripe prima di scrivere; controllo periodico di riallineamento con elenco differenze per il super admin.
- Annuale: Stripe non ha «19,99 al mese con impegno di 12 mesi e preavviso» come prodotto pronto. Proposta: prezzo mensile dedicato, disdetta dal portale disattivata per questo piano, «Disdici» nell'app che fissa la fine a fine dei 12 mesi se arriva almeno un mese prima, altrimenti al termine del rinnovo. Da provare in test.
- Prezzo bloccato: nuovi listini = nuovi prezzi Stripe; chi è abbonato resta sul suo.
- Cambio piano (mensile→annuale subito; annuale→mensile solo a fine impegno), rimborsi (solo dal pannello Stripe; l'app aggiorna lo stato dal webhook), contestazioni di addebito.
- Prezzi IVA inclusa: da impostare come tali in Stripe; trattamento IVA da confermare col commercialista.

## f) Pagina «Analisi»
Nuova scheda «Abbonamenti», prima in mockup: ricavo ricorrente mensile, aziende attive/in avviso/bloccate/esenti/sospese, annuale contro mensile, registrazioni iniziate e non pagate, disdette, pagamenti falliti e recuperati. Solo ambiente reale, 3 EMME esclusa di base.

## g) Chi fa cosa
- Andrea: attivare i pagamenti Stripe dal modulo dell'editor; in produzione collegare il proprio account e completare la verifica Stripe; abilitare SEPA e i tentativi automatici nel pannello Stripe; far verificare testi, IVA e fatturazione; emettere le fatture elettroniche se restano a suo carico.
- Lovable: prodotti e prezzi in prova, pagine, tabelle, webhook, blocco, test, elenco per il commercialista.

## h) Fasi
1. Mockup con dati finti: scelta piano, dati fiscali, testi, pagina «Abbonamento» (attivo/avviso/bloccato), comandi super admin, scheda Analisi. Niente database.
2. Andrea attiva Stripe in prova. Tabelle, funzioni, webhook, mappa delle funzioni, tutto dietro un interruttore spento. Trevi segnata esente prima di ogni altra cosa.
3. Collaudo in prova solo su 3 EMME: pagamento, carta rifiutata, tentativi esauriti, blocco, ripresa, disdetta, cambio piano, evento doppio, pagamento test su azienda non di prova (deve fallire). Prova «congelamento»: Trevi vede e fa le stesse cose di prima.
4. Produzione solo dopo verifica fiscale/legale e ok di Andrea. Non pubblicare prima.

## Domande per Andrea
1. Ordini in corso quando scatta il blocco: va bene la vista ridotta «Ordini da completare»?
2. Nessuna prova gratuita, confermi? (In Analisi tolgo «in prova».)
3. Annuale: se la disdetta arriva tardi, si rinnova per altri 12 mesi o passa al mensile?
4. Chi può pagare e disdire: solo titolare, o anche amministratore se manca il titolare (come per la disattivazione)?
5. Carta di riserva: se Stripe non la usa da solo, va bene il nuovo tentativo fatto dal nostro server?
6. Disdetta volontaria: «Vendo» resta acceso fino a fine periodo pagato?
7. Vuoi l'elenco mensile «da fatturare» per il commercialista già nella fase 2?
