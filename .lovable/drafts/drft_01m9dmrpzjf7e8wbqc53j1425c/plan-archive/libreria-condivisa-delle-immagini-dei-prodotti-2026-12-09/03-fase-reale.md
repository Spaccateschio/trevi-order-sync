## Fase reale: solo dopo il tuo ok

Non fa parte di questo intervento. La descrivo perché l'anteprima la deve rispecchiare.

1. Conteggio vero, in sola lettura: numero di file, peso medio e totale, gruppi di doppioni per impronta, spazio risparmiato. Te lo mostro prima di importare.
2. Libreria: una riga per immagine (nome, categoria, parole chiave, un solo file ottimizzato, impronta unica per impedire i doppioni).
3. Collegamento: una riga «prodotto → immagine della libreria», senza copiare il file. Ordine di visualizzazione: foto propria, poi immagine della libreria, poi il ripiego attuale sul fornitore collegato.
4. Sostituzione: cambia il file dell'immagine della libreria, i collegamenti restano; tutti i prodotti collegati vedono la nuova.
5. Proposte delle aziende e approvazione dell'amministratore della piattaforma, con registro.
6. Importazione da Trevi Fruit: copia nella libreria una sola volta per ogni file diverso; foto e righe esistenti restano intatte.

Regole rispettate in ogni fase: solo aggiunte, nessuna cancellazione di immagini o prodotti, nessuna modifica a ordini e prezzi, nessuna pubblicazione.

## Dettagli tecnici

- Anteprima: `src/components/platform/platform-image-library-mockup.tsx`, `src/routes/piattaforma.libreria-immagini.tsx`, `src/routes/_authenticated/libreria-immagini-anteprima.tsx`, dati finti in `src/components/platform/image-library-demo-data.ts`, voce in `NAV_GROUPS` di `platform-shell.tsx` (superOnly).
- Regole pure con test in `src/lib/image-library.ts`: ricerca e filtro, precedenza della foto propria, doppioni per impronta, calcolo dello spazio risparmiato, conteggio dei prodotti che vedono una sostituzione.
- Ottimizzazione nel browser: canvas, ritaglio centrato 512 × 512, WEBP; impronta SHA-256 calcolata sul file ottimizzato.
- Fase reale (da approvare): tabelle `image_library_items`, `product_library_images` (unico per prodotto), `image_library_proposals`, con RLS, GRANT espliciti e scritture solo tramite funzioni SECURITY DEFINER con `search_path = public`; archivio file dedicato e privato con collegamenti temporanei come oggi; `getProductImageUrls` e `getCatalogImageUrls` estese con il nuovo ordine di precedenza. `product_images` e l'archivio `product-images` non vengono toccati.
- Limite noto: il ridimensionamento a 512 punti delle foto esistenti non si può fare sul server; nell'importazione reale avverrà nel browser dell'amministratore, un file alla volta, con ripresa se si interrompe.
