# Dashboard amministratore con più aziende — modello A

## Obiettivo
Un solo selettore di ambito in alto: «Tutte le aziende» oppure una singola azienda. Con una singola azienda l'app resta identica a oggi. Con «Tutte» compare il menu dell'amministratore del modello A (barra blu scuro, accento oro, fondo crema: sono già i colori dell'app, non servono colori nuovi) e la Panoramica «Dashboard amministratore», in sola lettura.

Chi ha una sola azienda, o non è amministratore di almeno due, non vede nulla di diverso.

Nota: il mockup al link non si apre da qui (la pagina carica il contenuto solo nel browser). Seguo la tua descrizione del modello A; se un dettaglio di layout non corrisponde, mandami un'immagine della schermata A.

## Com'è fatto oggi (confermato leggendo il codice)
- Menu laterale, barra in basso e intestazione sono un unico componente (`AppShell`), che prende l'azienda da `activeCompany(identity)`: la prima appartenenza attiva (`company_members`), ricordata sul dispositivo per utente; il cambio passa solo da `handleCompanyChange` → `selectActiveCompany`.
- «Tutte le aziende» oggi è un semplice collegamento a `/riepilogo-aziende`: non è un ambito, quindi il menu sotto continua a lavorare sull'azienda attiva. Su telefono la voce non esiste nel selettore.
- Il pulsante «Dashboard amministratore» della Home apre ancora la bozza con numeri inventati.

## Menu dell'ambito «Tutte le aziende»
| Voce | Passo 1 |
| --- | --- |
| Panoramica | pronta |
| Persone e ruoli | pronta, riusando i collaboratori già multi-azienda (vedi sotto) |
| Spese e acquisti | In arrivo |
| Liste e inventari | In arrivo |
| Chi ha fatto cosa | In arrivo |
| Movimenti | In arrivo |
| Vendite | non mostrata in questo passo |

Le voci «In arrivo» sono visibili ma spente e non cliccabili: nessuna porta a una sola azienda per errore. Il carrello è nascosto nell'ambito «Tutte»; la campanella resta com'è.

## Passo 1 (il più piccolo e sicuro)
1. Selettore di ambito unico, sempre visibile in alto su computer e telefono: «Tutte le aziende» come prima voce, poi le aziende. Sostituisce «Azienda attiva» e si allinea con l'elenco sotto Panoramica. L'ambito sta nell'indirizzo ed è ricordato per utente sul dispositivo.
2. Menu A in ambito «Tutte», su barra laterale e barra in basso.
3. Panoramica = la pagina «Riepilogo aziende» di oggi, riorganizzata (stesso indirizzo, stessi dati):
   - titolo «Dashboard amministratore» e riga di avviso: «Stai guardando tutte le tue aziende insieme, in sola lettura. Per modificare apri un'azienda.»
   - filtri azienda/periodo e «Aggiornato alle HH:MM» con rotella: invariati
   - riquadri: Spese (DDT ricevuti), Fatture e documenti, Da pagare; Liste realizzate e Inventari fatti con il numero vero (il dato esiste, vedi sotto)
   - grafico spese mese per mese diviso per azienda, un colore per azienda con legenda
   - colonna «Per azienda»: schede cliccabili con «Apri azienda →»
   - prodotti più acquistati con prezzi: invariato
   - movimenti recenti: DDT ricevuti e fatture con importo, ordini inviati solo come numero
4. Clic su un'azienda (menu o scheda): apre l'app vera di quell'azienda con il comando di cambio esistente; in alto compare «← Torna a Tutte le aziende», visibile solo a chi arriva dall'ambito «Tutte». Dentro l'azienda niente cambia.
5. Persone e ruoli: riuso il componente vero `AllCollaborators` (filtro Tutte/azienda, un riquadro `CollaboratorsPanel` per azienda), già presente in Azienda → Collaboratori. Nessuna regola nuova: inviti solo dal titolare, salvataggi con le funzioni esistenti per singola azienda. Se preferisci lasciarla «In arrivo» in questo passo, dimmelo.
6. Il pulsante «Dashboard amministratore» della Home apre la Panoramica vera, non più la bozza inventata.

Regola mantenuta: totali in euro solo da DDT e fatture ricevuti, mai da ordini; dove il dato manca «—» o «In arrivo», mai stime.
