# Arrivo merce: conferma unica e «Segnala un problema»

Nulla è stato costruito né modificato: sotto c'è prima quello che ho letto, poi la proposta.

## 1. Come funziona oggi (letto, non modificato)

### Contestazione
- Vive nella tabella `purchase_delivery_disputes`: `id`, `company_id`, `delivery_item_id`, `reason`, `notes`, `status`, `opened_by`, `opened_at`, `resolved_by`, `resolved_at`, `resolution_notes`.
- È legata a **una riga di consegna** (`purchase_delivery_items` → `purchase_deliveries` → `purchase_orders`). Non esiste una contestazione sull'intera consegna, né un legame con il DDT o con le righe del carico.
- Motivi già presenti (7): Quantità inferiore, Quantità superiore, Non consegnato, Non ordinato, Qualità, Pezzatura, Altro. Descrizione libera già presente (`notes`, fino a 1000 caratteri). Mancano «Reso» e «Prodotto diverso».
- Stati: aperta, risolta accettata, risolta rettificata, risolta rifiutata. La chiude il **cliente stesso**, non il fornitore.
- Funzioni: `dispute_purchase_delivery_item` (apre; ammessa solo se la consegna è «dichiarata» o «in contestazione»; mette la riga a «contestata» e la consegna a «in contestazione»), `resolve_purchase_delivery_dispute` (chiude e scrive la quantità accettata), più lo storico in `purchase_delivery_line_events`.
- Dentro «Conferma carico» (`receive_purchase_order`) la contestazione viene **aperta e chiusa nello stesso istante** quando una riga è «Altro: contesta» o ha quantità diversa dal dichiarato. Dopo il carico non resta nulla di aperto, e una consegna già accettata (anche dalla conferma automatica) non è più contestabile con la funzione attuale.

### Cosa vede oggi il fornitore
- Le contestazioni e il loro storico sono leggibili **solo dall'azienda cliente**. Il fornitore non legge né motivo né descrizione.
- In «Ordini clienti» esiste solo l'etichetta rossa «Contestato», accesa finché la consegna è «in contestazione»: con il carico unico attuale in pratica non resta mai accesa.
- Nessuna notifica viene creata per una contestazione. La regola «notifica al fornitore con righe e motivi» è decisa ma non ancora realizzata.

### Bottoni per riga in «Registra arrivo merce»
- Schermata: `src/components/purchase/receive-goods-panel.tsx`; regole in `receive-outcomes.ts`; aperta dal dettaglio ordine (`purchase-order-detail.tsx`, indirizzo `?ordine=…&ricevi=1`).
- In alto il pulsante grande «Segna OK tutte le righe»: prepara soltanto le righe, non carica nulla.
- Ogni riga ha spunta verde oppure etichetta «Da confermare» (solo quando il DDT è «da controllare», es. «Ordinato a pezzi, consegnato a kg»). Toccando la riga si apre il foglio con **OK / Parziale / Mancante** e il link «Altro: contesta» (quantità arrivata, quantità buona, motivo), più «Dettagli riga» (lotto, scadenza, prezzo, sostitutivo).
- «Righe in più nel documento»: «Carica a parte» / «Non caricare».
- «Conferma carico» si accende solo quando **tutte** le righe hanno un esito e nessuna è «Da confermare» (`canConfirmReceipt`); poi invia tutto in una sola operazione a `receive_purchase_order`. Oggi quindi una sola riga dubbia blocca tutte le altre.
- Non ho trovato in questa schermata scelte con il testo «arrivate X / arrivate Y»: la cosa più vicina è «Parziale» con la quantità arrivata.
- Attenzione: oggi «Altro: contesta» carica a magazzino solo la «quantità buona», quindi cambia la giacenza.

### Nota sulla consegna
- Sull'ordine esistono già le note per il fornitore, scritte prima dell'invio (`purchase_orders.notes`, `supplier_notes`) e le note per prodotto.
- Per la ricezione i campi esistono (`purchase_deliveries.notes`, `goods_receipts.notes`) e «Conferma carico» li accetta, ma **la schermata non ha nessun campo**: invia sempre vuoto. Solo la conferma automatica ci scrive «Carico automatico…».

### Reso o rientro merce
- **Non esiste** nessuna funzione di reso. Nel magazzino sono previsti i tipi di movimento «reso», «reso a fornitore» e «scarto», ma nessuna funzione li scrive.
- Oggi un reso fisico si gestirebbe solo così: al carico, con «Altro: contesta» e quantità buona più bassa (la merce rovinata non entra); dopo la conferma automatica, con «Correggi», che aggiunge una rettifica con motivo (solo amministratore e operatore, solo righe confermate in automatico). Per le righe confermate a mano non c'è correzione.
