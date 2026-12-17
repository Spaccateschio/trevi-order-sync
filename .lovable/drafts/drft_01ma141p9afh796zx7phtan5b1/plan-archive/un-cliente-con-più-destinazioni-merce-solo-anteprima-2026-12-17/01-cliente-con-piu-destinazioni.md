# Un cliente con più destinazioni merce — solo anteprima

Dati finti, nessuna migrazione, nessuna scrittura dell'app, solo aggiunte. La build precedente (conferma lato cliente) è conclusa e salvata.

## Prima cosa: altri dati reali da togliere
Verificato ora: nell'anteprima «Locali e Danea» e nel suo test restano tre indirizzi veri (Via del Babuccio 21, Via Dei Giardini 35/B, Via dei Lucchesi 29) e il codice cliente `1372`. Li sostituisco con indirizzi inventati e con `EX004`. Il codice `1372` compare anche in una riga di `roadmap.md` («export Danea del 1372»): la riscrivo come «export Danea del cliente con più destinazioni».

## 1. Cliente d'esempio
Ai dati d'esempio di questa bozza aggiungo **ALBERGO TREVI S.R.L.**: P.IVA `00000000004`, codice Danea `EX004`, sede «Via dell'Esempio 10, 00100 Roma (RM)». Resta nella bozza e non arriva mai alla tua app.

Le sue quattro destinazioni, tutte inventate:

| Soprannome | Nome in Danea | Indirizzo | In Danea |
|---|---|---|---|
| Sede operativa | (Sede operativa) | Via dell'Esempio 10, 00100 Roma RM | nessun campo di consegna |
| Albergo Trevi (principale) | Albergo Trevi | Via dell'Esempio 12, 00100 Roma RM | abbinata |
| Al Manthia | AL MANTHIA | Via dei Campioni 35/B, 00100 Roma RM | abbinata |
| Sala nuova | Sala nuova | Vicolo di Prova 3, 00100 Roma RM | abbinata |

## 2. Pagina Clienti
- Sulla riga di ALBERGO TREVI, accanto al nome, l'indicatore **«4 destinazioni»**, anche nella lista su telefono.
- Aprendo la scheda del cliente, una sezione **«Destinazioni merce»** con, per ognuna: soprannome modificabile, nome e indirizzo come sono in Danea, «Abbinata a Danea» sì/no. Nessun pulsante di salvataggio: il soprannome cambia solo sullo schermo, con l'etichetta «Anteprima».
- In testa alla sezione la riga: «Destinazioni = luoghi di consegna della stessa azienda; Associa aziende = più aziende sotto un solo accesso».
- ALBERGO TREVI resta un cliente a sé: le destinazioni non entrano in gruppi, colori o richieste di associazione.

Da sapere: nella scheda cliente esiste già una sezione vera «Destinazioni», che salva davvero. **Non la tocco.** La nuova sezione compare solo sul cliente d'esempio ed è separata, così non si confonde con quella reale.

## 3. Anteprima «Locali e Danea»
ALBERGO TREVI diventa l'esempio principale della parte «Locali e Danea»:
- **Ordine del cliente**: una lista della spesa con sei righe assegnate alle tre destinazioni (es. zucchine e limoni ad Albergo Trevi, insalata e pomodori ad Al Manthia, arance e patate a Sala nuova).
- **«Come lo vede Danea»**: un documento per destinazione, tre in tutto, ciascuno con `DeliveryName`, `DeliveryAddress`, `DeliveryPostcode`, `DeliveryCity`, `DeliveryProvince`, `DeliveryCountry` copiati lettera per lettera dalla destinazione d'esempio, e sotto le sue righe.
- Un interruttore «Aggiungi una riga per la Sede operativa» mostra il quarto documento, senza nessun campo di consegna.
- Un interruttore «Aggiungi la destinazione nuova "Terrazza"» mostra il caso **«Locale da abbinare»**: quella destinazione non è abbinata, l'ordine risulta fermo ed escluso dallo scarico con l'avviso; abbinandola (simulato) il documento compare.
- Le altre tre parti dell'anteprima (lavoro per locale, collaboratori, collega azienda) restano come sono.

## 4. Regole e test
In `src/lib/sites-preview.ts`:
- `destinationCount`: sede più destinazioni.
- `daneaDocuments`: raggruppa le righe dell'ordine, un documento per destinazione; la sede senza campi di consegna; se una riga va a una destinazione non abbinata l'ordine è bloccato e nessun documento è scaricabile.
- `DeliveryCountry` aggiunto ai campi copiati.

Test: 4 destinazioni contate; tre destinazioni → tre documenti con le righe giuste; campi uguali carattere per carattere; sede → documento senza campi di consegna; destinazione non abbinata → ordine bloccato con il nome del locale; dopo l'abbinamento → sbloccato.

## Scelte mie
- Le destinazioni d'esempio stanno nel codice dell'anteprima, legate al solo cliente d'esempio: così su qualsiasi altro cliente non compare nulla.
- Paese scritto «Italia» in `DeliveryCountry`.
- Una riga d'ordine va a una sola destinazione; nessuna divisione della stessa riga fra più luoghi.
- Soprannomi e interruttori si azzerano ricaricando la pagina.

## Dettagli tecnici
File toccati:
- `db/seed.sql` — una riga cliente; la applico anche ai dati della bozza.
- `src/lib/sites-preview.ts` e `src/lib/sites-preview.test.ts` — regole e test sopra, indirizzi inventati nel test.
- `src/components/locations/sites-preview.tsx` — esempio ALBERGO TREVI, ordine per destinazione, «Come lo vede Danea», indirizzi inventati.
- `src/components/companies/customer-destinations-preview.tsx` (nuovo) — sezione «Destinazioni merce» e indicatore.
- `src/components/companies/customer-records-panel.tsx` — indicatore sulla riga e sezione nella scheda, solo aggiunte.
- `roadmap.md`.

Non toccati: tabelle, funzioni del database, la sezione vera «Destinazioni», lo scarico ordini Danea reale, il lato cliente.

## Verifica
- Test delle regole; ricerca nel progetto che non restino i tre indirizzi veri e il codice `1372` fuori dai piani archiviati.
- Prova nella bozza a 1280×1800 e 390×844: indicatore «4 destinazioni», sezione nella scheda con soprannome modificato, nessuna richiesta di scrittura; anteprima Danea con tre documenti, quarto documento della sede senza campi di consegna, «Locale da abbinare» che blocca e si sblocca.
- Alla fine: file e righe modificati.
