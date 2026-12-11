## Parte A — Solo grafica (1, 3, 4, 6)

### 1. Messaggio in alto nella Home
Cosa ho trovato
- Il testo è «Bentornato, nome» nel riquadro scuro della Home; sopra c'è la barra scura fissa con marchio, assistenza e campanella.
- Provato in questa bozza a 320, 390 e 768 px in un browser normale: il riquadro si vede intero. Il taglio quindi non dipende dalla larghezza.
- Già fatto il 9/12 (45e39fa0): spazio per la barra di sistema sul solo avviso «Nuova versione».
- La barra fissa in alto non tiene conto dello spazio della barra di sistema: la barra in basso lo fa già, quella in alto no, e la pagina non dichiara di estendersi sotto la barra di sistema. Con l'app aperta dall'icona sul telefono questo è il punto più probabile del taglio. Causa non ancora confermata.

Cosa propongo
- Primo passo: confermare la causa sulla schermata di Andrea (da rimandare) simulando la barra di sistema.
- Poi: spazio di sicurezza in alto per barra fissa e avviso di aggiornamento, e nome lungo che va a capo senza uscire dal riquadro. Verifica a 320, 360, 390, 430, 768 px.

### 3. Messaggi dopo «invio ordine»
Cosa ho trovato
- Tutti i messaggi dell'app passano da un unico punto, senza posizione né durata impostate: escono in basso e restano circa 4 secondi. In basso ci sono già barra di navigazione e Carrello, quindi si sovrappongono.
- Lista della Spesa e Ordini ne emettono circa 180; l'invio mostra «Ordine inviato a …», «… ordini B2B inviati», «Lista completata e chiusa».

Cosa propongo
- Messaggi in alto al centro, sotto la barra di sistema, testo breve, 2 secondi per gli esiti riusciti.
- Gli errori restano più a lungo e si chiudono con un tocco: un errore non deve sfuggire.
- Alternativa: lasciare tutto com'è e togliere solo gli esiti riusciti dell'invio ordine.

### 4. Scheda con quantità inserita
Cosa ho trovato
- La quantità della scheda viene dalla bozza sul telefono (non ancora confermata) o da quella salvata sulla riga della Lista. Oggi la scheda non cambia aspetto.
- Già presenti solo badge verdi e righe ocra nel Carrello (68d21633); le schede non cambiano.
- Regola salvata il 22/11: lo sfondo della scheda è la tinta del fornitore, gli stati si mostrano solo su bordo e badge. Il verde del tema esiste già ed è usato per «completo».

Cosa propongo
- Scheda con quantità maggiore di zero: bordo verde più spesso, fascia verde e quantità in evidenza, su Card, Righe e schede «non in lista»; tinta del fornitore invariata.
- Bozza non confermata e quantità confermata restano distinguibili (bordo tratteggiato / pieno). «Non acquistare» e zero non si colorano.

### 6. Carrello in alto
Cosa ho trovato
- Già fatto: barra Carrello in basso nella Lista con conteggio (376466e5, 4253de91) e numero nel riquadro Home (16e6da3a). Manca solo l'icona in alto, accanto ad assistenza e campanella.
- Il numero dei prodotti con quantità salvata e non ancora ordinati è già calcolato per il riquadro «Lista della Spesa» della Home (stessa lettura, nessuna nuova). Le quantità non confermate sono nella bozza sul telefono.
- Il filtro «Con quantità» esiste già nella Lista.

Cosa propongo
- Icona carrello accanto alla campanella (telefono e computer) con numero = prodotti salvati ancora da ordinare + bozze sul telefono, senza doppi conteggi. Nascosta a chi non ha gli Acquisti.
- Tocco: apre la Lista della Spesa con «Con quantità» già attivo. Solo lettura.
