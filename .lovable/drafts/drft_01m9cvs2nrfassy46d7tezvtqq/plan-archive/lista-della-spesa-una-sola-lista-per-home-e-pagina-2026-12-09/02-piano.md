## Piano

### Passo 0 — Verifica della riga Puntarelle (prima di tutto)
La causa non è confermata: non ho letto i dati di Alder. Dal codice vedo che la quantità decisa arriva alla pagina, e che «In ordine» si ricava confrontando prodotto e fornitore fra lista e ordine, non dalla riga d'ordine vera: è il punto sospetto. Mi serve la tua autorizzazione alla sola lettura della lista di Alder collegata a ORD-2026-00015 per confermarlo. Se la causa risulta diversa, te lo scrivo prima di correggere.

### Passo 1 — Una regola sola per «lista corrente»
Una lettura nuova sul server, usata da Home e pagina, che per l'azienda dell'utente risponde con uno di questi stati:

| Situazione | Card Home | Pagina |
|---|---|---|
| Lista aperta con quantità ancora da ordinare, consegna oggi, futura o non indicata | Numero + «8 da ordinare su 11 prodotti» | Apre quella lista con le quantità salvate |
| Lista aperta ancora vuota | 0 + «Nessuna quantità inserita» | Apre quella lista |
| Tutte le quantità sono in ordini già inviati | «Ordine inviato a <fornitore>» con data | Riparte vuota per il prossimo acquisto |
| Lista aperta, consegna passata, nessun ordine inviato | «Lista di ieri da chiudere» (o «Lista del 5/12 da chiudere») | Apre quella lista, per chiuderla o riprenderla |
| Nessuna lista aperta | «Nessuna lista aperta» | Riparte vuota |

Scelte che propongo, da confermare:
- Più fornitori: «Ordini inviati a <primo> e altri 2».
- Ordine salvato ma non inviato: la lista resta «da ordinare».
- Lista ordinata solo in parte: resta la lista corrente e il numero conta solo le righe non ancora in ordine.
- Liste già scaricate in Danea: restano nascoste dagli acquisti correnti, come oggi.

### Passo 2 — La pagina legge la stessa lista
All'ingresso la pagina apre la lista indicata dal server. «Apri» dallo Storico continua a funzionare. Le bozze non confermate sul dispositivo restano dove sono.

### Passo 3 — Righe sempre leggibili
- Ogni riga con quantità decisa mostra quantità e unità scelte dall'utente, anche quando l'unità non è convertibile: nessuna conversione entra nella visualizzazione.
- «In ordine» si accende quando la riga è davvero in un ordine, letto dal server riga per riga.
- «Compilati» e «Con quantità» usano la stessa regola e lo stesso conteggio della Home.

### Passo 4 — Home
- Descrizione sempre visibile sotto il titolo su tutte le card, come nell'anteprima (le card passano da circa 96 a 128 px).
- La card Lista della Spesa usa gli stati del Passo 1.
- Preparazione e Consegne: per ora solo la descrizione, numeri invariati; gli arretrati restano da decidere.

### Passo 5 — Prove
Prove automatiche per ogni stato della tabella, per la riga con unità non convertibile e per l'uguaglianza dei contatori. Controllo in anteprima con dati di esempio di questa bozza e, se vuoi, tuo collaudo su 3 EMME.
