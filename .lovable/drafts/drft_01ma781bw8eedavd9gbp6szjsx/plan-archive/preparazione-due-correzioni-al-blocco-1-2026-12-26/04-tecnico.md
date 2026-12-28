## Dettagli tecnici

- Database, solo aggiunte (le modifiche alla struttura arrivano nell'app solo accettando la bozza):
  - `order_preparation_lines.close_reason`, `close_reason_text` (facoltative); `order_preparations.customer_message`.
  - Nuova tabella `order_preparation_added_lines` (ordine, azienda fornitore, prodotto, nome e codice fotografati, quantità, U.M., U.M. di vendita, campi di preparazione uguali alle altre righe, `removed_at`). RLS attiva, lettura con `preparation_actor_allowed(company_id)`, nessuna scrittura diretta.
  - `manage_order_preparation`: nuova azione `ready_notify` con elenco righe/motivi e messaggio; una sola `INSERT` in `notifications` (tipo `preparation_order_summary`), righe con `customer_notified_at` escluse e poi marcate. `ready_incomplete` resta com'è per «Chiudi senza avvisare». Firma attuale conservata come wrapper.
  - Nuova RPC `manage_preparation_added_line` (aggiungi, prepara, esiti, togli) con gli stessi controlli: membro fornitore autorizzato, blocco ordine, versioni, ordine non scaricato, prodotto dell'azienda fornitrice. SECURITY DEFINER, `search_path = public`, azienda ricavata dall'utente.
  - `preparation_bundle` espone le righe aggiunte (`added: true`), motivo e stato avviso. Completezza dell'ordine calcolata anche sulle righe aggiunte.
  - Lettura cliente: RPC `order_added_lines(_order_ids)` con `is_company_member` dell'azienda acquirente, solo nome, quantità, U.M. e stato.
- Non toccati: `purchase_order_items`, `danea_number`, funzioni e file dello scarico Danea, firma dell'ordine.
- Codice: `preparation.ts` (motivi, righe del riepilogo, testo dell'avviso, tipo riga aggiunta), `preparation.functions.ts` (comandi e ricerca catalogo con la sessione dell'utente), `preparation-panel.tsx`, `preparation-line-card.tsx` (etichetta «Aggiunto»), `preparation-print.ts`, nuovi `preparation-close-notice.tsx` e `preparation-add-item.tsx`, `purchase-order-detail.tsx` (sola lettura «Aggiunto dal fornitore»).
- Test delle regole: motivo proposto per stato, esclusione delle righe già avvisate, un solo avviso, chiusura senza avviso, riga aggiunta che non cambia righe ordinate né firma.
- Dati d'esempio solo inventati: PREP-CARD-11 (chiusura con righe miste e una già avvisata) e PREP-CARD-12 (aggiunta articolo), cliente Bar Aurora.
- Prove nel browser a 375 px e 1280 px: i due popup, campanella del cliente inventato con un solo avviso, dettaglio ordine del cliente con «Aggiunto dal fornitore», scarico Danea di prova identico a prima.

## Ordine di costruzione

1. Popup «Cosa dico al cliente?» e avviso riepilogativo.
2. «Aggiungi articolo», vista del cliente e stampa.

Mi fermo dopo ciascuno con prove e schermate.
