# Spazio del locale: card vere, destinazioni e luoghi di conservazione

Additive only. Dati d'esempio solo inventati.

## Cosa ho verificato oggi nel codice e nei dati

Destinazioni
- Tabella `customer_destinations`, tenuta dal fornitore: `id`, `seller_company_id`, `customer_record_id`, `buyer_company_id`, `supplier_record_id`, `address_id` (→ `addresses.id`), `label`, `internal_code`, `danea_reference`, `function`, `separate_documents`, `is_default`, `status`, `contact_name`, `phone`, `notes`. Si compila a mano dalla scheda cliente (`destination-manager.tsx`). Oggi è vuota.
- Indirizzi in `addresses`: `company_id`, `customer_record_id`, `supplier_record_id`, `label`, `address_line`, `street_number`, `postal_code`, `city`, `province`, `country`, `status`.
- Lato cliente i campi già pronti puntano ad `addresses`: `shopping_lists.delivery_address_id` (mai usato) e `purchase_orders.destination_address_id`.
- Da Danea oggi non arriva nessuna destinazione: non esiste un'importazione. «Locale da abbinare» esiste solo come regola dell'anteprima (`src/lib/sites-preview.ts`), non nel database. L'esportazione ordini scrive solo le note.

Luoghi e prodotti
- `inventory_locations`: `id`, `company_id`, `name`, `code`, `is_default`, `status`, `notes`. Nessun legame con una destinazione. Vi puntano conteggi, giacenze, movimenti, carichi e `purchase_orders.destination_location_id`.
- Il legame prodotto → luoghi esiste già: `product_habitual_locations` (`company_id`, `product_id`, `location_id`, `is_primary`), scritto solo da `set_product_habitual_locations(_product_id, _location_ids, _primary_location_id)` da amministratore e operatore. Un prodotto può avere più luoghi. Oggi è vuota.
- L'Inventario conta già per luogo: ogni card è prodotto + luogo + fornitore, con filtro «Zona» e filtro «Zona abituale».
- La Lista della Spesa non conosce i luoghi e non ha un posto dove salvare una quantità divisa per luogo.
- I collaboratori non hanno assegnazioni per destinazione o luogo: `company_members` ha solo azienda, utente e stato.

## Rischio dichiarato

Le card nello spazio del locale sono quelle vere e salvano davvero: nella bozza nei dati della bozza, dopo l'accettazione nei dati veri. Accettando la bozza arrivano nell'app anche le aggiunte alla struttura dei dati elencate sotto; i dati della bozza non si spostano mai. La decisione è tua al momento dell'accettazione.

## Aggiunte alla struttura dei dati (solo additive)

1. `inventory_locations.destination_address_id` (facoltativa) → `addresses.id`. Vuota = luogo senza destinazione, tutto funziona come oggi.
2. Prodotto → luoghi: nessuna tabella nuova, si usa `product_habitual_locations`. La destinazione del prodotto si ricava dal luogo.
3. `shopping_list_item_location_splits`: `id`, `company_id`, `item_id` (→ `shopping_list_items.id`), `location_id` (→ `inventory_locations.id`), `quantity`, `unit_code`, date. Lettura e scrittura solo ai membri dell'azienda, scrittura tramite una funzione dedicata. Questa è una terza aggiunta rispetto alle due che hai elencato: senza, la divisione tra luoghi non si può salvare. Se non la vuoi, la divisione resta solo a schermo.

Nessuna colonna o tabella esistente viene cambiata o eliminata. Le funzioni esistenti di inventario, lista, ordini e Danea restano identiche.

Scelta da confermare: lego il luogo ad `addresses` (indirizzo dell'azienda cliente) perché è lì che puntano già lista e ordini. `customer_destinations` è del fornitore e il cliente oggi non la può leggere. L'abbinamento tra l'indirizzo del cliente e la destinazione Danea del fornitore resta alla fase reale.

## Cosa costruisco

1. Card vere
   - Elimino `site-cards-preview.tsx`, i suoi dati finti e i relativi test.
   - Nello spazio del locale «Lista della Spesa» e «Inventario» montano `ShoppingListPanel` e `InventoryCountPanel` veri. Nessuna riga «sono esempi». Schede e tab Acquisti e Documenti restano come sono.

2. Dati d'esempio per «Trevi Fruit Srl» nella bozza
   - Una dozzina di prodotti con fornitori e una lista aperta.
   - Tre destinazioni inventate (Albergo Trevi, Al Manthia, Sala nuova) come indirizzi dell'azienda.
   - Luoghi: per Al Manthia «Bar», «Ristorante», «Frigo 1», «Cella 2»; uno o due per le altre.
   - Prodotti assegnati ai luoghi, alcuni in due luoghi (zucchine in Frigo 1 e Cella 2).
   - Lo spazio del locale passa a leggere destinazioni e luoghi veri della bozza. La panoramica di gruppo con le quattro aziende resta con i numeri d'esempio di oggi.

3. Lista della Spesa
   - Sulla card vera una riga «Va in: Frigo 1, Cella 2», dai luoghi del prodotto, attivabile da «Visualizza dati».
   - Con più luoghi, comando «Dividi tra i luoghi»: una quantità per luogo, libera. Se la somma è diversa dalla quantità compare solo una nota, mai un blocco.
   - Prop facoltativa sul pannello per mostrare solo i prodotti di certi luoghi. Senza, il pannello è quello di oggi.

4. Inventario
   - Conteggio per luogo: è già così. Aggiungo il filtro «Destinazione» che restringe ai luoghi di quella destinazione, e il totale per destinazione (somma dei suoi luoghi) nel riepilogo.
   - Stessa prop facoltativa per limitare ai luoghi assegnati.

5. Densità «Compatta»
   - In «Visualizza dati» di Lista e Inventario: Normale / Compatta, salvata per utente insieme alle altre scelte.
   - Compatta: foto 40 px, stato accanto al nome, informazioni su una riga, quantità + U.M. + tasti rapidi in fila, 3/2/1 colonne, tasti ≥ 40 px su telefono. Ciò che non entra resta nel menu ⋮.
   - Predefinita Compatta solo nello spazio del locale, Normale nelle pagine vere. Una volta scelta, vale ovunque per quell'utente.
   - Inventario: modifico la card dove sta, senza estrarla dal pannello.

6. Permessi e viste («Guarda come»)
   - Amministratore: vede tutto, con tre viste: «Tutto insieme», «Per locale (destinazione)», «Per luogo di conservazione».
   - Giulia: Bar di Al Manthia. Vede solo quel luogo e i suoi prodotti.
   - Marco: Ristorante di Al Manthia. Vede solo inventario e lista del Ristorante.
   - Prezzi spenti: prezzo nascosto sulle card e voce tolta da «Visualizza dati».
   - Menu dello spazio: Destinazione > Lista della Spesa, Inventario, ecc., con il filtro per luogo in alto.
   - In questa bozza l'assegnazione dei collaboratori è solo a schermo (esempi di «Guarda come»): il database non la conosce ancora.

7. Riga per il fornitore
   - «Porta in: Frigo 1 (3 casse), Cella 2 (2 casse)» mostrata solo nell'anteprima «Locali e Danea», sotto l'ordine d'esempio. Non entra nei campi Danea.
   - Preparazione e Consegne vere non vengono toccate.

8. Test, roadmap, prove
   - Test delle regole: prodotti visibili per luoghi assegnati, somma divisa diversa senza blocco, totale per destinazione, densità predefinita per posto, menu senza prezzo, riga «Porta in».
   - Screenshot su computer e telefono: «Visualizza dati» e ⋮ aperti sulla card compatta, Giulia al Bar, Marco al Ristorante, amministratore nelle tre viste, pagine vere Lista e Inventario invariate.
   - `roadmap.md` aggiornato.

## Fase reale (solo descrizione)

- Destinazioni: arrivano dall'anagrafica Danea del fornitore in `customer_destinations` (`danea_reference`, `label`, `address_id`, `buyer_company_id`). L'importazione da Danea non esiste e va costruita. Una destinazione nuova non abbinata resta «Locale da abbinare» e ferma lo scarico dell'ordine, come nell'anteprima.
- Abbinamento: serve un legame tra la destinazione del fornitore (`customer_destinations`) e l'indirizzo del cliente (`addresses`). Oggi non c'è: `customer_destinations.address_id` punta all'indirizzo nella scheda del fornitore. Da decidere insieme prima di costruire.
- Luoghi: li crea una volta l'amministratore del cliente in `inventory_locations` con `destination_address_id`. I luoghi esistenti restano senza destinazione finché l'amministratore non li assegna; nessun passaggio automatico.
- Prodotto → luoghi: `product_habitual_locations`, sempre tramite `set_product_habitual_locations`.
- Lista: `shopping_lists.delivery_address_id` per la destinazione; divisione in `shopping_list_item_location_splits`.
- Ordini: `purchase_orders.destination_address_id` per il documento. La riga «Porta in» viene fotografata sull'ordine all'invio e letta dal fornitore in Preparazione e Consegne. Nell'esportazione Danea vanno solo i campi Delivery* della destinazione.
- Collaboratori: una tabella nuova di assegnazioni (membro → destinazione e/o luogo), scritta solo dall'amministratore tramite funzione. Le letture di Lista e Inventario filtrano nel database con l'utente entrato, così un collaboratore non riceve mai dati di altri luoghi. Stesso criterio per i prezzi.

## Dettagli tecnici

- Migrazione registrata con lo strumento della bozza: colonna con indice, tabella con regole di accesso per `is_company_member(company_id)`, funzione `set_shopping_item_location_splits` SECURITY DEFINER con `search_path = public` che verifica l'appartenenza con `auth.uid()`.
- `card-display.ts`: densità nel JSON di `user_grid_preferences.columns`; `useCardDisplay(view, { defaultDensity })`; campo `locations`; menu senza prezzo con `pricesHidden`.
- `shopping-list-card.tsx`, `shopping-list-panel.tsx`, `inventory-count-panel.tsx`: prop facoltative `defaultDensity`, `hidePrices`, `locationIds`, tutte con predefinito uguale a oggi.
- `site-workspace-preview.tsx`, `admin-overview-preview.ts`, `sites-preview.ts` e test, `locations-tabs-mockup.tsx` (riga «Porta in»), `db/seed.sql`, `roadmap.md`.
- Rischi: i due pannelli sono grandi e usati ogni giorno. Confermare un inventario nello spazio del locale muove il semaforo Inventario → Lista dell'azienda, come nella pagina vera. Il filtro per luogo in questa bozza nasconde a schermo, non protegge i dati.
- Lavoro ampio: lo costruisco a passi, nell'ordine 1 → 8, verificando le pagine vere dopo ogni passo.
