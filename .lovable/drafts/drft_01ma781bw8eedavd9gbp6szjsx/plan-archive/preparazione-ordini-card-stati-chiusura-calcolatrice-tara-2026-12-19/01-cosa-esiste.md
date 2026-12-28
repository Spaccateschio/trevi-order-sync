# Preparazione ordini: card, stati, chiusura, calcolatrice, tara

## Cosa c'è già (letto adesso, da riusare)

- I tre passaggi «Da preparare», «In lavorazione», «Pronti» esistono già, con contatori e filtri, e sono decisi da un'unica regola nel database. Aprendo un ordine da preparare, chi lo apre lo prende e passa a «In lavorazione». Qui non serve nessuno stato nuovo.
- L'ordine aperto mostra già una scheda per prodotto con immagine, nome, quantità richiesta e nota del prodotto, la lampadina della tramoggia e la stampa dell'ordine.
- Ogni riga ha già «in attesa», «confermata» e «mancante», con registro di chi ha fatto cosa (dato di prima e dato di dopo).
- Oggi una riga confermata si corregge solo «sbloccandola» e riscrivendola; «Ordine pronto» è possibile solo se tutte le righe sono confermate o mancanti.
- Oggi Danea scarica le quantità ordinate dal cliente: non legge nulla della Preparazione e non controlla se l'ordine è in lavorazione. Un ordine già scaricato non è più modificabile in Preparazione.
- Il cliente può ancora modificare un ordine dopo lo scarico: è questo il caso reale di «Da riscaricare».
- Le confezioni dei prodotti esistono come struttura, ma in questa bozza non ce n'è nessuna compilata.
- Non esiste oggi nessun collegamento a una bilancia, né un comando «Modifica ordine» per il fornitore in Preparazione.
