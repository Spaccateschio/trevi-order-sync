## Proposta

### 1. Conferma automatica alla quantità del DDT

La conferma automatica carica da sola ogni riga d'ordine che ha una riga DDT abbinata per codice, alla quantità del DDT, in più o in meno, qualunque quantità, quando:

- l'unità del DDT è riconducibile alla U.M. di magazzino della riga;
- la riga DDT non è segnata da controllare e ha una quantità valida.

Restano a una persona, come oggi: riga d'ordine senza riga nel DDT, riga DDT senza riga d'ordine, unità non riconducibile, riga da controllare, più documenti sullo stesso ordine. La descrizione diversa non blocca. Il prezzo resta quello del DDT sulla quantità arrivata.

Quando tutte le righe sono caricate e non restano righe in più da decidere, l'ordine passa a «consegnato» anche se una riga è arrivata in meno: vale il DDT, non si aspetta il resto.

### 2. Ripresa degli ordini già confermati in parte

Il lavoro ogni 10 minuti riprende anche gli ordini «parzialmente consegnati» e carica le sole righe ancora senza carico, con le regole del punto 1.

Protezione: riprende solo se tutti i carichi già presenti sull'ordine sono automatici. Se una persona ha già registrato un carico, il sistema non tocca più quell'ordine: non contraddice mai una scelta fatta a mano. Se non c'è nessuna riga da caricare, salta l'ordine in silenzio, senza riaccendere «Ordini da controllare».

### 3. «Conferma carico» a mano

- La quantità in più coperta dal DDT è accettata per ogni unità uguale al magazzino (anche pezzi interi), non solo kg, sempre con il tetto della quantità del DDT.
- La quantità in meno uguale a quella del DDT chiude la riga: l'ordine non resta aperto ad aspettare il resto.
- A schermo la riga si apre già compilata con la quantità del DDT, come oggi per i kg in più; il magazzino cambia solo con «Conferma carico».

### 4. Sulla riga

«Confermata automaticamente» e «Correggi» restano come sono. Si aggiunge la differenza, per esempio «ordinato 1 kg, arrivato 1,4 kg», quando ordinato e arrivato sono nella stessa unità e diversi.

### ORD-2026-00016 si completa da solo?

Sì, con i punti 1 e 2: dopo l'accettazione, alla prima esecuzione utile il sistema carica 1,4 kg di pomodori ciliegino e 2,1 kg di zucchine sul prodotto dell'ordine, segna le due righe «Confermata automaticamente» e chiude l'ordine, senza toccare nulla a mano. Vale se, come descritto, c'è un solo DDT, le due righe non sono segnate da controllare, sono in kg e nessuno ha registrato un carico a mano nel frattempo. Non l'ho potuto controllare sui dati reali.

Da sapere: la ripresa non vale solo per questo ordine. Tutti gli ordini aperti nelle stesse condizioni, dei fornitori con la conferma automatica accesa, si completano allo stesso modo. Da qui non posso contarli.

## Regole rispettate

- Solo aggiunte: nessuna tabella o colonna modificata o tolta.
- Nessuna modifica a ordini, DDT, lotti e movimenti già registrati: le righe già caricate restano identiche, si aggiungono solo carichi nuovi per le righe aperte.
- Accettando la bozza le nuove regole arrivano nell'app senza altri passaggi; i dati di prova della bozza non si spostano.
- Nessuna pubblicazione.

## Prove sulla bozza (dati di esempio)

- Copia del caso reale: tre righe, una identica, pomodori 1 → 1,4 kg, zucchine 2 → 2,1 kg con descrizione «ZUCCHINE MAROCCO». L'ordine viene prima portato allo stato di oggi (confermato in parte), poi la modifica, poi il lavoro periodico: deve chiudersi da solo.
- Kg in meno, pezzi in più, pezzi in meno: caricati alla quantità del DDT.
- Restano aperti: riga mancante, riga in più, unità non riconducibile, riga da controllare, più documenti.
- Ordine con un carico fatto a mano: non ripreso.
- Ordine già chiuso: seconda esecuzione senza effetti, nessun doppio carico.
- «Conferma carico» a mano: pezzi in più entro il DDT accettati, oltre il DDT rifiutati; quantità in meno uguale al DDT chiude l'ordine.
- «Correggi» su una riga con differenza, e testo della differenza su cellulare e computer.
- Le prove già esistenti (abbinamento, carico condiviso, conferma automatica) devono restare verdi.

## Dettagli tecnici

Una sola migrazione, con `CREATE OR REPLACE` di tre funzioni e nient'altro:

- `_auto_close_receive_lines`: prende gli esiti abbinata, differenza, eccedenza; salta le righe con una riga di carico confermata; esito `eccedenza` (con documento e conferma) se la quantità supera il residuo, `parziale` se è inferiore, `ok` se uguale.
- `auto_close_delivered_orders`: il filtro «nessun carico confermato» diventa «nessun carico confermato da una persona»; chiave di conferma distinta per ogni ripresa; il conteggio per chiudere somma righe già caricate e nuove; ordine ripreso senza righe caricabili = `CONTINUE` prima di ogni scrittura.
- `receive_purchase_order`: eccedenza ammessa quando unità d'acquisto, di magazzino e del DDT coincidono (pezzi solo interi), stesso tetto del DDT; stato finale «consegnato» quando ogni riga è ricevuta per intero oppure alla quantità della sua riga DDT e non restano righe in più caricabili.
- `ddt_order_line_matches`: invariata, così le prove di confronto con il comportamento precedente restano identiche.

Codice: `receive-outcomes.ts` (proposta dell'eccedenza non solo kg), `auto-confirm-presentation.ts` e `auto-confirmed-lines.tsx` (testo della differenza, lettura dell'ordinato), prove in `tests/receive-auto-confirm.py` e nei test di `receive-outcomes`, note in `src/lib/AGENTS.md`, `src/components/purchase/AGENTS.md` e `roadmap.md`.
