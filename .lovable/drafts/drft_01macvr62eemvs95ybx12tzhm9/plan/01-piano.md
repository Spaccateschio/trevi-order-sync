# Acquisti › Ordini: «Le mie richieste» (sola lettura)

## Cosa vedrà il cliente

- Titolo **«Le mie richieste»** su una riga, senza sottotitolo. Sulla stessa riga: giorno scelto e ricerca.
- Sotto, una sola riga di pillole alte circa 28 px con il numero dentro: **Oggi · In arrivo · Attenzione · Consegnati · Prossimi**. Sul telefono scorrono di lato, senza andare a capo.
- Titolo + pillole + data restano entro il 10% dell'altezza dello schermo, a 1280 px e a 390 px.
- Una card per ordine: nome del fornitore (13 px), stato semplice, eventuale etichetta gialla «Attenzione». Tutto il resto a 12 px, nessun importo in euro.
- Un tocco apre le righe dentro la card stessa.
- Su schermo largo le card sono in griglia a più colonne; sul telefono una colonna.

## Regole

Stato della card (tre valori):

| Stato | Quando | Aspetto |
|---|---|---|
| Consegnato | consegna segnata «consegnato» oppure ordine già consegnato/chiuso | furgone con spunta, verde, con l'ora |
| In arrivo | preparazione finita, oppure merce pronta, oppure presa in carico | furgone, giallo; «In consegna dalle HH:MM» se è stata presa in carico |
| In preparazione | tutti gli altri casi | cesto, blu |

Etichetta «Attenzione» se vale almeno uno:
- una riga segnata mancante → mostrata «Non disponibile», barrata;
- una riga confermata con quantità preparata diversa da quella richiesta → «Quantità: 5 kg» accanto alla richiesta (una riga non ancora lavorata non è una variazione);
- consegna segnata «non consegnato».

Righe aperte nella card:
- prima della consegna: prodotto, quantità richiesta, variazione;
- dopo la consegna: «Ordinato X · consegnato Y», dal confronto tra documento di consegna e ordine.

Ordine di lettura: prima gli ordini di oggi, poi gli altri per data. Ordini annullati mai mostrati.

Pillole (mia lettura, da confermare):
- **Oggi**: ordini con consegna nel giorno scelto, più quelli in ritardo non ancora consegnati;
- **In arrivo**, **Attenzione**, **Consegnati**: stessi ordini del giorno, per stato;
- **Prossimi**: ordini con consegna nei giorni successivi;
- i numeri contano tutti gli ordini del giorno e non cambiano mentre si scrive nella ricerca.

Le bozze non ancora inviate non compaiono qui: restano dove sono oggi.

## Cosa resta com'è

Verificato leggendo la pagina: oggi si chiama «Ordini fornitore» e contiene l'elenco operativo (Da inviare, In arrivo, Ricevuti, Tutti, Acquisti diretti, invio, registrazione arrivo merce, creazione ordini dalla lista). Tutto questo **non viene toccato né riscritto**.

## Tre punti da confermare

1. **Dove sta la nuova vista.** Propongo: la pagina si apre su «Le mie richieste»; l'elenco operativo attuale resta identico, raggiungibile con un comando «Gestione ordini» sulla riga del titolo. I collegamenti che oggi aprono un ordine preciso continuano ad aprire la gestione. Alternativa: la pagina resta com'è e «Le mie richieste» si apre da un comando.
2. **Confronto DDT/ordine.** `matchIncassiLines` esiste in `src/lib/incassi/incassi-receive.ts` (non in `src/lib/`). Dal commento nel codice è la regola precedente: «Registra arrivo merce» oggi usa la regola condivisa nel database. Uso `matchIncassiLines` come hai chiesto; in casi particolari (codice ripetuto, più documenti) la card potrà dire «da verificare» dove la ricezione mostra un abbinamento. Se preferisci, uso la stessa regola della ricezione.
3. **Quantità consegnate.** Per scrivere «consegnato Y» servono le quantità delle righe del documento. Propongo che la lettura restituisca, solo per gli ordini consegnati, per riga del documento **solo codice articolo, quantità e unità**: mai numero DDT, prezzi, descrizioni o note. Senza questo la parte «dopo la consegna» non si può mostrare.

## Vincoli rispettati

- Nessuna scrittura, nessuna notifica, nessun invio. Ponte con Incassi non toccato.
- Nessun dato reale: questa bozza ha dati propri e separati. Aggiungo solo dati d'esempio inventati («Frutta Esempio S.r.l.», «Verdure Demo S.n.c.»).
- Nessuna pubblicazione. La nuova lettura arriva nell'app solo se accetti la bozza; i dati d'esempio non ci arrivano mai.
- Colori solo dai token del tema.
