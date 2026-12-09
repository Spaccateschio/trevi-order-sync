# Icona «i» sul prezzo della Lista della Spesa

## Risposte (verificate in sola lettura)

### 1. Dove nasce «(indicativo)» e da dove arriva il prezzo
- Il testo nasce in `src/components/shopping/catalog-entries.tsx` (card prodotto della Lista), nella riga che compone `priceText`: «Prezzo … / U.M. netto|lordo (indicativo)». È scritto fisso nel codice, uguale per tutti.
- Il prezzo della card viene cercato in quest'ordine:
  1. `supplier_price_series` (riga `kind = 'observed_price'` della tua azienda, per prodotto): campi `current_net_price`, altrimenti `current_gross_price`, con `current_price_unit_code` e `current_observed_at`. È l'ultimo prezzo osservato.
  2. Se manca e il prodotto è di un fornitore B2B: lettura `buyer_catalog_prices` → `net_price` del listino assegnato a te dal fornitore (`customer_records.assigned_price_list_number` → `danea_price_lists`).
  3. Se manca ed è un tuo prodotto: `product_supplier_costs.supplier_net_price` con U.M. `products.danea_um` (costo Danea).
- Nella vista a righe il prezzo breve (`row-price.ts`) non riporta la dicitura «(indicativo)».

### 2. Listino da Danea e data di aggiornamento
- La data esiste già ed è per fornitore: `seller_price_info.last_price_update_at` (una riga per azienda venditrice), con `last_price_update_source` (invio Danea o modifica manuale).
- Viene scritta solo quando un invio Danea si conclude con prezzi davvero cambiati (`danea_record_price_list_update`) o quando netto/lordo cambiano a mano.
- Il cliente collegato la legge già con `seller_price_info_for` (sola lettura).
- Limite: esiste solo per i fornitori B2B presenti nell'app. Per fornitori non B2B e per il costo Danea dei tuoi prodotti non c'è una data di listino: lì la riga «Listino aggiornato il» non comparirà.

### 3. Impostazioni del fornitore e dove salvare il testo
- Le impostazioni vivono in Amministrazione, riquadro «Prezzi di vendita ai clienti» (`seller-price-info-form.tsx`): orario abituale e «Testo mostrato ai clienti» (`seller_price_info.info_text`), salvati con `set_seller_price_info`.
- Quel testo oggi compare già nell'invio ordine, nel dettaglio ordine e nell'icona «i» del catalogo fornitore, con un predefinito diverso da quello che chiedi.
- Per non toccare tabelle esistenti userei, nella fase reale, una tabella nuova (una riga per azienda venditrice) con due soli dati: testo del popup e «mostra icona sì/no», scritta solo dall'amministratore del fornitore tramite funzione dedicata e letta dai clienti collegati.

## Cosa costruisco ora (anteprima, dati finti)

Pagina separata `/acquisti/prezzo-info-anteprima`, senza letture né scritture:

- Card prodotto finte della Lista con il prezzo «Prezzo 4,80 € / kg netto» e, al posto di «(indicativo)», un pulsante «i» (tastiera, focus visibile, area di tocco 44 px, etichetta per lettori di schermo).
- Popup al tocco/clic con:
  - testo del fornitore, oppure il predefinito: «Prezzo indicativo, aggiornato in base al listino inviato da Danea. Può variare e non vale per consegne a molti giorni di distanza. Il prezzo definitivo è quello applicato dal fornitore alla consegna.»
  - riga «Listino aggiornato il <data>» solo quando la data c'è.
- Quattro casi d'esempio affiancati: fornitore senza testo (predefinito), fornitore con testo proprio, fornitore che ha spento l'icona (solo prezzo), fornitore senza data di listino.
- Riquadro finto «Impostazioni del fornitore» con campo «Testo del popup prezzo» (max 500 caratteri), interruttore «Mostra l'icona», «Ripristina testo predefinito» e anteprima dal vivo della card e del popup. Nulla viene salvato.
- Nessun limite di giorni tra ordine e consegna.

La Lista della Spesa vera resta invariata finché non dai l'ok.

## Dopo il tuo ok (non in questa fase)
- Tabella nuova e funzioni di lettura/scrittura, campo vero in Amministrazione, icona nella card reale al posto di «(indicativo)».
- Da decidere allora: tenere il testo del popup separato da «Testo mostrato ai clienti» già esistente, oppure usare un solo testo per entrambi.

## Dettagli tecnici
- File nuovi: `src/routes/_authenticated/acquisti.prezzo-info-anteprima.tsx`, `src/components/pricing/price-popup-mockup.tsx`, modulo puro `src/lib/price-popup.ts` (testo predefinito, scelta testo, visibilità icona e data) con test.
- Popup con il componente Popover già in uso (shadcn), chiusura con Esc e tocco esterno, rispetto di `prefers-reduced-motion`.
- Nessuna migrazione, nessuna modifica a `catalog-entries.tsx`, ordini, prezzi o Danea. Nessuna pubblicazione.
