# Preparazione: matita e X sulla card dell'ordine

Stessa bozza, solo aggiunte. Nulla viene pubblicato.

## Cosa esiste già e viene riusato

- **Annullamento**: `supplier_cancel_order` (quello di «Ordini clienti»). Annulla solo ordini inviati e senza carico merce confermato, salva motivo e autore, scrive la modifica nello storico dell'ordine e manda già la notifica al cliente. Restituisce la data dell'eventuale scarico Danea: la uso per l'avviso. Non viene modificato né duplicato.
- **«Da riscaricare»**: l'impronta dell'ordine costruita con «Esporta file Danea» contiene già data, orario e indirizzo. Cambiandoli, un ordine già scaricato diventa «Da riscaricare» da solo, con lo stesso numero Danea.
- **Destinazioni del cliente**: quelle già salvate nella scheda cliente (le stesse usate per i campi di consegna Danea).
- **Storico delle modifiche dell'ordine** (autore, valore vecchio, valore nuovo) e **notifiche al cliente**: già presenti.
- **Ruoli**: la regola della Preparazione (amministratore e operatore).
- **Foglio dal basso, calendario, scelta orario**: componenti già in uso.

## Cosa manca oggi

- Dal lato fornitore non esiste un comando per cambiare giorno, orario o indirizzo di un ordine già ricevuto: quello esistente serve solo al cliente, prima dell'invio.
- Un indirizzo scritto a mano oggi finisce solo nelle note del documento Danea («Luogo di consegna: …»), non nei campi di consegna.
- Lo Storico della Preparazione non mostra le modifiche dell'ordine (annullamento, giorno, indirizzo).

## Cosa vedrai

### Sulla card
In basso nella card, una riga a sé con due pulsanti da 44 px: **matita** a sinistra, **X** a destra, separati dal resto così da non coprire numero, cliente, data e timbri. Toccarli non apre l'ordine. Compaiono solo ad amministratore e operatore, e solo se l'ordine non è in consegna, consegnato, chiuso o annullato.

La card mostra anche l'indirizzo di consegna in vigore; se è scritto a mano compare la dicitura **«Indirizzo solo per quest'ordine»**.

### Matita: foglio dal basso con tre scelte
1. **Posticipa consegna**: pulsante «Domani» oppure calendario. L'orario di prima resta già compilato e si può cambiare. Una data passata non si può scegliere.
2. **Cambia indirizzo di consegna**: elenco delle destinazioni già salvate di quel cliente, oppure **«Altro indirizzo solo per quest'ordine»** con via, CAP, città, provincia e nota. Non tocca l'anagrafica e non crea destinazioni.
3. **Modifica prodotti**: apre l'ordine, come toccando la card.

Una scelta per volta: si conferma e il foglio si chiude. Niente «Cambia cliente».

### X: annulla l'ordine
Conferma sempre richiesta, con **nome del cliente e numero ordine** e il campo **motivo**. Se l'ordine era già scaricato: avviso «In Danea va cancellato a mano» (anche dopo l'annullamento, nel messaggio di esito). È un avviso, non un blocco.

### Avvisi Danea
- Ordine già scaricato + cambio di giorno o indirizzo: avviso «Diventerà Da riscaricare» prima di confermare; poi compare il badge sulla card e l'ordine rientra in «Da inviare a Danea».
- Intestazione sempre del cliente; il nuovo indirizzo esce nei campi di consegna, nel file e nello scarico automatico. Numero Danea mai rigenerato.

### Cliente e Storico
- Il cliente riceve una notifica per annullamento (già esistente), cambio giorno/orario e cambio indirizzo, con il valore nuovo.
- Nello Storico dell'ordine: autore, data, valore vecchio e valore nuovo per ogni cambio; l'annullamento con il motivo.
- Quello che è già stato preparato resta com'è: pesi, tare, provenienza e note non vengono toccati.

### Dettaglio e stampa
Indirizzo aggiornato nel dettaglio, nella stampa dell'ordine e nelle etichette box; con indirizzo scritto a mano la stampa riporta «Indirizzo solo per quest'ordine».

## Scelte che propongo (dimmi se ne vuoi una diversa)

1. **«In consegna»** = l'ordine ha un DDT già preso in carico dall'autista oppure consegnato. Un ordine solo «Pronto» mostra ancora matita e X.
2. **Annullamento già limitato dal comando esistente**: funziona solo su ordini inviati e senza carico merce confermato dal cliente. Non lo allargo.
3. **Un ordine annullato esce dalla Preparazione** come avviene oggi in «Ordini clienti»; i dati preparati restano salvati ma non più visibili lì.
4. **Dopo «Indirizzo solo per quest'ordine» si può tornare indietro** scegliendo di nuovo una destinazione salvata o «Indirizzo originale dell'ordine».
5. **«Ordini clienti» resta com'è**: lì continua a esserci l'annullamento di oggi, senza matita.

## Passi

1. Verifica iniziale: controllo come lo scarico di un ordine «Da riscaricare» sceglie l'indirizzo (oggi il riscarico riusa i dati di consegna salvati al primo scarico) e che lo Storico dell'ordine sia leggibile dalla Preparazione.
2. Archivio dell'indirizzo per singolo ordine e comando unico per cambiare giorno/orario e indirizzo.
3. Campi di consegna Danea presi dall'indirizzo scelto, in file e scarico automatico.
4. Pulsanti sulla card, foglio della matita, conferma della X, avvisi.
5. Indirizzo in vigore su card, dettaglio, stampa, etichette; Storico con le modifiche dell'ordine.
6. Dati d'esempio inventati e prove.

## Prove

A 375 × 667 con ordini inventati, come amministratore e come operatore:
- pulsanti da 44 px in basso, nessun dato coperto, nessuno scorrimento laterale; toccarli non apre l'ordine;
- «Domani» e calendario, orario conservato e poi cambiato;
- destinazione salvata e indirizzo scritto a mano: anagrafica e destinazioni del cliente identiche prima e dopo;
- ordine con righe già pesate: preparato identico prima e dopo il cambio;
- ordine già scaricato: diventa «Da riscaricare», stesso numero Danea; apro il file `.DefXml` e mostro intestazione del cliente e campi di consegna nuovi; stessa verifica con lo scarico automatico della postazione d'esempio;
- annullamento con conferma, motivo, avviso Danea, notifica al cliente, Storico;
- ordine in consegna e ordine consegnato: matita e X assenti; un ruolo diverso non le vede e il comando lo rifiuta;
- stampa aperta davvero con l'indirizzo nuovo e la dicitura;
- tutti i test automatici verdi (restano i 33 già rossi di prima, non legati a questo lavoro).

## Dettagli tecnici

- **Nuova tabella** `purchase_order_delivery_overrides` (una riga per ordine): `order_id`, `seller_company_id`, `kind` (`destinazione` | `solo_ordine`), `customer_destination_id` facoltativo, copia di nome/via/CAP/città/provincia/nota, autore, data. RLS: lettura per `preparation_actor_allowed(seller_company_id)`, admin del venditore e membri dell'azienda cliente; nessuna scrittura diretta. Additiva: `purchase_orders.destination_address_id` e `delivery_address_text` del cliente non vengono sovrascritti.
- **Nuova RPC** `supplier_update_order_delivery(_order_id, _date, _time_from, _time_to, _address jsonb)` SECURITY DEFINER, `search_path = public`: lock dell'ordine, controllo `preparation_actor_allowed` sul venditore ricavato dalla relazione (mai company_id dal browser), stato `inviato`, nessun DDT in carico/consegnato, data non passata, orari coerenti, destinazione appartenente a quel cliente e a quel venditore. Tutti i controlli prima della prima scrittura. Poi: aggiorna `delivery_date`/orari su `purchase_orders`, upsert o cancellazione dell'override, una riga in `purchase_order_changes` per campo cambiato (vecchio/nuovo, `changed_by`), notifica al cliente (`ordine_consegna_modificata`), evento in `order_preparation_events`. Nessuna scrittura su righe di preparazione, lotti o giacenza.
- `supplier_cancel_order`: invariata; chiamata con `context.supabase` da una server function della Preparazione dopo il controllo di ruolo.
- `_danea_order_candidate`: se esiste l'override, il blocco di consegna è `destinazione` con i campi dell'override (per una destinazione salvata: i dati della scheda, copiati senza ritocchi; sede = nessun `Delivery*`); altrimenti regola attuale. `_danea_order_content_signature` include l'override. Per un ordine «Da riscaricare» valgono i dati correnti, non la fotografia del primo scarico; il riscarico storico (`danea-orders-xml.legacy.ts`) resta invariato.
- `preparation_bundle`: `address` = indirizzo in vigore, più `addressKind` e `canManage` (stato + DDT); nuova lettura delle destinazioni del cliente per il foglio.
- Codice: nuovo `preparation-order-actions.tsx` (pulsanti, foglio matita, conferma X), helper puri in `preparation.ts` (`canManagePreparationOrder`, `preparationTomorrow`, etichetta indirizzo) con test; `preparation.functions.ts` (`updatePreparationDelivery`, `cancelPreparationOrder`); ritocchi a `preparation-panel.tsx`, `preparation-print.ts`, `preparation-labels.ts`, `danea-orders-xml.ts` (solo tipi/avvisi se serve).
- Dati d'esempio in `db/seed.sql`: destinazioni inventate per il cliente d'esempio, un ordine in consegna e uno consegnato.
- Accettando la bozza la nuova tabella e i comandi arrivano nell'app; i dati della bozza no.

## Idee facoltative

- Mostrare l'indirizzo modificato anche nella pagina ordini del cliente, oltre alla notifica.
- Stessa matita in «Ordini clienti».
