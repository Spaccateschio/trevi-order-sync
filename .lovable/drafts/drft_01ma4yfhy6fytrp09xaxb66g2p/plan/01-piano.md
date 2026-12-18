# Carica più immagini: da anteprima a funzione reale

## Serve una migrazione?

No. La galleria (immagini, categorie, comando di salvataggio con controllo del super amministratore e registro attività) esiste già e basta così com'è. Si aggiungono solo una lettura e la schermata.

## Cosa cambia per te

1. Nuova pagina reale «Carica più immagini» in /piattaforma, visibile solo al super amministratore. Il pulsante della Galleria porta qui; l'anteprima attuale resta raggiungibile e invariata.
2. Scegli più foto insieme, massimo 20 per volta. Se ne scegli di più, entrano le prime 20 e un avviso dice quante sono rimaste fuori.
3. Ogni foto entra in «Da sistemare» con nome, settore, categoria, sottocategoria e tag proposti dal nome del file, come nell'anteprima. Le categorie sono quelle vere della galleria, non più quelle di esempio.
4. Gli avvisi sono quelli dell'anteprima, ma confrontati con la galleria vera:
   - «Forse già in galleria»: nome uguale o simile. Solo avviso, puoi confermare lo stesso.
   - «Stessa foto»: contenuto identico a un'altra foto del gruppo o a una già in galleria. La foto non viene rifiutata: resta in «Da sistemare» con il nome di quella uguale.
5. «Conferma» sposta la foto tra le confermate, come oggi. Il nuovo pulsante «Salva» scrive in galleria solo le confermate, una alla volta.
6. Se una foto non si salva, torna in «Da sistemare» con il motivo; le altre vengono salvate comunque. Alla fine vedi quante sono state salvate e quante no.
7. Solo aggiunte: nessun comando per cancellare o modificare le immagini già presenti.

## Un punto da decidere

Oggi la galleria non accetta due immagini con lo stesso identico contenuto: è una protezione già presente. Nel piano la mantengo: la foto identica resta in «Da sistemare» con l'avviso e tu decidi se scartarla o sostituire il file. Se invece vuoi poter salvare apposta una copia identica, serve una migrazione che toglie quella protezione: dimmelo e la aggiungo al piano.

## Galleria reale intatta

- Tutto il lavoro e le prove avvengono in questa bozza, che ha dati propri separati dall'app: nessuna immagine arriva nella galleria reale.
- Aggiungo a questa bozza dati di esempio (settori, categorie, sottocategorie) e provo con immagini inventate create al momento.
- I salvataggi reali partono solo quando accetti la bozza e pubblichi: non accetto nulla senza il tuo ok esplicito.

## Prove nella bozza

- 3 foto inventate valide: proposta, correzione, conferma, «Salva», presenza in galleria e riga nel registro attività.
- Più di 20 file: ne entrano 20.
- Nome simile a uno già salvato: avviso, salvataggio consentito.
- Foto identica a una già salvata: resta in «Da sistemare».
- Una foto che fallisce in mezzo ad altre: le altre vengono salvate.
- Accesso senza super amministratore: pagina e salvataggio rifiutati.
- Cellulare e computer.

## Dettagli tecnici

- `src/components/platform/bulk-image-review.ts`: stesse regole pure; si aggiungono il limite di 20, la costruzione dell'elenco categorie dalle righe di `shared_image_categories`, lo stato «doppione» anche per impronta già in galleria e la suddivisione degli esiti del salvataggio. Le costanti di esempio restano per l'anteprima.
- `src/components/platform/bulk-image-upload-preview.tsx`: la stessa schermata riceve come parametri facoltativi categorie, confronti con la galleria e comando di salvataggio; senza parametri si comporta come oggi (rotta `/caricamento-immagini-anteprima` invariata).
- `src/lib/shared-images.functions.ts`: nuova lettura `findSharedImageMatches` (fino a 20 voci con impronta e nome; lettura con `context.supabase` in RLS; applica `similarGalleryName` sul server; ripetuta quando si corregge il nome). Il salvataggio riusa `saveSharedImage` → `manage_shared_product_image` senza modifiche, una chiamata per file, con `id` sempre nullo (mai aggiornamenti); il registro `galleria_immagini_salvata` resta quello attuale.
- Nuova rotta `/piattaforma/caricamento-immagini` (noindex, controllo `getPlatformAccess().isSuper`; il server ricontrolla comunque) e collegamento aggiornato in `platform-image-library.tsx`.
- `db/seed.sql`: categorie di esempio per la bozza.
- Test: `bulk-image-review.test.ts` e `shared-images.functions.test.ts` estesi; verifica Playwright a 392 e 1280 px.
- `src/components/platform/AGENTS.md`: una riga sulla funzione reale.

## Idee facoltative

- Riconoscimento automatico della foto (come in «Aggiungi immagine») per le foto con nome del file non leggibile.
