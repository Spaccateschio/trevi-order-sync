# Locali e più aziende: verifica e piano aggiornato

Solo piano. Fase 1 = anteprima con dati finti: nessuna migrazione, nessun dato vero, nessuna pubblicazione. Solo Hub: Trevi Incassi resta fuori.

## Cosa c'è oggi (verificato in sola lettura)
- **Destinazione**: `companies.delivery_*` (un indirizzo), `addresses` (10 righe, 2 «Consegna»), `purchase_orders.destination_address_id` + `delivery_address_text` (46 ordini su 110), `shopping_lists.delivery_address_*` (mai usati). `customer_destinations` (lato fornitore: `label`, `danea_reference`, `separate_documents`, `buyer_company_id`) esiste ma ha 0 righe.
- **Danea**: l'import clienti non ha destinazioni. L'export ordini (`danea_orders_export_candidates` + `src/lib/danea-orders-xml.ts`) scrive `CustomerCode` e i campi `Customer…`; la destinazione finisce solo come testo in `FootNotes`. I campi `Delivery…` oggi non vengono scritti.
- **Destinazioni già nell'Hub**: `hub_contab_documenti.destinazione` (`id`, `nome`, `indirizzo` su una riga sola) e `hub_contab_saldi.luogo_id`, legate dal codice Danea `customer_records.internal_reference`. Correzione: i clienti con più luoghi sono **27 su 122**, non 5.
- **Accessi**: `company_members` + `company_member_roles`; più aziende per utente previste ma mai usate (0 utenti su 10). Azienda attiva scelta nel browser (`use-identity.ts`, `app-shell.tsx`). Due aziende con la stessa partita IVA sono impossibili (`companies_vat_normalized_unique`). Nessun gruppo sopra le aziende; solo `company_ownerships` (titolare di una azienda).
- **Ruoli**: `amministratore`, `operatore`, `trasportatore`, `piattaforma`; tutti i 10 membri reali sono amministratori. Nessun legame collaboratore–locale, nessun interruttore prezzi.
- **Esempio ALDER / RIPOSATI SAS / RIPOSATI SRL**: sono aziende vere nell'Hub (codici Danea 0758, 0931, 0867; tutte con codice destinatario P62QHVQ, confermato). Ognuna ha un utente diverso, quindi oggi 3 persone distinte. Hanno 51 ordini veri, 44 già scaricati da Danea.
- Non verificato: se l'account trevisrl2012@gmail.com esiste già nell'Hub.
