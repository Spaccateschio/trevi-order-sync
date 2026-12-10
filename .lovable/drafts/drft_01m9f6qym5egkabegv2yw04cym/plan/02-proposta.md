## Parte 2 — Proposta

### A. Un solo controllo per proposta, conferma e chiusura automatica
Una funzione di sola lettura nel database, `ddt_order_line_matches(order_id)`, che per ogni riga d'ordine restituisce: riga del DDT abbinata (documento + posizione), quantità, unità, prezzo, esito (`abbinata`, `differenza`, `eccedenza`, `da_controllare`, `mancante`) e motivo leggibile, più l'elenco delle righe del DDT rimaste senza riga d'ordine.

- La proposta a schermo la legge al posto di `matchIncassiLines`.
- «Conferma carico» la richiama al momento della scrittura al posto dei suoi conteggi per codice.
- La chiusura automatica la usa al posto dei controlli dentro `_auto_close_receive_lines`.

Le regole di documento valido, unità e `needs_review` diventano le stesse nei tre punti (quelle più prudenti: DDT Incassi collegato, unità riconducibile alla U.M. di magazzino). Restano diverse solo le decisioni: la persona può scegliere, il sistema no.

### B. Abbinamento riga per riga
Il codice serve solo a formare il gruppo; dentro il gruppo ogni riga del DDT va a **una sola** riga d'ordine e viceversa.

1. Stesso codice, una riga per parte: come oggi.
2. Più righe per parte: prima le coppie con stessa quantità e unità, poi le restanti nell'ordine in cui compaiono.
3. Più righe nel DDT che nell'ordine (il tuo esempio della richiesta del giorno prima): la riga in più **non blocca**. Viene mostrata come «Riga in più nel documento» e resta a una persona decidere se caricarla.
4. Più righe nell'ordine che nel DDT: le righe d'ordine rimaste sono «mancanti» e restano a una persona.

L'abbinamento usato viene registrato in una tabella nuova (`receipt_ddt_line_matches`: riga d'ordine, documento, posizione e copia della riga del DDT, chi ha confermato), così resta la fotografia anche se Incassi rimanda il documento.

### C. Conferma automatica dopo un'ora
- L'ora parte da `consegna_at`, ma mai prima del momento in cui la consegna è arrivata all'app: nuova colonna `consegna_registrata_at` su `supplier_delivery_documents`, compilata solo per i documenti futuri. Si usa il più tardo dei due.
- Non più tutto o niente: si confermano da sole **solo le righe con esito `abbinata`**, alla quantità del DDT. Le altre restano aperte e l'ordine resta «parzialmente consegnato» finché una persona non le chiude.
- Segno sulla riga: nuova colonna `auto_confirmed_at` su `goods_receipt_items` (vuota per tutti i carichi esistenti). A schermo: etichetta «Confermata automaticamente» con data e ora, in Ordini fornitore e nel dettaglio dell'ordine.
- Correzione dopo: nuovo comando «Correggi» sulla riga, che **non tocca** lotto e movimento già scritti; aggiunge un movimento di rettifica collegato alla riga (quantità in più o in meno, motivo obbligatorio) e toglie l'etichetta sostituendola con «Corretta da …». Se la differenza va segnalata al fornitore, apre la contestazione già esistente.
- Interruttore: resta `delivery_auto_close_settings`, spento. In più un secondo interruttore lato cliente, così un cliente può rifiutare la conferma automatica anche se il fornitore l'ha accesa.

### D. Cosa resta sempre a una persona
- Quantità diversa dal DDT o dall'ordinato (in meno, o in più non in kg).
- Righe d'ordine senza riga nel DDT e righe del DDT senza riga d'ordine.
- Unità diverse non riconducibili al magazzino, pezzi con decimali, righe che Incassi segna da controllare.
- Più documenti sullo stesso ordine, consegna già dichiarata dal fornitore, contestazioni aperte.
- Merce danneggiata e sostituzioni: sempre e solo a mano.

### E. Ordine dei lavori
1. Anteprima con dati finti: riga «Confermata automaticamente», «Correggi», «Riga in più nel documento», codice ripetuto abbinato riga per riga. Nessun dato reale.
2. Tuo ok sull'anteprima.
3. Funzione condivisa di sola lettura + prove sui casi (codice ripetuto da una parte, dall'altra, da entrambe; kg in più; pezzi ordinati e kg ricevuti), solo nei dati di questa bozza.
4. Proposta a schermo e «Conferma carico» sulla funzione condivisa.
5. Conferma automatica per riga, segno e correzione, con interruttore spento.

Ogni passo si ferma e aspetta il tuo ok. Nessuna pubblicazione.
