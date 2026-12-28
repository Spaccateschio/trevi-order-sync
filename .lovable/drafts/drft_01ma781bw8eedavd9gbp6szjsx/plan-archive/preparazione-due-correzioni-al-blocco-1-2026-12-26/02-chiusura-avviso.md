## 1. «Cosa dico al cliente?»

Dopo «Chiudi comunque l'ordine» l'ordine non si chiude ancora: si apre il secondo popup.

```text
Cosa dico al cliente?            PREP-CARD-11 · Bar Aurora
--------------------------------------------------------
Pomodori   mancano 2 kg          [x] Avvisa il cliente
 (Finito oggi)(Non disponibile)(Arriva domani)(Sostituito)(Altro)
--------------------------------------------------------
Carote     Da sostituire         [x] Avvisa il cliente
 ...
--------------------------------------------------------
Mele       Non ne ho altro       Cliente già avvisato
--------------------------------------------------------
Messaggio per il cliente (facoltativo)  [______________]

[Chiudi senza avvisare]            [Chiudi e avvisa]
```

- Righe elencate: da completare, parziali, da riprendere, da sostituire, e anche «Non disponibile» / «Non ne ho altro». Comprese le righe «Aggiunto» non completate.
- Ogni riga: «Avvisa il cliente» già attivo e un motivo a tasti. Motivo proposto in partenza solo quando è già noto: «Non ne ho altro» → «Finito oggi», «Non disponibile» → «Non disponibile», «Da sostituire» → «Sostituito». Negli altri casi nessun tasto premuto: l'avviso riporta solo la quantità preparata.
- «Altro» apre una riga di testo breve.
- Riga già avvisata con «È finito»: scritta «Cliente già avvisato», senza interruttore; non entra nel nuovo avviso.
- «Chiudi e avvisa»: chiude l'ordine e manda un solo avviso riepilogativo nella campanella del cliente, con una riga per prodotto (nome, quantità preparata, motivo) e il messaggio facoltativo in fondo. Se tutte le righe sono spente o già avvisate e non c'è messaggio, chiude senza avviso.
- «Chiudi senza avvisare»: chiude come oggi, sempre disponibile.
- Riaprendo e richiudendo l'ordine, le righe già comunicate non vengono ripetute.
- Motivi, messaggio e chi ha chiuso restano nello storico della preparazione.
- Stile dei popup della Preparazione: contorno blu notte, testo scuro, righe separate, a 375 px tasti su due righe senza scorrimento laterale.
