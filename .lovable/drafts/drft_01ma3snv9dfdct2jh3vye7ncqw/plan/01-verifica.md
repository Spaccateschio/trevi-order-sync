# Lista per luogo di consegna: verifica e piano

Nessuna modifica fatta: solo letture del codice e dei dati di questa bozza. Nessuna migrazione registrata, nessuna email, nessun dato reale.

## Il modello, com'è oggi nei dati

```text
AZIENDA (companies, una per P.IVA)
  └─ DESTINAZIONE  = addresses (company_id valorizzato, customer_record_id e supplier_record_id vuoti)
       └─ LUOGO DI CONSERVAZIONE = inventory_locations (company_id, name, status)
            legame facoltativo: inventory_locations.destination_address_id → addresses.id
            └─ PRODOTTO abituale = product_habitual_locations (product_id, location_id, is_primary)
```

- Lato fornitore esiste anche `customer_destinations` (seller_company_id, customer_record_id, buyer_company_id, address_id, label, danea_reference, separate_documents, is_default): è l'anagrafica delle destinazioni del cliente tenuta dal fornitore. In questa bozza ha 0 righe.
- Nella bozza: 16 luoghi, di cui 6 collegati a una destinazione; 18 righe di luoghi abituali.

## 1) Divisione per luogo di consegna

Oggi è così:
- Sulle righe della Lista il luogo non esiste. `shopping_list_items` e `shopping_list_item_suppliers` non hanno alcun campo di luogo o indirizzo.
- Il luogo sta solo in testata: `shopping_lists.delivery_address_id` (→ `addresses.id`) e `shopping_lists.delivery_address_text`.
- Sull'ordine: `purchase_orders.destination_address_id` (→ `addresses.id`, facoltativo), `purchase_orders.delivery_address_text` e `purchase_orders.destination_location_id` (→ `inventory_locations.id`, obbligatorio). Le righe `purchase_order_items` non hanno luogo.
- `generate_supplier_order` crea un ordine per fornitore: l'indirizzo è quello scelto nella finestra «Genera ordini» (`_delivery.address_id`) oppure quello della Lista; `destination_location_id` è sempre il luogo predefinito dell'azienda (`ensure_default_inventory_location`), cioè dove verrà caricata la merce, non un luogo scelto riga per riga. Si può cambiare dopo dal dettaglio dell'ordine (`manage_purchase_order`, azione `set_destination`).
- La Lista quindi si divide per fornitore, non per luogo. Un ordine = un fornitore + un indirizzo. Non c'è nessuna divisione automatica quando i luoghi sono diversi.
- A Danea il luogo arriva solo come testo nelle note («Luogo di consegna: …», `footNotes` in `danea-orders-xml.ts`): i campi Delivery* non vengono scritti.

Cosa servirebbe: vedi passi 1 e 2. La funzione accetta già un sottoinsieme di righe (`_assignment_ids`) e un indirizzo per ordine, quindi più ordini dello stesso fornitore con indirizzi diversi sono possibili senza toccare il database, purché ogni prodotto vada in un solo luogo.

## 2) Stesso prodotto in più luoghi

Oggi è così:
- Sì, un prodotto può avere più luoghi abituali: `product_habitual_locations` ha una riga per coppia prodotto+luogo (unico su `product_id, location_id`) e una sola principale (`is_primary`). Si scrivono solo con `set_product_habitual_locations` (amministratore/operatore). Sono un'informazione: non toccano Lista, ordini o giacenze.
- Nella Lista una riga = un prodotto: indice unico `shopping_list_items_unique (list_id, product_id)`. La quantità è una sola (`decided_quantity`). Le quote dividono la quantità tra fornitori (`shopping_list_item_suppliers`, uniche per riga + collegamento + U.M.), non tra luoghi.
- Quindi «10 kg sala A e 5 kg bar» oggi non si può scrivere come due quantità.

Il caso più semplice oggi: una riga da 15 kg con la nota del prodotto «10 sala A, 5 bar» (massimo 120 caratteri, `save_shopping_item_note`), che viene copiata nella riga d'ordine (`purchase_order_items.notes`) e letta dal fornitore. Arriva un solo documento, con un solo indirizzo.

Cosa servirebbe: una ripartizione per luogo sotto la riga (passo 4).

## 3) Collaboratore limitato a un luogo

Oggi è così:
- Non esiste alcun legame persona↔luogo. `company_members` (company_id, user_id, status) e `company_member_roles` (member_id, company_id, role) non hanno campi di luogo; i ruoli sono amministratore, operatore, trasportatore.
- `location-scope.ts` contiene solo regole di presentazione: `scopedLocationIds(locations, assigned, destinationId)` prevede già «assigned = null → tutti i luoghi», ma nessuno gli passa un'assegnazione vera.
- `use-site-scope.ts` legge destinazioni, luoghi e luoghi abituali dell'azienda attiva ed è usato solo dall'anteprima `/acquisti/locali-anteprima`. Nelle pagine vere: l'Inventario ha un filtro per destinazione (solo vista); la Lista della Spesa accetta `onlyProductIds` ma la pagina reale non lo usa.
- Nel database l'accesso è per azienda: tutte le letture di liste, righe, conteggi e luoghi usano `is_company_member(company_id)`. Un collaboratore vede e scrive tutti i luoghi della sua azienda.

Cosa servirebbe (solo aggiunte): passi 3 e 5.

## 4) Gruppo con più partite IVA

Oggi è così:
- Ogni P.IVA è una riga di `companies` con le proprie liste (`shopping_lists.company_id`), i propri ordini e documenti.
- L'ambito «Tutte le aziende» (`company-scope.ts`, `/riepilogo-aziende`) esiste solo per chi amministra almeno due aziende ed è di sola lettura: riepilogo, Spese, Liste, Attività, Movimenti. Il menu «Dashboard amministratore» cambia l'azienda attiva.
- I gruppi `customer_link_groups` / `customer_link_group_members` appartengono al fornitore (`seller_company_id`) e servono per l'associazione delle aziende, non per gli acquisti.
- Non esiste una lista del gruppo.

Il modo più semplice e sicuro: non creare una lista unica nei dati. Una sola schermata «Lista del gruppo» mostra, una sotto l'altra, la lista aperta di ciascuna azienda amministrata; ogni quantità si salva nella lista della sua azienda con i comandi che già esistono (che controllano l'appartenenza a quella azienda). Ordini e documenti nascono già separati per P.IVA, quindi due P.IVA non possono finire nello stesso documento. Una vera lista unica da dividere dopo richiederebbe nuove tabelle e una nuova divisione degli ordini: più rischio, stesso risultato per chi compila.
