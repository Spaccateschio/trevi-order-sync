# Prodotto a mano: unità di misura mancanti

Nessuna modifica fatta: solo letture di codice e dati. Di seguito cosa ho trovato e il piano.

## Esito della verifica

### 1. Dove nascono le righe di `units_of_measure`

Campi: `id`, `company_id`, `code` (max 20, non vuoto), `description` (max 100, non vuota), `status` (`entity_status`, predefinito `attivo`), `usage` (`unit_usage`: acquisto / vendita / entrambi, predefinito `entrambi`), `allows_decimals` (predefinito `true`), `created_by`, `created_at`, `updated_at`. Indice unico `(company_id, lower(btrim(code)))`.

Le righe nascono in quattro modi:

| Origine | Cosa scrive | Chi può |
|---|---|---|
| Trigger `companies_seed_units_of_measure` (AFTER INSERT su `companies`, funzione `seed_company_units_of_measure`) | 8 U.M. base: `kg`, `pz`, `cs`, `ct`, `vasch`, `mz`, `lt`, `ml`, `usage = entrambi`, decimali ammessi | Automatico a ogni nuova azienda, quindi anche da `register_company` |
| `manage_unit_of_measure` (create / update / set_usage / activate / deactivate / delete, scrive `audit_events`) | U.M. create a mano | EXECUTE solo `service_role`; chiamata da `manageUnitOfMeasure` in `sales-units.functions.ts` dopo `is_company_admin` |
| `ensure_danea_sale_unit` (trigger su `products`) | Crea `lower(danea_um)` con descrizione «… (da Danea)» se manca | Automatico, solo `service_role` |
| Regole RLS della tabella | INSERT / UPDATE / DELETE diretti | Solo `is_company_admin(company_id)`; lettura per i membri e per i clienti che vedono il catalogo |

### 2. Perché Trattoria Da Lino non ne ha

Il problema riguarda **solo i dati d'esempio della bozza**. Le aziende d'esempio aggiunte dopo le prime due (Trattoria Da Lino e altre nove) sono state inserite con i trigger spenti, quindi il set base non è stato creato. Nella bozza: 10 aziende senza U.M., 2 con le 8 base.

Nell'app vera ho contato: **10 aziende su 10 hanno già le 8 U.M. base**, nessuna è senza. `register_company` non le scrive direttamente ma inserisce in `companies`, e il trigger fa il resto. Quindi il punto A della tua proposta **esiste già** e non serve una migrazione.

Differenza con la tua lista: il set base usa le sigle `mz`, `cs`, `vasch` (non «mazzo», «cassa», «vaschetta») e non contiene «confezione». Le sigle lunghe esistono già in alcune aziende perché arrivate da Danea («mazzo (da Danea)» in 7 aziende, «cassa» in 5, «confezione» / «vaschetta» / «pezzo» / «nr» in 4). Aggiungerle al set base creerebbe doppioni per tutti: propongo di non toccare il set.

### 3. La schermata di gestione esiste, ma è nascosta a chi compra soltanto

`UnitCatalogue` (`src/components/company/unit-catalogue.tsx`) sta in **Azienda → Dati generali** (`/amministrazione`), ma viene mostrata solo se l'azienda vende (`sells ? <UnitCatalogue …/> : null`). Trattoria Da Lino compra soltanto: per questo il pulsante accanto al menu porta a una pagina dove le U.M. non compaiono. **Questo è un difetto vero anche nell'app reale** per tutte le aziende che comprano e non vendono.

### 4. Chi usa `units_of_measure`

Riferimenti da non rompere (nessuno viene toccato dal piano):

- Prodotti: `products.price_unit_id`, `products.stock_unit_id`, `product_stock_settings`, `product_stock_packages`, `product_sale_units`, `product_purchase_units`, `product_inventory_units`
- Fornitori: `product_supplier_links` (`price_unit_id`, `purchase_unit_id`), `product_supplier_link_units`
- Lista della Spesa: `shopping_list_items`, `shopping_list_item_suppliers`, `shopping_list_direct_purchases`
- Ordini e arrivi: `purchase_order_items`, `purchase_delivery_items`, `goods_receipt_items`, `direct_purchase_items`
- Magazzino: `inventory_counts`, `inventory_count_entries`, `inventory_movements`, `stock_lots`

La cancellazione di una U.M. usata è già bloccata dal trigger `units_of_measure_prevent_used_delete`. Il piano non cancella, non rinomina e non cambia nessuna U.M. esistente.

### Ruoli

«Nuovo prodotto» è visibile solo all'amministratore e `manage_internal_product` rifiuta chi non lo è; anche la creazione delle U.M. è solo per l'amministratore. L'operatore oggi non apre nemmeno il dialogo. «Stesso controllo del resto dell'app» significa quindi **solo amministratore**: il piano resta così e non aggiunge regole di accesso.
