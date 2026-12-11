## 3. Dettagli tecnici

Solo aggiunte; nessuna funzione esistente viene riscritta, nessun dato già registrato viene toccato.

### Fase 1 — anteprima
- Nuovo componente con solo stato React e nuova rotta di anteprima sotto Acquisti; regole in un file puro con test (mappa motivi, una segnalazione non blocca le altre righe).
- Nessuna lettura o scrittura di ordini, DDT, lotti, movimenti.

### Fase 2 — collegamento (dopo ok)
- Migrazione: `ALTER TYPE purchase_dispute_reason ADD VALUE` per `reso` e `prodotto_diverso`; in `purchase_delivery_disputes` nuova colonna facoltativa `delivery_id` e `delivery_item_id` reso facoltativo, con vincolo «almeno uno dei due».
- Nuova funzione `report_delivery_problem` (SECURITY DEFINER, `search_path = public`, autore da `auth.uid()`, controllo `is_company_member`): inserisce la contestazione «aperta», l'evento in `purchase_delivery_line_events`, la riga in `audit_events` e la notifica al venditore. Non modifica stato di consegna/riga, quantità, carico, lotti. `dispute_purchase_delivery_item` resta invariata per il flusso esistente.
- Lettura del fornitore: nuova policy SELECT su `purchase_delivery_disputes` con `is_order_supplier`, come già per consegne e righe.
- Conferma unica: nuova funzione per utente autenticato che costruisce le righe con `_auto_close_receive_lines` e chiama `receive_purchase_order` con chiave anti-doppione; righe non sicure lasciate aperte. La nota passa nel parametro `_notes` già esistente.
- Scelta 1B: «Non arrivato»/«Quantità diversa» passano per gli esiti già esistenti (mancante/parziale) di `receive_purchase_order`.
- Scelta 3A: estensione del controllo di `correct_auto_confirmed_receipt_item` alle righe della conferma unica.
- Lato venditore: lettura in `received-orders-panel.tsx`, etichetta tramite `received-order-presentation.ts`.

### Rischio noto
Le regole su quantità e abbinamento del DDT oggi vivono in tre punti (proposta a schermo, scrittura del carico, conferma automatica). La conferma unica riusa quella automatica proprio per non aggiungerne un quarto; le prove copriranno codici ripetuti, eccedenza a kg e pezzi ordinati con kg ricevuti.
