## Dettagli tecnici

Tutto additivo, tramite migrazioni registrate in questa bozza: arrivano nell'app solo se accetti la bozza; i dati della bozza non si spostano mai. Scritture solo via RPC SECURITY DEFINER (`search_path = public`, `auth.uid()`, `preparation_actor_allowed`), mai `company_id` dal browser.

**Blocco 1**
- `order_preparation_lines`: nuove colonne facoltative `outcome` (NULL | `finished` | `resume` | `replace`), `preparer_note`, `customer_notified_at`. L'enum di `state` e i suoi vincoli restano invariati: «È finito» con quantità = `confirmed` + `finished`; senza quantità = `missing` + `finished`. Così «Le mie richieste» legge gli stessi stati di oggi.
- `manage_order_preparation`: nuove azioni (`finish`, `resume`, `replace`, `note`) e parametro di avviso; ogni azione scrive `order_preparation_events` con before/after. L'avviso inserisce una riga in `notifications` per l'azienda acquirente dell'ordine, idempotente su `customer_notified_at`.
- `preparation_bundle`: espone `outcome`, nota, avviso.
- `preparation.ts`: helper puri `normalizeUnit`, `preparationFieldMode` (same / weight / count-weight / sale-unit), `preparationShortfall`; `canClosePreparation` e `preparationIncompleteLines` tengono conto di `outcome`. `preparationNeedsWeight` resta per compatibilità.
- UI: `preparation-line-detail.tsx`, `preparation-line-card.tsx`, `preparation-panel.tsx`, `preparation.functions.ts`, stampa. Nessuna modifica a export Danea, `danea_number`, `purchase_order_items`.

**Blocco 2**
- Tabelle `company_tares` (company_id, name, weight_kg, is_active, sort_order) e `company_scales` (company_id, name ≤ 12, is_active, sort_order, is_test): RLS attiva, lettura `preparation_actor_allowed(company_id)`, scrittura via RPC con controllo amministratore.
- `order_preparation_lines`: `gross_weight_kg`, `tare_weight_kg`, `tare_containers`, `tare_id` facoltative. Netto in `effective_weight_kg` (per kg/kg anche in `prepared_quantity`, come oggi).
- `product_preparation_defaults` (company_id, product_id del fornitore, tare_id) per la tara abituale.
- Lettura simulata in un modulo separato, attivo solo sugli host di anteprima; le bilance «prova» stanno solo in `db/seed.sql`, mai in una migrazione.
- Rotte `impostazioni_.tare.tsx`, `impostazioni_.bilance.tsx`.

**Blocco 3**
- `order_preparation_line_lots` (company_id, item_id, stock_lot_id NULL, quantity, unit_code, supplier_name, lot_code, producer_name, created_by, created_at): RLS come sopra, scrittura via RPC che verifica lotto e riga della stessa azienda.
- Lettura lotti: `stock_lots` con `status = 'disponibile'` per `sellerProductId`, ordine `entered_at`. Nessuna scrittura su `inventory_movements` o `stock_lots`.

**Da sapere**
- Sei test già rossi in `preparation.functions.test.ts` (file non toccato finora): li sistemo nel Blocco 1 perché cambia la chiamata di salvataggio.
