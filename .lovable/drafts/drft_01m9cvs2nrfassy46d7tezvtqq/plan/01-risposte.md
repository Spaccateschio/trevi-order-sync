# Lista della Spesa: una sola lista per Home e pagina

Nessuna costruzione finché non dai l'ok. Solo aggiunte, nessuna modifica a ordini e dati, nessuna pubblicazione.

## Dove vive oggi il «prossimo acquisto»

Verificato nel codice della pagina:

| Cosa | Dove sta oggi |
|---|---|
| Quantità confermate con «Conferma» | Sul server, nella lista. Sono già al sicuro. |
| Quale lista sto guardando (lista aperta oppure «prossimo acquisto» vuoto) | Solo sul dispositivo, per persona e azienda. Su un dispositivo nuovo parte sempre dal «prossimo acquisto» vuoto. |
| Quantità scritte ma non ancora confermate | Solo sul dispositivo, legate a persona, azienda e lista. |
| Il «prossimo acquisto» stesso | Non esiste sul server finché non premi il primo «Conferma»: è una schermata vuota, non una lista salvata. |

Per questo la Home (che legge il server) diceva 8 e la pagina (che seguiva la scelta del dispositivo) diceva 0 / 11.

## Cosa serve per portarlo sul server senza perdere dati

- Non c'è nulla da spostare: le quantità confermate sono già sul server.
- Serve una sola regola, sul server, che dica qual è la lista corrente dell'azienda. Home e pagina la leggono entrambe, così non possono più divergere.
- La scelta ricordata sul dispositivo smette di decidere quale lista si apre. Non viene cancellato nulla.
- Le quantità scritte e non confermate restano sul dispositivo fino al «Conferma», come oggi: nessuna va persa, ma non si vedono da un altro dispositivo finché non le confermi.
