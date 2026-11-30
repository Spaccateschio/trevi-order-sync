# Ordini telefonici: presentazione per fornitore e cliente

## Risposte

1. Barra a 7 step
- File: `src/components/purchase/order-list-presentation.ts`, funzione `orderTimeline(f)` (STEP_DEFS). Disegno: `order-timeline-bar.tsx` (`OrderTimelineBar`).
- Fonti: 1 Inviato = `purchase_orders.sent_at`; 2 Visto = `seen_by_supplier_at`; 3 In lavorazione = `danea_exported_at`; 4 Pronto = DDT `prepared_at`; 5 In consegna = `in_carico_at`; 6 Consegnato = `consegna_at` solo se `consegna_stato='consegnato'`; 7 Completato = `status` consegnato/chiuso. Il campo «ricevuta» non viene usato.
- I campi del DDT arrivano dalla funzione `order_delivery_progress(_order_ids)` (SECURITY DEFINER, DDT `link_status='collegato'`) e passano da `deliveryTimelineFacts` in `src/lib/incassi/incassi-link.ts`.
- Lato fornitore la stessa barra passa da `sellerOrderTimeline` in `src/components/sales/received-order-presentation.ts`.
- Problema: `create_phone_order_from_document` imposta `sent_at = now()` e `seen_by_supplier_at = now()`. Quindi oggi gli step 1 e 2 mostrano orari inventati.

2. Dove si vede il dettaglio
- Cliente: elenco `src/components/purchase/purchase-orders-panel.tsx`, con il badge «Ordine telefonico» già presente (riga 359). Le righe vengono da `purchase_order_items` (`product_name`, `purchase_quantity`, `purchase_unit_code`). Il dettaglio è `purchase-order-detail.tsx`, con la barra alla riga 304. Il testo «Inviato – in attesa» è in `order-customer-actions.tsx:37`.
- Fornitore: `src/components/sales/received-orders-panel.tsx`, card espandibile con il badge `phone_order` già presente. Ha solo il badge di stato, non la barra completa.
- Dati del DDT leggibili oggi:
  - Il cliente legge solo le date di avanzamento, tramite `order_delivery_progress`. La RLS di `supplier_delivery_documents` (`sdd_read_seller`) permette la lettura solo al fornitore: il cliente non vede `doc_number`, `doc_date` né `lines`.
  - Sulle righe d'ordine sono copiati `ordered_quantity`, `unit_code` e `unit_cost` (= `price` del DDT), ma non `total` né la descrizione del DDT.
  - Chiavi di `lines` nei dati reali: `code`, `description`, `qty`, `um`, `um_normalized`, `price`, `total`, `needs_review`.

## Cambiamenti (solo additivi)

- Database: nuova funzione di sola lettura `phone_order_document(_order_ids uuid[])`, SECURITY DEFINER con search_path public. Restituisce `doc_number`, `doc_date`, `prepared_at` e `lines` (solo description, qty, um, price, total) per gli ordini con `origin='telefonico_ddt'`. È visibile solo a un membro dell'azienda cliente o fornitrice. Nessuna nuova tabella e nessuna modifica a RLS o funzioni esistenti.
- `order-list-presentation.ts`: nuovo `phoneOrderTimeline(facts, confirmedAt)` con 4 step. Il primo è «Ordine preparato» con `prepared_at`, oppure con `created_at` dell'ordine (l'ora della conferma) se manca. Seguono In consegna, Consegnato e Completato. `orderTimeline` resta invariata.
- `OrderTimelineBar`: la griglia si adatta al numero di step (`sm:grid-cols-4` per 4 step), senza cambiare l'aspetto degli ordini normali.
- Nuovo componente `phone-order-document.tsx`, condiviso tra cliente e fornitore:
  - intestazione «Ordine telefonico · DDT n. X del gg/mm/aaaa»;
  - righe con descrizione, quantità e u.m., «€ prezzo/u.m.» e importo;
  - totale del documento come somma dei `total` presenti, mostrata solo se tutte le righe hanno il totale;
  - un dato mancante semplicemente non compare.
- Cliente (`purchase-order-detail.tsx`, `purchase-orders-panel.tsx`): se l'ordine è telefonico si usano la barra a 4 step e il blocco DDT. Il cliente non vede «Inviato – in attesa» né frasi che dicano che ha inviato lui l'ordine. Restano lo stesso filtro e lo stesso badge.
- Fornitore (`received-orders-panel.tsx`, `received-order-presentation.ts`): stessa barra e stesso blocco DDT nella card espansa. Le schede e lo stato del badge seguono la barra a 4 step.
- Una sola freccia indietro (quella esistente di AppShell), con disposizione mobile first a 390 px.

## Test (vitest, puri)
- Barra telefonica: 4 step, date da `prepared_at` / `in_carico_at` / `consegna_at`, ripiego sull'ora di conferma, nessuno step Inviato, Visto o In lavorazione.
- Barra di un ordine normale identica a oggi (snapshot dei valori di `orderTimeline`).
- Righe: prezzo e u.m. presi dal DDT; riga senza prezzo, senza prezzo né importo; totale assente se manca in una riga.

## File toccati
Nuovi: migrazione `phone_order_document`, `phone-order-document.tsx`, `phone-order-presentation.ts` con test.
Modificati: `order-list-presentation.ts`, `order-timeline-bar.tsx`, `purchase-order-detail.tsx`, `purchase-orders-panel.tsx`, `order-customer-actions.tsx`, `received-orders-panel.tsx`, `received-order-presentation.ts`, `AGENTS.md`.

## Rischi
- `sent_at` e `seen_by_supplier_at` restano scritti nel database (non li tocco). Solo la presentazione li ignora, quindi altri punti che li leggono, come ordinamenti e banner, continuano a usarli.
- Il cliente vedrà prezzi e importi del DDT. Questo è in contrasto con la regola «Ordini: mai totali in euro» di AGENTS.md: va accettata un'eccezione solo per gli ordini telefonici, perché il DDT è già un documento emesso.
- Se il DDT viene ricevuto di nuovo con righe diverse, il blocco mostra le righe nuove, mentre le righe d'ordine restano quelle create.
