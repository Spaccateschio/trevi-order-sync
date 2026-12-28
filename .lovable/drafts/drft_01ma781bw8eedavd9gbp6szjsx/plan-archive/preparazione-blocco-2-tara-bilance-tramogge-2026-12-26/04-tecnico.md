## Dettagli tecnici

Una migrazione additiva registrata in questa bozza: arriva nell'app solo se accetti la bozza; i dati della bozza non si spostano mai.

- Nuove tabelle `company_tares` (company_id, name, weight_kg > 0, is_active, sort_order), `company_scales` (company_id, name ≤ 12, is_active, sort_order, is_test), `product_preparation_defaults` (company_id, product_id, tare_id). RLS attiva; lettura con `preparation_actor_allowed(company_id)`; nessuna scrittura dal browser.
- Scritture via RPC SECURITY DEFINER (`search_path = public`, `auth.uid()`, `is_company_admin`, mai `company_id` dal client): `manage_company_tare`, `manage_company_scale`, `set_product_preparation_tare`. «Salva con un nome» dal popup usa una RPC dedicata consentita a chi può preparare.
- `hoppers`: colonne facoltative `short_name` (≤ 12) e `sort_order`, scritte da una RPC nuova `set_hopper_button` (stesso controllo amministratore + `company_sells`). `manage_hopper`, `_hopper_item_matches`, `hopper_station_order`, chiavi e sessioni non cambiano; nessuna colonna su `purchase_order_items`.
- `order_preparation_lines` e `order_preparation_added_lines`: colonne facoltative `gross_weight_kg`, `tare_weight_kg`, `tare_containers`, `tare_id`, `weight_source_kind` (`scale` | `hopper`), `weight_source_id`, `weight_source_name`, `weight_source_edited`. Il netto resta in `effective_weight_kg` (per kg/kg anche in `prepared_quantity`, come oggi).
- `manage_order_preparation` e `manage_preparation_added_line`: parametri facoltativi nuovi con default NULL; il server ricalcola il netto e rifiuta netto ≤ 0. `preparation_bundle` espone tare, bilance, tramogge attive, tara abituale e i nuovi campi; eventi con before/after.
- `preparation.ts`: helper puri `preparationNet`, `preparationWeighButtons`; test in `preparation.test.ts`.
- Lettura simulata in `src/lib/preparation-simulated-reading.ts`, attiva solo sugli host di anteprima; bilance e tramogge «prova» solo in `db/seed.sql`.
- UI: `preparation-line-detail.tsx`, `preparation-line-card.tsx`, `preparation-panel.tsx`, `preparation-print.ts`, `preparation.functions.ts`, `hoppers-panel.tsx` (due campi), nuove rotte `impostazioni_.tare.tsx` e `impostazioni_.bilance.tsx` con voci in `navigation.ts` (profilo Vendo, amministratore).
- Dopo la migrazione rieseguo `.lovable/sql/tests/hoppers_rules.sql` e `hopper_stations.sql` (con rollback) e confronto con i risultati attesi.
