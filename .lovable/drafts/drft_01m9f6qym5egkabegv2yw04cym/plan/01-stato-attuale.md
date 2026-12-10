# Arrivo merce: conferma automatica e abbinamento riga per riga

Piano di sola proposta. Nulla viene costruito prima del tuo ok.

## Parte 1 — Com'è oggi (letto nel codice e nei dati di questa bozza, senza scrivere nulla)

### 1. Dove vive la chiusura automatica
Esiste già dal 01/12 (migrazione 0130) ed è **spenta**.

- Funzione che chiude: `auto_close_delivered_orders(_limit, _only_order)`, solo sistema.
- Funzione che costruisce le righe dal DDT: `_auto_close_receive_lines(order_id)`.
- Interruttore per fornitore: tabella `delivery_auto_close_settings` (`seller_company_id`, `activated_at`). Nessuna riga o `activated_at` vuoto = spenta. In questa bozza: nessuna attivazione. Lo stato sul sito pubblicato non l'ho potuto leggere da qui; la tabella di marcia lo riporta come «da accendere da Andrea».
- Ordini non chiusi: tabella `purchase_order_auto_close_issues` (`order_id`, `reason`, `first_detected_at`, `last_checked_at`, `resolved_at`), mostrata al fornitore in «Ordini da controllare».
- Avvio: chiamata programmata ogni 10 minuti a `/api/public/jobs/auto-close-orders`.
- Tempo: **60 minuti** da `consegna_at`; un ordine fermato viene riprovato dopo 55 minuti.
- Segno lasciato oggi: uno solo, sull'ordine (`purchase_order_changes.field = 'auto_closed'`, testo «Chiuso automaticamente dopo 1 ora dalla consegna»; `audit_events.action = 'purchase_order.auto_closed'`; carico con `confirmed_by` vuoto). **Nessun segno sulla singola riga.**
- Tutto o niente: basta un dubbio su una riga e l'intero ordine resta da controllare.

### 2. Da dove parte l'ora
Da `supplier_delivery_documents.consegna_at`, con `consegna_stato = 'consegnato'` e `link_status = 'collegato'`, valori scritti da Trevi Incassi.

Relazioni: `supplier_delivery_documents.purchase_order_id → purchase_orders.id`; `purchase_orders.relation_id → supplier_customer_relations.id`; il documento vale solo se `supplier_delivery_documents.seller_company_id = supplier_customer_relations.seller_company_id` e `buyer_company_id = purchase_orders.company_id`.

Due limiti: con `consegna_at` vuoto l'ordine non si chiude mai; se Incassi comunica la consegna in ritardo, l'ora risulta già trascorsa e la chiusura parte al primo passaggio (entro 10 minuti), senza lasciare un'ora vera al cliente.

### 3. Come si abbinano le righe e dove il codice ripetuto blocca
L'abbinamento è **solo per codice**: `purchase_order_items.supplier_product_code` contro `lines[].code` del DDT (maiuscolo, senza spazi). Le righe del DDT non hanno un identificativo: sono elementi di `supplier_delivery_documents.lines` (`code`, `description`, `qty`, `um`, `um_normalized`, `price`, `total`, `needs_review`).

| Punto | Funzione | Con codice ripetuto |
|---|---|---|
| Proposta a schermo | `matchIncassiLines` (in `incassi-receive.ts`, usata da `getReceivePurchaseOrder`) | Ripetuto nel DDT: riga «Da confermare», senza quantità del DDT. Ripetuto nell'ordine: **non se ne accorge**, entrambe le righe prendono la stessa riga del DDT e sembrano pronte |
| Pulsante | `canConfirmReceipt`, `receiveRowNeedsReview` (in `receive-outcomes.ts`) | Si accende dopo la scelta a mano sulle righe «Da confermare» |
| Conferma carico | `receive_purchase_order` (parte aggiunta dalla 0123) | Per i kg in più: errore «codice articolo mancante o ripetuto nell'ordine» oppure «riga DDT mancante o ripetuta». **È qui il blocco**: la proposta dice pronto, la conferma rifiuta |
| Chiusura automatica | `_auto_close_receive_lines` | Qualsiasi ripetizione, o una riga del DDT senza riga d'ordine, ferma l'intero ordine |

### 4. Dove i tre controlli differiscono

| Controllo | Proposta | Conferma carico | Chiusura automatica |
|---|---|---|---|
| Più documenti sullo stesso ordine | tutte le righe da confermare | controllato solo per i kg in più | ordine fermato |
| Documento valido | qualsiasi documento dell'ordine non «non consegnato» | DDT Incassi collegato (solo kg in più) | DDT Incassi collegato **e consegnato** |
| Unità confrontata | unità del DDT normalizzata contro U.M. **ordinata** | `um` grezzo = kg | `um_normalized` contro U.M. **di magazzino** |
| Codice ripetuto nel DDT | riga da confermare | rifiuto solo per kg in più | ordine fermato |
| Codice ripetuto nell'ordine | non rilevato | rifiuto solo per kg in più | ordine fermato |
| Riga DDT senza riga d'ordine | solo elencata | ignorata | ordine fermato |
| Quantità minore dell'ordinato | proposta, sceglie la persona | accetta «parziale» | «parziale» da sola |
| Quantità maggiore | solo kg, come eccedenza | tetto = quantità del DDT | solo kg, altrimenti ordine fermato |
| `needs_review` di Incassi | non letto | non letto | ferma l'ordine |
| Pezzi con decimali | da confermare | non controllato | non controllato |

### 5. Cosa succede alle giacenze
«Conferma carico» chiama `receive_purchase_order`, che in un'unica operazione apre la consegna, il carico e chiama `confirm_goods_receipt`. Per ogni riga con quantità buona maggiore di zero:

- un nuovo lotto in `stock_lots` (`initial_quantity` nella U.M. di magazzino, `unit_cost` = quantità del prezzo × prezzo ÷ quantità caricata, vuoto senza base di prezzo);
- un movimento `entrata_acquisto` in `inventory_movements`;
- `goods_receipts.status = 'confermato'` e stato dell'ordine aggiornato.

La chiusura automatica usa la stessa identica strada, quindi **crea giacenza vera senza che nessuno abbia guardato la merce**. Oggi **non esiste alcun comando per correggere un carico confermato**: esiste solo la rettifica d'inventario (`record_inventory_adjustment`), che non è legata al carico né al DDT.
