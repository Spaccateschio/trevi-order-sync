## Parte B — Dati e regole (2, 5, 7, 8)

### 2. Carrello che resta pieno dopo l'invio
Cosa ho trovato
- Quantità confermata: `shopping_list_items.decided_quantity` (con `decided_unit_id` / `decided_unit_code`). Ripartizione per fornitore: `shopping_list_item_suppliers`. Ordine: `purchase_orders` + `purchase_order_items`, legate alla riga da `source_assignment_id`.
- Quantità non ancora confermata: archivio locale del telefono, una bozza per persona + azienda + lista. Questa viene già cancellata a invio e chiusura.
- Perché non si svuota: la quantità salvata è l'origine dell'ordine e per regola non viene mai azzerata. La pagina passa al nuovo acquisto vuoto solo quando la generazione riesce per tutti i fornitori scelti o la Lista si chiude. Inviando un solo fornitore dall'aeroplanino la Lista resta aperta e le schede inviate restano con la loro quantità e «In ordine».
- Già fatto: dopo la generazione riuscita di tutti i fornitori la pagina riparte vuota e la bozza sul telefono viene cancellata. Il 9/12 (16e6da3a) le righe ordinate sono state lasciate apposta con quantità e «In ordine»: è questa la parte da cambiare.
- Al rientro la lista corrente la decide `shopping_current_list`: se resta anche una sola riga con quantità non coperta da un ordine inviato, riapre la stessa Lista con tutte le quantità, comprese quelle già inviate.

Cosa propongo (solo presentazione, nessun dato toccato)
- Dopo l'invio riuscito a un fornitore, le sue schede tornano «Da acquistare —»; sotto resta «Già ordinato 5 kg · numero ordine». Vale anche al rientro, usando i fatti d'ordine già letti (`shopping_list_order_facts`).
- Storico, ordini e quantità salvate restano intatti.
- Da verificare come primo passo: riordinare lo stesso prodotto mentre la Lista ha ancora altro lavoro aperto. Il database protegge le quote già in ordine; se serve cambiare una regola mi fermo e te lo riporto, senza aggirarla.

### 5. «Prezzo … (indicativo)»
Cosa ho trovato
- Non esiste un'impostazione dell'azienda o del rapporto che nasconde il prezzo. Tre cose decidono ciò che si vede:
  1. Scelta personale «Prezzo acquisto» nel menu «Cosa vedere»: `user_grid_preferences` (chiavi `lista-spesa-card` e `lista-spesa-row`) più una copia sul telefono. È per persona, accesa in partenza.
  2. Tipo di scheda: il testo lungo «Prezzo 1,10 € / kg netto (indicativo)» esiste solo sulle schede dei prodotti non ancora in Lista. Le schede già in Lista mostrano «Prezzo 1,10 €/kg» senza «(indicativo)».
  3. Esistenza del prezzo, in ordine: ultimo prezzo osservato (`supplier_price_series`), poi listino assegnato dal fornitore al cliente (`customer_records.assigned_price_list_number` → `product_prices`, con rapporto attivo), poi costo Danea (`product_supplier_costs`). Senza nessuno: «Prezzo su richiesta».
- Già fatto il 9/12 (4684c330): solo un'anteprima dell'icona informativa sul prezzo, non collegata alla Lista. La scritta «(indicativo)» è del 24/11 (2bcadbab) ed è ancora presente.
- Differenza con Alder, da confermare sul dato reale: o in Alder «Prezzo acquisto» è spento per quella persona, o Alder guarda schede già in Lista mentre gli account nuovi, senza Lista, vedono le schede con il testo lungo.

Cosa propongo
- Nessuna modifica finché Andrea non dice cosa deve sparire. Se è la parola «(indicativo)»: stesso testo breve su tutte le schede. Se è il prezzo: decidere se resta scelta personale o diventa predefinita spenta.

### 7. Unità di misura (solo kg)
Cosa ho trovato
- Fornitore B2B: si scelgono solo le unità pubblicate dal venditore sul suo articolo (`product_sale_units`; la predefinita è l'unità Danea `products.danea_um`). Se il venditore ha pubblicato solo kg, il cliente vede solo kg. Si sistema nella scheda prodotto del venditore, scheda Vendita; può farlo l'amministratore del fornitore.
- Fornitore non B2B o acquisto diretto: valgono le unità di acquisto del prodotto del cliente (`product_purchase_units`, scheda prodotto → Acquisto); se non ce ne sono, quelle del collegamento prodotto–fornitore, oppure testo libero. Può cambiarle l'amministratore del cliente.
- Arance calibro 90 / 108: quale dei due casi sia va letto sul dato reale; se la scheda mostra un fornitore B2B, è il venditore che deve aggiungere l'unità.

Cosa propongo
- Niente da correggere: le regole esistono già. Facoltativo: sotto il selettore una riga «Unità decise dal fornitore» oppure «Aggiungi unità nella scheda prodotto», così si capisce dove intervenire.

### 8. «Assegnazione da verificare»
Cosa ho trovato
- Il 4/12 (02184ff5) è stata tolta solo la dicitura «Quantità non confermata»; questo avviso è rimasto.
- Lo stato viene da `shopping_list_item_state`. Diventa «da verificare» in tre casi: quantità indicata ma senza unità; quote in unità non confrontabili con la quantità; riga con quote fornitore (`shopping_list_item_suppliers`) ma `decided_quantity` vuota.
- Il terzo è il caso MELANZANE TONDE IT: c'è una quota (anche 0 kg) e nessuna quantità, da cui «Quantità mancante» e «Assegnato 0 kg · obiettivo non indicato». Non è un errore dei dati: è la regola che tratta «nessuna quantità» come problema. Nei dati di esempio della bozza le 3 righe senza quantità sono tutte in questa condizione.

Cosa propongo (solo presentazione, regola del database invariata)
- Senza quantità: nessun avviso e nessun «obiettivo non indicato», su telefono e computer.
- L'avviso resta nei due casi veri: unità mancante o quote non confrontabili.
- Prova automatica sulla regola: senza quantità nessun avviso; con unità non confrontabili avviso presente.

## Dettagli tecnici
- Ordine di lavoro: 8, 4, 3, 1, 6, poi 2; 5 e 7 solo dopo le risposte.
- File previsti: `app-shell.tsx`, `ui/sonner.tsx`, `__root.tsx` (viewport), `shopping-list-card.tsx`, `shopping-mobile-card.tsx`, `catalog-entries.tsx`, `card-suppliers.tsx`, percorso della Lista (parametro del filtro), un piccolo aiuto puro con prova per avviso e conteggio.
- Nessun comando di scrittura nuovo, nessuna funzione del database cambiata.
- Verifica nella bozza con dati di esempio a 390 px e su computer; nessun invio reale.
