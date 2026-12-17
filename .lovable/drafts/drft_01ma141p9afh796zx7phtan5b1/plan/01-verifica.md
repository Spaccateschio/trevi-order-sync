# Locali e gruppi: verifica e modello proposto

Solo lettura: nessuna modifica a codice, dati o pubblicazione. Dove scrivo «non trovato» significa che ho cercato e non esiste.

## 1. Dove vive oggi la destinazione di consegna

| Dove | Campi | Dati reali |
|---|---|---|
| `companies` (il cliente stesso) | `delivery_address_line`, `delivery_postal_code`, `delivery_city`, `delivery_province`, `delivery_notes` | un solo indirizzo per azienda |
| `addresses` (indirizzi dell'azienda) | `company_id`, `label`, `address_line`, `city`…, `customer_record_id`, `supplier_record_id` | 10 righe: 8 «Sede legale», 2 «Consegna»; nessuna legata a una scheda cliente |
| `customer_records` (scheda cliente del fornitore) | `internal_reference` (codice Danea), `address_line`…, `delivery_address_line`… | Albergo Trevi = codice 1372, Fratelli Ciccazzo = codice 1333; consegna vuota per entrambi |
| `customer_destinations` (elenco destinazioni del cliente, lato fornitore) | `seller_company_id`, `customer_record_id`, `buyer_company_id`, `address_id`, `label`, `danea_reference`, `separate_documents`, `is_default`; scritta da `manage_customer_destination` | 0 righe |
| `supplier_customer_relations` | `seller_company_id`, `buyer_company_id`, `customer_record_id`; unica per coppia | 8 attive; nessun campo destinazione |
| `shopping_lists` | `delivery_address_id`, `delivery_address_text` | 0 liste su 129 con indirizzo |
| `purchase_orders` | `destination_address_id` → `addresses`, `delivery_address_text`, `destination_location_id` → `inventory_locations` | 46 ordini su 110 con indirizzo; tutti con zona di magazzino |

Danea:
- Import clienti (`src/lib/customer-import.ts`): un cliente = un indirizzo. Il file non ha colonne di destinazione merce (è scritto nel codice stesso). Non trovato alcun import delle destinazioni Danea.
- Export ordini (`danea_orders_export_candidates` + `src/lib/danea-orders-xml.ts`): il cliente arriva da `customer_records` tramite `relation.customer_record_id`; nel file vanno `CustomerCode` (= `internal_reference`) e i campi `Customer…`. La destinazione oggi è solo testo libero dentro `FootNotes` («Luogo di consegna: …», da `purchase_orders.delivery_address_text`). Nessun campo destinazione strutturato.
- Campi previsti da Danea: il tracciato ufficiale ha `DeliveryName`, `DeliveryAddress`, `DeliveryPostcode`, `DeliveryCity`, `DeliveryProvince`, `DeliveryCountry` sul documento (fonte: danea.it/software/easyfatt/xml/documenti). Non ho trovato un «codice destinazione»: non so se Easyfatt aggancia l'indirizzo importato alla destinazione salvata nell'anagrafica. Va provato con un file vero (vedi «Cosa serve da te»).

## 2. Destinazioni di Trevi Incassi

- Sono **copiate nell'Hub**, non lette da lì: Incassi le invia all'endpoint `/api/public/integrations/trevi-incassi/documents` (evento `contabilita_cliente`), salvate da `hub_contab_apply`.
- Tabelle: `hub_contab_documenti.destinazione` (jsonb: `id`, `nome`, `indirizzo`) e `hub_contab_saldi` (`luogo_id`, `luogo_nome`, `totale`).
- Chiave: `seller_company_id` + `customer_code` = `customer_records.internal_reference`, poi `supplier_customer_relations.customer_record_id` → `buyer_company_id` (funzione `my_contab_customer_codes`).
- I DDT di consegna (`supplier_delivery_documents`) **non** portano la destinazione: nessun campo trovato.
- Correzione: avevo detto «5 clienti su 122». Avevo contato i nomi distinti; contando per `luogo_id` sono **27 su 122** (due clienti con 3 luoghi, 25 con 2). Oggi: 2.613 documenti, tutti con destinazione.

| Cliente | `destinazione.nome` | `destinazione.indirizzo` | Documenti |
|---|---|---|---|
| Albergo Trevi (1372) | AL MANTHIA | Via Dei Giardini 35/B, 00187 Roma | 18 |
| Albergo Trevi (1372) | Albergo Trevi S.R.L. | Via del Babuccio, 21, 00187 Roma | 12 |
| Albergo Trevi (1372) | Albergo Trevi S.R.L. | VIA DEI LUCCHESI 29, 00187 Roma | 10 |
| Fratelli Ciccazzo (1333) | FRATELLI CICCAZZO R.C.S. … | VIA DELLA CROCE 30, 00187 Roma | 39 |
| Fratelli Ciccazzo (1333) | FRATELLI CICCAZZO R.C.S. … | VIA DELLA CONCILIAZIONE, 5/A, 00193 Roma | 9 |

Nota: più locali hanno lo stesso nome, cambia solo l'indirizzo. Né Albergo Trevi né Fratelli Ciccazzo sono oggi aziende registrate nell'Hub (`companies` ne ha 9, loro non ci sono): esistono solo come schede cliente di trevi srl.

## 3. Accessi

- Più aziende per utente: **sì, è previsto**. `company_members` (`company_id`, `user_id`, `status`; unica per coppia) + `company_member_roles` (`member_id`, `role`). Nei dati reali però nessuno è in più di un'azienda (10 membri attivi, 0 utenti con 2 aziende): il caso non è mai stato usato davvero.
- Azienda attiva: scelta nel browser, `src/hooks/use-identity.ts` (`selectActiveCompany` salva in localStorage per dispositivo; `activeCompany` = prima della lista), cambio dal menu in `app-shell.tsx` (`handleCompanyChange`). Il database non conosce l'azienda attiva: ogni funzione riceve `_company_id` e verifica con `is_company_member` / `is_company_admin`.
- «Ne trova una sola»: non ritrovo dove l'avrei segnalato, quindi non lo confermo. Verificato ora: la funzione `get_user_company_id` citata nelle regole **non esiste** nel database; 10 funzioni leggono `company_members` con `LIMIT 1`, e le 4 che ho letto (`take_order_preparation`, `choose_hopper_station`, `home_secondary`, `request_contab_document`) partono da un'azienda già nota, quindi non scelgono «a caso». Le altre 6 non le ho lette.
- Vincolo importante: `companies_vat_normalized_unique` impedisce due aziende con la stessa partita IVA. Il caso A **non** si può fare con un'azienda per locale.
- Gruppo/proprietario sopra le aziende: **non trovato**. Esiste solo `company_ownerships` (`company_id`, `owner_member_id`): il titolare di una singola azienda.

## 4. Ruoli

- Enum `app_role`: `amministratore`, `operatore`, `trasportatore`, `piattaforma`. Nei dati reali tutti e 10 i membri sono `amministratore`.
- Cosa vede ciascuno (`src/lib/collaborators.ts`, bloccato da `role-access-freeze.test.ts`): amministratore = tutto, impostazioni e collaboratori; operatore = lavoro quotidiano e Preparazione, senza impostazioni; trasportatore = lavoro quotidiano e Consegne, senza impostazioni. Compratore, magazziniere e preparatore sono decisi in memoria ma non esistono nel database.
- Per assegnare un collaboratore a locali oggi manca tutto: non c'è il locale, non c'è il legame membro–locale, e inviti (`collaborator_invitations.roles`) e controlli sono solo per azienda.
