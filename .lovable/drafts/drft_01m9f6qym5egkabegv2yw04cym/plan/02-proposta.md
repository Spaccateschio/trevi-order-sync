## Parte 2 — Proposta

### A. Un solo controllo per proposta, conferma e chiusura automatica
Una funzione di sola lettura nel database, `ddt_order_line_matches(order_id)`, che per ogni riga d'ordine restituisce: riga del DDT abbinata (documento + posizione), quantità, unità, prezzo, esito (`abbinata`, `differenza`, `eccedenza`, `da_controllare`, `mancante`) e motivo leggibile, più l'elenco delle righe del DDT rimaste senza riga d'ordine.

- La proposta a schermo la legge al posto di `matchIncassiLines`.
- «Conferma carico» la richiama al momento della scrittura al posto dei suoi conteggi per codice.
- La chiusura automatica la usa al posto dei controlli dentro `_auto_close_receive_lines`.


### B. Abbinamento riga per riga
Il codice serve solo a formare il gruppo; dentro il gruppo ogni riga del DDT va a **una sola** riga d'ordine e viceversa.

1. Stesso codice, una riga per parte: come oggi.
2. Più righe per parte: prima le coppie con stessa quantità e unità, poi le restanti nell'ordine in cui compaiono.
3. Più righe nel DDT che nell'ordine (il tuo esempio della richiesta del giorno prima): la riga in più **non blocca**. Viene mostrata come «Riga in più nel documento» e resta a una persona. L'abbinamento usato viene salvato in una tabella nuova, come fotografia.
4. Più righe nell'ordine che nel DDT: le righe d'ordine rimaste sono «mancanti» e restano a una persona.


### C. Conferma automatica dopo un'ora
- L'ora parte da `consegna_at`, ma mai prima del momento in cui la consegna è arrivata all'app: nuova colonna `consegna_registrata_at` su `supplier_delivery_documents`, compilata solo per i documenti futuri. Si usa il più tardo dei due.
- Non più tutto o niente: si confermano da sole **solo le righe con esito `abbinata`**, alla quantità del DDT. Le altre restano aperte e l'ordine resta «parzialmente consegnato» finché una persona non le chiude.
- Segno sulla riga: nuova colonna `auto_confirmed_at` su `goods_receipt_items` (vuota per tutti i carichi esistenti). A schermo: etichetta «Confermata automaticamente» con data e ora, in Ordini fornitore e nel dettaglio dell'ordine.
- L'interruttore resta `delivery_auto_close_settings`, spento.
- Correzione dopo: nuovo comando «Correggi» sulla riga, che **non tocca** lotto e movimento già scritti; aggiunge un movimento di rettifica collegato alla riga (quantità in più o in meno, motivo obbligatorio) e toglie l'etichetta sostituendola con «Corretta da …».

### D. Cosa resta sempre a una persona
- Quantità diversa dal DDT o dall'ordinato (in meno, o in più non in kg).
- Righe d'ordine senza riga nel DDT e righe del DDT senza riga d'ordine.
- Unità diverse non riconducibili al magazzino, pezzi con decimali, righe che Incassi segna da controllare.
- Più documenti sullo stesso ordine, consegna già dichiarata dal fornitore, contestazioni aperte.

### E. Ordine dei lavori
1. Anteprima con dati finti: riga «Confermata automaticamente», «Correggi», «Riga in più nel documento», codice ripetuto abbinato riga per riga. Nessun dato reale.
2. Tuo ok sull'anteprima.
3. Funzione condivisa di sola lettura + prove sui casi (codice ripetuto da una parte, dall'altra, da entrambe; kg in più; pezzi ordinati e kg ricevuti), solo nei dati di questa bozza.
4. Proposta a schermo e «Conferma carico» sulla funzione condivisa.
5. Conferma automatica per riga, segno e correzione, con interruttore spento.

