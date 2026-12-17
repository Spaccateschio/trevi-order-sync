# Spazio del locale: card vere e compatte

Solo anteprima, additive only, nessuna migrazione.

## Cosa ho verificato

- La card vera della Lista (`ShoppingListCard`, 960 righe) e i fornitori sulla card (`CardSuppliers`, 1234 righe) non accettano dati finti: leggono dal database prezzi, U.M., fornitori e quote, e salvano con i comandi veri (stella, ripartizioni, acquisto diretto, U.M.). Montare la sola card con dati inventati non è possibile.
- Le pagine intere invece si montano senza modifiche: `ShoppingListPanel` chiede solo l'azienda, `InventoryCountPanel` chiede azienda, archivio e se l'utente è amministratore. Sono gli stessi componenti delle pagine Lista della Spesa e Inventario.
- Elenco funzioni della Lista: confermo tutto quello che hai scritto. In più ci sono: riga «Come l'ultima volta», prezzo «Su richiesta», avviso del nome cambiato dal fornitore, card aperta/chiusa su telefono.
- Inventario: la card (`ProductCard`) sta dentro il pannello da 4462 righe e ha: vista card/righe, campi attivabili, quantità fisica con conferma, stella, riconteggio, non conformità e revoca, proposta, storico, apertura scheda prodotto, nota, correzione del conteggio per l'amministratore, blocco del ciclo. Le scelte di visualizzazione dell'Inventario sono separate da quelle della Lista.
- Dati d'esempio della bozza: l'utente demo è su «Trevi Fruit Srl», che ha solo 2 prodotti e 2 liste aperte; nessun inventario iniziato.
- Collegamento al locale: `shopping_lists.delivery_address_id` e `delivery_address_text` esistono ma non sono mai usati (0 liste). `inventory_sessions.location_id` e `inventory_counts.location_id` puntano a `inventory_locations`, che oggi sono le zone del magazzino, non le destinazioni di consegna.

## Il punto da decidere: le card vere salvano davvero

Se nello spazio del locale ci sono le card vere, i loro comandi salvano nell'azienda con cui sei entrato, come nelle pagine Lista e Inventario. Nella bozza finiscono solo nei dati della bozza (separati dall'app). Se un giorno accetti la bozza, quella pagina salverebbe nei dati veri dell'azienda di chi la apre.

Scelta proposta (A): card vere e funzionanti, con una riga fissa in alto «Qui lavori sui dati della tua azienda: i locali sono ancora un esempio». Prima di accettare la bozza, la pagina si toglie o si collega ai locali veri.

Alternative:
- B. Card vere ma in sola lettura nello spazio del locale: tutte le funzioni si vedono, i comandi che salvano sono spenti. Non dimostra che funzionano.
- C. Tenere la copia visiva di oggi. È quello che non vuoi.

Nota: questa scelta supera la regola di progetto «anteprime solo con stato locale». Procedo con A solo perché lo chiedi esplicitamente.

## Cosa costruisco

1. Card vere al posto della copia
   - Elimino `site-cards-preview.tsx` e i dati finti delle card in `admin-overview-preview.ts` con i loro test.
   - In `site-workspace-preview.tsx` le voci «Lista della Spesa» e «Inventario» montano `ShoppingListPanel` e `InventoryCountPanel` con l'azienda dell'utente entrato. Schede e tab Acquisti e Documenti restano come sono.
   - Aggiungo prodotti d'esempio alla bozza per «Trevi Fruit Srl» (una dozzina, con fornitori e una lista aperta), così le card hanno contenuto. Sono dati d'esempio di questa bozza.

2. Locale nell'intestazione e sottoinsieme di prodotti
   - Nome del locale e azienda restano nella barra fissa; sopra le card una riga «Lista di: Bar · ALDER SRL».
   - Sottoinsieme per locale: un parametro facoltativo sui due pannelli che nasconde dalla vista i prodotti fuori dall'elenco del locale. È sola presentazione: non cambia liste, conteggi né quantità. L'abbinamento locale → prodotti è un esempio scritto nel codice dell'anteprima, per codice prodotto.
   - Senza quel parametro i pannelli si comportano come oggi.

3. Densità «Compatta» sulla card vera
   - Nel menu «Visualizza dati» della Lista, nuova scelta «Densità: Normale / Compatta», salvata per utente insieme alle altre scelte (stesso posto, nessuna modifica alla struttura dei dati).
   - Compatta: foto 40 px, badge di stato accanto al nome, codice e categoria su una riga, informazioni su una riga, quantità + U.M. + tasti rapidi in fila, griglia 3/2/1 colonne, tasti ≥ 40 px su telefono.
   - Ciò che non entra sulla card compatta resta nel menu ⋮: fornitori e ripartizioni, acquisto diretto, note, blocco/conferma, cancella quantità, copia nei miei prodotti, non acquisto, ripristino.
   - Predefinito: Compatta nello spazio del locale, Normale nelle pagine vere. Scelta dichiarata: quando l'utente sceglie una densità, vale ovunque per lui (una sola scelta salvata, non due).
   - Inventario: stessa opzione nel suo menu dei campi e stessa disposizione compatta, modificando la card dove sta oggi, senza spostarla.

4. Prezzi del collaboratore
   - Con prezzi spenti per quell'azienda, lo spazio del locale passa ai pannelli un parametro che nasconde il prezzo sulle card e toglie la voce «Prezzo acquisto» da «Visualizza dati».
   - È un nascondere a schermo, valido per l'anteprima. Nella fase reale il divieto va messo nel database.

5. Test, roadmap, prove
   - Test: densità predefinita per posto e scelta salvata, voci del menu senza prezzo, filtro dei prodotti per locale, compatibilità con le scelte già salvate.
   - Prove su computer e telefono con screenshot: card compatta, menu «Visualizza dati» aperto, menu ⋮ aperto, collaboratore senza prezzi, pagine vere Lista e Inventario invariate.
   - `roadmap.md` aggiornato.

## Fase reale (solo descrizione, niente adesso)

- Lista: il campo che già esiste è `shopping_lists.delivery_address_id` → `addresses.id`; per gli ordini c'è già `purchase_orders.destination_address_id`. Una lista per locale userebbe quel campo.
- Inventario: oggi non esiste un legame con la destinazione. `location_id` porta alle zone del magazzino. Serve una decisione tua: o le zone appartengono a un locale, o conteggi e giacenze ricevono un campo locale. Non scelgo io.
- Giacenza: `stock_lots.location_id` è anch'esso per zona; vale la stessa decisione.

## Opzione, solo con il tuo ok

Estrarre la card dell'Inventario dal pannello da 4462 righe in un file suo. Renderebbe più sicure le modifiche future, ma tocca molto codice vero. In questo piano non lo faccio: aggiungo la densità dentro il file esistente.

## Dettagli tecnici

- `src/components/shopping/card-display.ts`: `DisplayDensity`, densità dentro il JSON di `user_grid_preferences.columns` accanto a `visibility`; `useCardDisplay(view, { defaultDensity })`; `menuDisplayFields` con contesto `pricesHidden`.
- `shopping-list-card.tsx`: prop `density`; `shopping-list-panel.tsx`: prop facoltative `defaultDensity`, `hidePrices`, `previewProductCodes`, classi della griglia per la densità.
- `inventory-count-panel.tsx`: stesse tre prop facoltative e disposizione compatta in `ProductCard`.
- `site-workspace-preview.tsx`, `admin-overview-preview.ts` e test, `db/seed.sql`, `roadmap.md`. Eliminato `site-cards-preview.tsx`.
- Rischi: i due pannelli sono grandi e usati ogni giorno; ogni prop nuova ha un predefinito che lascia il comportamento attuale, verificato sulle pagine vere. Confermare un inventario nello spazio del locale muove il semaforo Inventario → Lista dell'azienda, come nella pagina vera.
