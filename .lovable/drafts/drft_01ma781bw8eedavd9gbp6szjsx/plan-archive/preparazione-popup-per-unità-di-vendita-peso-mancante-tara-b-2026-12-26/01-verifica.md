# Preparazione: popup per unità di vendita, peso mancante, tara, bilance, lotto

Tre blocchi. Costruisco solo quello che approvi, uno alla volta, e mi fermo dopo ciascuno con prove e schermate. Niente pubblicazione, nessun dato reale, Danea non viene toccato.

## Cosa ho verificato in questa bozza

- **Nomi dei dati.** La Preparazione oggi non legge `ordered_quantity`/`unit_code`: legge `purchase_quantity` e `purchase_unit_code` della riga d'ordine come «ordinato», e `price_unit_code` come unità di vendita. `package_id` esiste. Le righe di preparazione hanno i campi che hai elencato.
- **Stati di riga.** Sono tre: in attesa, confermata, non disponibile. Una regola del database vieta a una riga «non disponibile» di avere quantità o peso. Quindi «È finito» con qualcosa già pesato non può usare quello stato: serve un dato in più sulla riga (vedi Blocco 1).
- **Avvisi.** La tabella degli avvisi della campanella non ha automatismi agganciati: scrivere un avviso non fa partire push né email. Il push esistente della Preparazione parte solo su «preso in carico» e «pronto», non sulle azioni nuove.
- **«Le mie richieste» del cliente non è in questa bozza**: si trova nell'app, non qui. Da quel codice risulta che mostra «Non disponibile» per la riga non disponibile e la quantità preparata quando è diversa dall'ordinata. Il Blocco 1 mantiene proprio quei due stati, quindi il risultato è quello atteso; la prova a schermo sarà possibile solo dopo aver aggiornato la bozza con l'app.
- **Lotti.** In questa bozza non ci sono lotti (i 315 sono nell'app): userò solo lotti inventati. I lotti sono legati al prodotto del fornitore; una riga senza prodotto collegato non avrà lotti da proporre.
- **Tare e bilance.** Non esistono tabelle né pagine.
- **Piano precedente.** Il vecchio passo 3 («Togli tara») viene sostituito dal Blocco 2. Restano in sospeso, invariati: blocco scarico Danea, calcolatrice, articolo in più, netto in Danea.
