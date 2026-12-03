# Varianti di articolo e scheda «Tramogge»

Nessuna modifica fatta. Solo aggiunte; Danea, ordini, DDT, Preparazione, import ed export restano come sono. Niente pubblicazione.

## Da dove arrivano i dati oggi (verificato)
- Articolo del catalogo del venditore: `products` (`company_id`, `code`, `description`, `danea_um`, `customer_note`). L'import Danea scrive `products.notes` e i campi Danea; non nomina `customer_note`, per questo non la sovrascrive.
- Articolo del cliente: un'altra riga di `products` (azienda del cliente), legata al venditore da `product_supplier_links` (`product_id` = articolo del cliente, `b2b_item_id` = articolo del venditore, `supplier_company_id`, `supplier_product_code`).
- Lista della spesa: `shopping_list_items` (`product_id`, `decided_quantity`, `notes`) e quote per fornitore in `shopping_list_item_suppliers` (`item_id`, `product_supplier_link_id`, `purchase_quantity`, `purchase_unit_code`). Nota ricordata: `company_product_notes` (`company_id`, `product_id`, `note`).
- Riga d'ordine: `purchase_order_items` (`order_id`, `product_id`, `product_supplier_link_id`, `product_code`, `product_name`, `supplier_product_code`, `purchase_quantity`, `purchase_unit_code`, `notes`). Le note passano dalla Lista in `generate_supplier_order`, `close_shopping_list`, `create_purchase_orders_from_list`.
- Verso Danea: `src/lib/danea-orders-xml.ts` scrive in `Notes` di riga «quantità ordinata – nota cliente (max 120) – nota prezzo».
- Inventario: `inventory_count_entries` (`product_id`, `counted_quantity`, `unit_code`, `note`); la giacenza è per prodotto.
- Preparazione: `preparation_bundle` legge `purchase_orders` con le righe; lo stato a schermo nasce da `order_preparations.ready_at`, `assigned_member_id` e `order_preparation_lines.state` («Da preparare», «In lavorazione», «Pronti»). Ordini reali oggi: `inviato` 8, `parzialmente_consegnato` 1, `consegnato` 38 (16 telefonici), `annullato` 24, `bozza` 1.
- Attenzione: la Preparazione confronta ogni riga con un'impronta di tutti i suoi campi (`md5(to_jsonb(i))`). Una colonna nuova in `purchase_order_items` cambierebbe l'impronta e farebbe apparire «ordine cambiato» sugli ordini in lavorazione. Per questo la variante della riga va in una tabella affiancata, non in una colonna.
- Chiavi: le postazioni Danea usano `danea_stations.password_hash` + `password_salt`, con `hashPassword`, `constantTimeEqual` e `danea_auth_failures` in `src/lib/danea-auth.server.ts`. Stesso schema per la chiave delle tramogge.
- Menu: «Gestionale / Danea» è `impostazioni.gestionale` → `/danea` in `src/lib/navigation.ts` (profilo Vendo, ruolo `amministratore`).

## Blocco 1 — Varianti

Tabelle nuove
- `product_variants`: `id`, `company_id`, `product_id` (articolo del catalogo del venditore), `label` (es. «rosso»), `sort_order`, `is_active`. Mai cancellate: solo disattivate, così gli ordini passati restano leggibili.
- `shopping_list_item_variants`: `item_id` → `shopping_list_items`, `variant_id`, `variant_label`.
- `purchase_order_item_variants`: `item_id` → `purchase_order_items` (una riga per riga d'ordine), `variant_id`, `variant_label` (fotografata al momento dell'ordine).
- `inventory_count_entry_variants`: `entry_id` → `inventory_count_entries`, `variant_id`, `variant_label`.
- `company_product_variant_preferences`: ultima variante scelta dal cliente per articolo, riproposta come la nota.

Regole
- Scrive le varianti solo l'amministratore del venditore, con una funzione dedicata (come `set_product_customer_note`). Il cliente le legge solo con rapporto attivo e articolo pubblicato, passando da `product_supplier_links.b2b_item_id`.
- Nessuna variante sull'articolo = nessuna etichetta, nessun menu, comportamento identico a oggi.
- Scelta: nel menu dei tre puntini, accanto alle note, voce «Variante» con elenco guidato. Etichetta piccola accanto al nome su card della Lista, card dell'Inventario e pagina prodotto.
- Ordine: le tre funzioni che già copiano le note copiano anche la variante nella tabella affiancata, nella stessa transazione. Ordini già inviati non cambiano.
- Danea: nella `Notes` di riga, dopo la quantità ordinata, «Variante: rosso». Solo per righe con variante; ordini già scaricati intoccabili e riscarico senza storico con la logica precedente.
- Preparazione, ordini clienti, stampa e condivisione: la variante si legge accanto al nome, sola lettura.
- Inventario: la variante è un dettaglio del conteggio; la giacenza resta una sola per prodotto nella sua U.M. di magazzino.
- Articoli con fornitore non B2B: per ora nessuna variante (vedi domande).

## Blocco 2 — Scheda «Tramogge»

Dove: nuova voce «Tramogge» subito dopo «Gestionale / Danea», pagina `/tramogge`, profilo Vendo, titolare/amministratore.

Tabelle nuove
- `hopper_read_keys`: `company_id`, `key_prefix` (prime lettere, per riconoscerla), `key_hash`, `key_salt`, `status` (`attivo`/`revocato`), `created_by`, `created_at`, `revoked_at`, `last_used_at`. Una sola chiave attiva per azienda.
- `hoppers`: `company_id`, `name`, `product_id` (articolo del catalogo), `variant_id` facoltativa, `board_code`, `is_active`. Stessa coppia articolo+variante su più tramogge: ammessa.
- `hopper_read_log`: chiave, minuto, numero richieste, rifiuti. Serve solo per limiti e controllo.

Chiave
- Generata dal server, mostrata una sola volta, salvata solo come hash con sale. «Rigenera» revoca la precedente; «Revoca» la spegne subito. Ogni azione finisce nello storico aziendale.
- La chiave appartiene a un'azienda e l'azienda si ricava dalla chiave, mai da un dato inviato dal chiamante.
- Confronto a tempo costante; chiave solo nell'intestazione della richiesta, mai nell'indirizzo.

Porta di lettura
- `GET /api/public/tramogge/prossimo-ordine`, solo lettura. Nessuna funzione di scrittura raggiungibile con quella chiave; in Hub resta solo il registro degli accessi.
- Risposta: un ordine alla volta, il più vecchio fra quelli da preparare: numero ordine, cliente, data di consegna, righe con codice articolo del venditore, variante, quantità, unità, nota, tramoggia (`board_code`) oppure «manuale» con il motivo.
- Solo righe i cui articoli hanno una tramoggia attiva; se l'ordine ha anche altre righe, la risposta dice soltanto quante sono.
- «Manuale» (mai indovinare): nota libera presente; articolo con varianti ma variante non scelta; variante senza tramoggia attiva; unità non erogabile a peso.
- Mai nella risposta: prezzi, listini, trasportatore, giro, incassi, saldi, dati degli utenti.
- Poiché Hub non viene scritto, l'ordine esce dalla coda solo quando in Preparazione diventa «Pronto» o cambia stato; il progetto Arduino può chiedere «il successivo dopo l'ordine X».

«Da preparare», proposta sugli stati reali
- `purchase_orders.status = 'inviato'`, origine `cliente` (i telefonici nascono da un DDT già fatto), rapporto attivo, senza `order_preparations.ready_at`.
- Da decidere: includere «In lavorazione», `parzialmente_consegnato`, solo consegna di oggi/domani, prima o dopo lo scarico Danea.

Limiti
- 60 richieste al minuto per chiave; oltre, risposta «riprova più tardi».
- 10 chiavi sbagliate in 10 minuti dallo stesso indirizzo: blocco temporaneo, come per le postazioni Danea.
- Chiave revocata o tramogge tutte spente: risposta vuota con motivo chiaro.

## Sicurezza delle tabelle
Tutte con accesso limitato alla propria azienda; scritture solo tramite funzioni dedicate con controllo di amministratore nel database; `hopper_read_keys` non leggibile dal browser (solo prefisso e date tramite funzione).

## Test
- Congelamento prima di ogni modifica: stessa Lista e stesso ordine senza varianti danno righe d'ordine, XML Danea e Preparazione identici a oggi (prova con annullamento su 3 EMME).
- Impronta della Preparazione invariata sugli ordini in lavorazione dopo le migrazioni.
- Variante: copia nelle tre funzioni d'ordine, testo in `Notes`, ordine già scaricato non toccato, variante disattivata ancora leggibile nello storico.
- Import Danea (postazione, XML, foglio): varianti e tramogge intatte.
- Chiave: mostrata una volta, hash in tabella, revocata rifiutata, chiave dell'azienda A non vede l'azienda B.
- Porta: nessun prezzo o dato interno nella risposta (elenco campi ammessi), regole «manuale», filtro sugli articoli delle tramogge, limiti di richieste, nessuna riga operativa scritta.
- Solo 3 EMME; mai Trevi.

## Cosa non viene toccato
Danea (catalogo, import, numerazione, ordini già scaricati), stati degli ordini, DDT e Incassi, ricezione, chiusura automatica, contestazioni, prezzi, giacenze, logica della Preparazione, note per prodotto.

## Fasi
1. Mockup con dati finti: etichetta e menu «Variante» su card Lista/Inventario/pagina prodotto, scheda «Tramogge».
2. Varianti reali: catalogo → Lista → ordine → Danea → Preparazione.
3. Variante nel conteggio dell'Inventario.
4. Tramogge: tabelle, chiave, porta di lettura, spenta finché Andrea non crea la chiave.

## Rischi
- Lunghezza della riga `Notes` in Danea con variante + nota: limite reale ancora da verificare con una prova di Andrea.
- Più varianti dello stesso articolo nello stesso ordine: dipende dalla risposta 1.
- Senza scrittura in Hub, due schede che leggono insieme vedono lo stesso ordine: il coordinamento resta al progetto Arduino.

## Domande per Andrea
1. Stesso articolo in più varianti nello stesso ordine (2 casse rosso + 1 giallo): una card per variante, oppure una card con le quantità divise per variante?
2. Variante obbligatoria quando l'articolo ne ha, o si può ordinare «senza variante» (riga manuale)?
3. Varianti solo sugli articoli del venditore B2B, o anche sugli articoli propri del cliente con fornitori non B2B?
4. Inventario: basta la variante come dettaglio del conteggio, con giacenza unica per prodotto?
5. «Da preparare»: solo `inviato` non ancora «Pronto»? Anche «In lavorazione» e `parzialmente_consegnato`? Solo consegna di oggi/domani? Prima o dopo lo scarico Danea?
6. Cliente nella risposta: solo ragione sociale, o anche indirizzo e orario di consegna?
7. Righe in casse o pezzi: sempre «manuale», o erogabili quando la confezione ha un peso fisso?
8. Una nota qualsiasi rende la riga «manuale», confermi?
9. La voce «Tramogge» solo per aziende scelte da te o per tutte quelle che vendono?
