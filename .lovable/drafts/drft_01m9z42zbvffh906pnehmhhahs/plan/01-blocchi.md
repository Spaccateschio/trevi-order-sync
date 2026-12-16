# Area amministratore a blocchi

Nessuna migrazione, pubblicazione, invio o credenziale reale. Tutto additivo: il Pannello vero resta com'è. Ogni blocco nasce come anteprima con dati finti; il collegamento reale solo dopo il tuo «collega». Dopo l'approvazione costruisco solo il Blocco 1.

## Stato di oggi (verificato)

Già pronto in /piattaforma-anteprima, con dati finti: Home a tre domande, menu ridotto con «Tutto», pagine di dettaglio con grafici (7, 30, 90 giorni, 12 mesi e confronto), soglia di 5 aziende con «dati insufficienti», bozza di consenso e Informativa privacy.

Animazioni: l'Hub ha già movimenti leggeri fatti solo con CSS (icone della Home, entrata dei riquadri dei grafici, campanella e carrello che oscillano solo se contengono qualcosa), tutti fermi con «riduci movimento». Nell'anteprima amministratore oggi c'è solo l'entrata morbida delle sezioni, e i grafici si disegnano con l'animazione interna della libreria grafica, che non è solo CSS: va sostituita.

Mancano nel Blocco 1: post-it, calendario, animazioni nello stile dell'Hub.

## Blocco 1 — Base (da costruire ora)

```text
Home a tre domande      fatto
Grafici e dettagli      fatto, da animare con sole regole CSS
Consenso e informativa  fatto in bozza
Post-it                 da fare
Calendario              da fare
Animazioni              da fare
```

Post-it
- Su Home e su ogni pagina dell'anteprima amministratore.
- Colorati, leggermente storti e sovrapposti, trascinabili con dito e mouse.
- Titolo, testo, colore e data facoltativa; «Fatto» li chiude e li sposta nell'archivio dei fatti, da cui si possono riaprire.
- Privati di chi li scrive: nemmeno il team li vede. Non toccano nessun dato dell'app.
- Scelte mie: ogni post-it ricorda la pagina dove è nato e si può appuntare su tutte; un pulsante li raccoglie in un angolo per non coprire i numeri, soprattutto su cellulare; in anteprima vivono solo finché la pagina resta aperta.

Calendario
- Viste mese, settimana ed elenco.
- Scadenze, cose da fare e promemoria, con data, ora facoltativa e stato fatto.
- I post-it con data compaiono nel calendario; toccandoli si apre il post-it.
- Privato come i post-it. Nella Home una riga «Prossime scadenze» porta al calendario.

Animazioni, stesso stile dell'Hub
- Solo regole CSS su spostamento, rotazione e scala; nessun timer.
- Riquadri «Da fare adesso»: icona con movimento leggero solo se il numero è maggiore di zero; a zero resta ferma.
- Grafici: entrata morbida del riquadro (la stessa regola già usata nella Home dell'Hub); l'animazione interna della libreria viene spenta.
- Post-it: cadono dall'alto e si assestano con un piccolo rimbalzo, restando leggermente storti; al «Fatto» si staccano.
- Calendario: cambio mese con scorrimento breve; il giorno di oggi e i giorni con scadenze hanno un segno che pulsa piano.
- Con «riduci movimento» tutto resta fermo e i post-it compaiono già al loro posto.

Verifica del Blocco 1: prove automatiche delle regole (post-it fatti, post-it con data nel calendario, numero a zero senza movimento) e controllo a schermo su computer e cellulare, anche con «riduci movimento».
