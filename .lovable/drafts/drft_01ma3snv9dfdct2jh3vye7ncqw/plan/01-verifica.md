# Una Lista, un Inventario e un documento Danea per ogni destinazione

Sostituisce il piano precedente. Nessuna modifica fatta: solo letture del codice e dei dati di questa bozza. Nessuna migrazione registrata, nessuna email, nessun dato reale.

## Modello deciso

```text
AZIENDA (una P.IVA)                     companies
  └─ DESTINAZIONE (da Danea)            addresses dell'azienda
       ├─ Lista della Spesa, Inventario, Ordini, documento Danea propri
       └─ LUOGO DI CONSERVAZIONE        inventory_locations.destination_address_id
            └─ prodotti abituali        product_habitual_locations (informativo)
```

## Verifica

### 1. Destinazione dell'ordine ed export Danea
- L'ordine nasce in `generate_supplier_order` (anche `close_shopping_list`, `create_purchase_orders_from_list`): `purchase_orders.destination_address_id` (→ `addresses.id`) = indirizzo scelto in «Genera ordini», altrimenti `shopping_lists.delivery_address_id`; `purchase_orders.delivery_address_text` = testo libero; `purchase_orders.destination_location_id` (→ `inventory_locations.id`, obbligatorio) = sempre il luogo predefinito dell'azienda (`ensure_default_inventory_location`).
- Lo scarico legge `danea_orders_export_candidates`: per l'ordine passa solo `delivery_address_text`; il cliente arriva da `supplier_customer_relations.customer_record_id` → `customer_records` (codice, nome, indirizzo, P.IVA).
- In `danea-orders-xml.ts` ogni ordine è già un `<Document>` con `CustomerCode`, `CustomerName`, `CustomerVatCode`. La destinazione finisce solo nelle note (`footNotes`: «Luogo di consegna: …»). Nessun campo `Delivery*` viene scritto. Confermato.

### 2. `customer_destinations`
- Campi: `seller_company_id`, `customer_record_id`, `buyer_company_id`, `supplier_record_id`, `address_id` (→ `addresses.id`, indirizzo dell'anagrafica del fornitore), `label`, `internal_code`, `danea_reference`, `contact_name`, `phone`, `notes`, `separate_documents`, `is_default`, `status`, `function`.
- Non nascono dall'import Danea: le crea a mano l'amministratore del fornitore dalla scheda cliente (`destination-manager.tsx` → `manage_customer_destination`). In questa bozza: 0 righe.
- Nessun abbinamento lettera per lettera esiste: `danea_reference` è un testo libero, non confrontato con nulla.
- `separate_documents` viene salvato e mostrato («documenti separati / documenti unici») ma nessuna funzione lo legge: oggi non ha effetto.
- «Locale da abbinare» esiste solo nell'anteprima (`sites-preview.ts`, `daneaDelivery`: `da_abbinare` / `sede` / `destinazione` con i sei campi `Delivery*`). La regola è già scritta e provata, ma su dati d'esempio.
- Manca il ponte: l'ordine porta un indirizzo del cliente (`addresses.company_id` = cliente), la destinazione Danea è un indirizzo del fornitore (`addresses.customer_record_id`). Nessun campo li collega.

### 3. Lista e Inventario per destinazione
- `shopping_lists` non ha un vincolo unico sulla lista aperta: l'unicità è una regola delle funzioni. `_shopping_current_list(company)` prende «l'ultima lista `aperta` dell'azienda» (`LIMIT 1`); così fanno Home, carrello in alto e ingresso in Lista.
- `shopping_lists` non ha un campo destinazione: ha `delivery_address_id`, che oggi è l'indirizzo proposto per gli ordini, modificabile ordine per ordine.
- `shopping_list_items`: unico `(list_id, product_id)`. Con una lista per destinazione lo stesso prodotto può stare in due liste senza cambiare il vincolo. Quote fornitori (`shopping_list_item_suppliers`) e note restano legate alla riga: nessun effetto.
- Generazione ordini: lavora già per singola lista e `generation_key`; con una lista per destinazione ogni ordine prende l'indirizzo della sua lista. Numerazione `ORD` e `LS` resta per azienda.
- Punti che oggi ragionano «per azienda» e vanno portati «per destinazione»: `_shopping_current_list`, `shopping_current_list`, `inventory_purchase_cycle_status` / `manage_inventory_purchase_evaluation` (un solo ciclo aperto per azienda), memoria fornitori (ultima lista chiusa dell'azienda), conteggio del carrello.
- Inventario: `inventory_sessions` ha già `scope` (`generale` / `ubicazione`) e `location_id`; vincoli: una sola `in_corso` generale per `(company_id, archive_id)`, una sola per `location_id` se `ubicazione`. Non esiste una sessione «per destinazione». `inventory_counts.location_id` è già il luogo di conservazione.

### 4. Persona e destinazione
- `company_members` (`company_id`, `user_id`, `status`) e `company_member_roles` (`member_id`, `company_id`, `role`: amministratore, operatore, trasportatore): nessun campo di destinazione o luogo. Nessuna tabella persona↔destinazione.
- Tutte le letture di liste, righe, conteggi, luoghi, ordini usano `is_company_member(company_id)`: oggi un collaboratore vede e scrive tutta l'azienda.
- A schermo esiste solo la regola pura `scopedLocationIds(locations, assigned, destinationId)` («assigned vuoto = tutti») e `memberSites` nell'anteprima; nessun dato vero le alimenta.
- Prezzi: `hidePrices` esiste come opzione dei pannelli Lista e Inventario, usata solo dall'anteprima.

### 5. Selettore a due livelli
- `company-scope.ts`: `ALL_SCOPE`, `adminScopeCompanies`, `canUseAllScope`, `isAllScope`, `rememberScope` (ricordato per utente sul dispositivo), colori per azienda. Solo presentazione.
- `app-shell.tsx`: selettore «Ambito di lavoro» (Tutte le aziende + aziende) e `DashboardCompanyMenu` («Dove vuoi andare?»); cambio azienda con `selectActiveCompany`.
- Destinazioni: `use-site-scope.ts` legge già destinazioni (`addresses` dell'azienda), luoghi e prodotti abituali; `destinationOptions` le ordina. L'Inventario ha già un filtro destinazione di sola vista. Usati sul serio solo dall'anteprima `/acquisti/locali-anteprima`.
- Manca solo il secondo livello nel menu e la pagina vera della destinazione.
