# Conferma automatica flessibile: vale la quantità del DDT

## Cosa ho verificato (sola lettura)

Limite della verifica: da questa bozza non posso leggere i dati reali, quindi ORD-2026-00016 e il DDT 17275 non li ho visti. Le risposte qui sotto vengono dalle regole scritte nel programma, non dalle righe dell'ordine.

### a) Dove vengono escluse «differenza» ed «eccedenza»

- L'abbinamento (`ddt_order_line_matches`) non esclude nulla: classifica soltanto. Con la stessa unità dell'ordine e del magazzino dà «abbinata» solo se la quantità è identica; più kg = «eccedenza»; più pezzi o meno di qualunque unità = «differenza».
- L'esclusione è in un punto solo: `_auto_close_receive_lines` prende esclusivamente le righe con esito «abbinata». Tutte le altre non entrano nel carico.
- `auto_close_delivered_orders` poi vede che le righe caricate sono meno di quelle dell'ordine e lascia l'ordine «parzialmente consegnato».

### b) Quali altre righe restano aperte oggi

- Riga d'ordine senza riga nel DDT, oppure senza codice articolo del fornitore («mancante»).
- Riga DDT segnata da controllare da Incassi, senza quantità, con quantità zero o senza unità.
- Pezzi con decimali.
- Unità del DDT diversa dalla U.M. di magazzino della riga, o riga d'ordine senza U.M. di magazzino.
- Righe del DDT senza riga d'ordine: se sono caricabili a parte tengono l'ordine aperto.
- Ordine intero fermo: nessun documento, più documenti, documento non valido o senza righe.

### c) Descrizione diversa con lo stesso codice

L'abbinamento guarda solo il codice: la descrizione del DDT non entra mai nel confronto, quindi «ZUCCHINE MAROCCO» con il codice 0152 si abbina già alla riga «ZUCCHINE IT». Il lotto nasce sempre sul prodotto della riga d'ordine; la descrizione del DDT non viene scritta né sul lotto né sul prodotto, resta solo nel documento. Oggi quella riga è ferma per la quantità (2,1 invece di 2), non per la descrizione.

### Due ostacoli in più, scoperti leggendo

1. Il lavoro ogni 10 minuti scarta gli ordini che hanno già un carico confermato, e usa una chiave di conferma unica per ordine. Un ordine già confermato in parte non viene più ripreso: **senza un'aggiunta apposita ORD-2026-00016 non si completerebbe da solo**.
2. «Conferma carico» accetta la quantità in più solo in kg. Pezzi in più oggi vengono rifiutati, sia a mano sia dal sistema. La quantità in meno è accettata, ma l'ordine resta in attesa del resto.
