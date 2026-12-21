# Consegne: elenco delle consegne ricevute da Incassi (sola lettura)

## Cosa vedrai

Nella pagina Consegne, al posto di «In arrivo nelle prossime fasi», compare l'elenco dei documenti del giorno. Tutto il resto della pagina resta com'è (titolo, accesso riservato a trasportatore e amministratore, messaggio per gli altri ruoli).

```text
[ <  lun 21 dic 2026  > ]  [ scegli data ]

[ Totale 12 ]        [ Consegnati 8 ]
[ Non consegnati 1 ] [ Da controllare 3 ]

[ Cerca cliente o numero...            ]
( Tutti ) ( Consegnati ) ( Non consegnati ) ( In carico )

+-----------------------------+  +-----------------------------+
| Albergo Esempio S.r.l.      |  | C0412                       |
| DDT 1520          ore 10:42 |  | DDT 1521                    |
| [Consegnato]         Ordine |  | [In carico] [Da controllare]|
+-----------------------------+  +-----------------------------+
```

- Giorno: all'apertura è oggi (ora italiana); frecce avanti/indietro e selettore di data.
- Card: cliente (nome dell'azienda collegata, altrimenti il codice cliente), tipo e numero documento, orario di consegna quando c'è, stato a colori: Preparato (blu), In carico (giallo), Consegnato (verde), Non consegnato (rosso).
- Stato: «consegnato» / «non consegnato» hanno la precedenza, poi «in carico», poi «preparato».
- «Da controllare»: etichetta grigia accanto allo stato, senza tono di errore.
- «Ordine»: presente solo se il documento è collegato a un ordine; apre quell'ordine in «Ordini clienti».
- Contatori in griglia a 2 colonne, ricerca per cliente o numero, filtri a pillola.
- Card su più colonne su schermo largo (1 / 2 / 3 / 4, come la Preparazione), una sola su telefono.
- Nessun importo in euro, nessun comando che scrive: la pagina legge soltanto.
- Testi in italiano. Messaggio «Nessuna consegna in questo giorno» quando l'elenco è vuoto.

## Tre scelte mie, da confermare

1. Il giorno è quello della **data del documento**, non quello dell'orario di consegna: così un documento preparato e non ancora consegnato compare già nel suo giorno.
2. Un documento senza nessuna delle tre informazioni (né preparato, né in carico, né esito) mostra un'etichetta neutra grigia **«Ricevuto»**. Nella bozza ce ne sono 2 di questo tipo.
3. Contatori calcolati su tutto il giorno, senza risentire di ricerca e filtri.

## Cosa ho verificato

- La pagina oggi mostra solo il segnaposto.
- I documenti sono già leggibili solo dai membri dell'azienda fornitrice: la regola di sicurezza esistente basta, non serve nessuna aggiunta al database.
- Il nome del cliente è leggibile solo per le aziende con cui esiste un rapporto; negli altri casi resta il codice cliente, come richiesto.
- La pagina «Ordini clienti» apre già un ordine specifico tramite collegamento.
- Nella bozza ci sono 239 documenti di esempio, tutti consegnati o in carico: mancano esempi di «preparato» e «non consegnato».

Da verificare durante il lavoro: se il trasportatore può aprire «Ordini clienti». Se non può, a lui il collegamento «Ordine» non verrà mostrato.

## Dati d'esempio

Aggiungo a questa bozza poche righe inventate per il giorno corrente (es. «Albergo Esempio S.r.l.», «Bar Esempio S.n.c.»): un preparato, un non consegnato, uno senza azienda collegata con solo codice cliente, uno da controllare. Gli esempi già presenti non vengono toccati. I dati della bozza non arrivano mai nell'app.

## Cosa non viene toccato

- Tabella dei documenti, ponte con Trevi Incassi, nessuna nuova chiamata verso Incassi.
- Nessuna modifica alla struttura dei dati, nessun invio reale, nessuna pubblicazione: resta in bozza.
- Ruoli, menu, altre pagine.

## Dettagli tecnici

File nuovi:
- `src/lib/deliveries-list.ts`: funzioni pure (stato dalla precedenza richiesta, contatori, ricerca, filtri, giorno di oggi in Europe/Rome, giorno precedente/successivo).
- `src/lib/deliveries-list.test.ts`: test su precedenza degli stati, contatori, filtri e cambio giorno.
- `src/lib/deliveries-list.functions.ts`: lettura con `requireSupabaseAuth` e `context.supabase` (mai client privilegiato): documenti con `seller_company_id` = azienda attiva e `doc_date` = giorno, solo le colonne indicate (senza `lines`), più i nomi delle aziende acquirenti; l'RLS `sdd_read_seller` e quella di `companies` decidono cosa è visibile.
- `src/components/deliveries/deliveries-list-panel.tsx`: intestazione giorno, contatori, ricerca, pillole, griglia `grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`, componenti shadcn (Card, Badge, Button, Input, Calendar/Popover), colori solo da token (primary, warning, success, destructive, muted).

File modificati:
- `src/routes/_authenticated/consegne.tsx`: `PlaceholderCard` sostituita dal pannello; controllo dei ruoli invariato.
- `db/seed.sql`: solo INSERT aggiunti in coda, con date relative a oggi.

Nessuna migrazione.

Verifica: test delle funzioni pure; prova nel browser della bozza a 1280 px e a 390 px (giorno, frecce, ricerca, filtri, etichetta «Da controllare», collegamento «Ordine»); controllo che un utente di un'altra azienda non legga nulla.
