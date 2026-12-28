## Dettagli tecnici

Tutto additivo, nessuna cancellazione, nessun valore nuovo in `purchase_orders.status`.

- `order_preparation_lines`: nuove colonne nullable `gross_weight_kg`, `tare_total_kg`, `net_weight_kg`, `tare_id`, `tare_count`. Lo stato resta pending/confirmed/missing: «parziale» è calcolato (preparato < richiesto).
- `manage_order_preparation`: nuove azioni `correct` e `add` su riga confermata (evento con before/after, mai somma implicita), `missing` annullabile con l'`unlock` esistente, `ready` con parametro di conferma per chiudere con righe incomplete. Restano blocchi, versioni, firma dell'ordine e la regola «solo chi ha preso l'ordine».
- Nuova tabella `company_tares` (company_id, nome, peso kg, attiva) con RLS sull'azienda e scrittura via RPC riservata agli amministratori; colonna nullable `products.default_tare_id`.
- Confezioni: `product_stock_packages` e `purchase_order_items.package_id` già presenti; scrittura solo tramite `manage_product_stock_package`.
- Nuova tabella `order_preparation_added_items` (company_id, ordine, prodotto, quantità, unità, prezzo, autore) con RLS; `purchase_order_items` non viene scritta. Notifica in `notifications` con tipo nuovo, emessa nella stessa RPC.
- Danea: la condizione «non in lavorazione» (da `_order_preparation_stage`) va aggiunta insieme in prenotazione numeri, candidati, registrazione con prezzi e «Locale da abbinare», lasciando invariato il riscarico. `danea-orders-xml.ts` e il test storico non si toccano nei passi 1–5.
- «Da riscaricare»: `danea_exported_at` confrontato con l'ultima riga di `purchase_order_changes` dell'ordine, letto con `preparation_bundle`.
- Interfaccia: `preparation-panel.tsx` diviso in card, dettaglio, tastierino, tara, calcolatrice; regole pure in `preparation.ts` con test; stampa in `preparation-print.ts`; nuova scheda Tare in Impostazioni.
