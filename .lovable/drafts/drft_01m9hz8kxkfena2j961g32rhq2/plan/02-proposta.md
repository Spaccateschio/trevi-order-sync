## 2. Proposta

### Schermata (cliente)
```text
┌ DDT n. 123 del 11/12 · Fornitore ─────────────┐
│ [   CONFERMA RICEZIONE MERCI   ]  (grande)    │
│  Segnala un problema sulla consegna  (piccolo)│
│  + Aggiungi una nota  (chiuso, facoltativo)   │
├───────────────────────────────────────────────┤
│ Zucchine      Richiesto 5 kg · DDT 5 kg       │
│                         Segnala un problema › │
│ Insalata      Richiesto 6 · DDT 5 casse       │
│   ⚠ Merce rovinata      Segnala un problema › │
└───────────────────────────────────────────────┘
```
- Un tocco su «Conferma ricezione merci» conferma tutte le righe alle quantità del DDT, con le stesse regole della conferma automatica (che resta dopo un'ora).
- Le righe che la conferma automatica non considera sicure (unità diverse, riga non trovata nel DDT) restano «da confermare» **senza bloccare le altre**, come già fa l'automatico.
- «Segnala un problema» su ogni riga e sull'intera consegna: scelta fra Reso, Merce rovinata o qualità scadente, Quantità diversa da quella scritta, Prodotto diverso da quello ordinato, Non arrivato, Altro; poi la descrizione. Si può fare prima o dopo la conferma. Le altre righe restano confermate.
- Nota facoltativa sulla consegna: campo chiuso che si apre con un tocco.
- «Correggi» resta, dentro il dettaglio della riga, non in primo piano.
- La schermata attuale riga per riga (OK / Parziale / Mancante) non viene tolta: resta dietro «Controlla riga per riga» e per gli ordini senza DDT.

### Aggancio alla contestazione esistente (riuso)
- Stessa tabella, stessa descrizione, stesso storico. Si aggiungono solo: due motivi nuovi («Reso», «Prodotto diverso») e la possibilità di legare la segnalazione all'intera consegna.
- Corrispondenza: Merce rovinata → Qualità; Quantità diversa → Quantità inferiore/superiore; Non arrivato → Non consegnato; Altro → Altro.
- La segnalazione **non cambia** stato dell'ordine, DDT, carico, lotti o giacenze: è solo un avviso con righe, motivo e descrizione.

### Cosa vede il fornitore
- In «Ordini clienti»: etichetta «Problema segnalato» sull'ordine e, nel dettaglio, l'elenco in sola lettura: prodotto, motivo, descrizione, data.
- Una notifica nella campanella.
- Nessuna risposta dall'app nella prima versione: documento corretto o nota di credito restano fuori dall'app, come già deciso.

### Ordine dei lavori
1. **Anteprima con dati finti** (pagina separata, nessun dato reale): schermata cliente con conferma unica, segnalazione per riga e per consegna, nota, «Correggi» in secondo piano; scheda «Cosa vede il fornitore».
2. Tue correzioni sull'anteprima.
3. **Collegamento ai dati reali**, solo dopo il tuo ok, con prove sulla sola 3 EMME ROMA SRL e senza invii reali.
4. Nessuna pubblicazione.

### Scelte che aspetto da te (con la mia proposta)
1. **«Non arrivato» e «Quantità diversa»: cosa entra a magazzino?**
   - A) La riga si conferma comunque alla quantità del DDT e poi si usa «Correggi».
   - B) La riga non viene caricata (non arrivato) o viene caricata alla quantità che scrivi. **Consiglio B**: altrimenti la giacenza mostra merce che non c'è. Non è la segnalazione a toccare la giacenza, è il carico che parte già giusto.
   - Per Reso, Merce rovinata e Prodotto diverso la riga resta caricata alla quantità del DDT; il reso fisico si decide dopo.
2. **Nota sulla consegna: chi la legge?** A) solo la tua azienda; B) anche il fornitore. **Consiglio B**, con la scritta «Visibile al fornitore» sotto il campo, perché una nota sulla consegna serve soprattutto a lui.
3. **«Correggi» sulle righe confermate con il pulsante grande:** oggi vale solo per le righe confermate in automatico. A) estenderlo anche a queste; B) lasciarlo com'è. **Consiglio A**, altrimenti chi conferma a mano non può più correggere.
4. **Fino a quando si può segnalare un problema dopo la conferma?** A) sempre; B) entro un numero di giorni (es. 7). **Consiglio B con 7 giorni**, per non riaprire consegne vecchie.
5. **Il fornitore può segnare «Ho letto»?** A) no, solo lettura; B) sì, un solo pulsante. **Consiglio A** nella prima versione.

### Come sarebbe gestito il reso fisico (non costruito)
Oggi non c'è una strada dedicata. Quando lo deciderai, la via naturale è un movimento «reso a fornitore» che scarica la quantità dal lotto di quel carico, con motivo e autore, partendo dalla segnalazione «Reso»: aggiunge un movimento e non tocca quelli già registrati. Fino ad allora l'unico strumento è «Correggi».
