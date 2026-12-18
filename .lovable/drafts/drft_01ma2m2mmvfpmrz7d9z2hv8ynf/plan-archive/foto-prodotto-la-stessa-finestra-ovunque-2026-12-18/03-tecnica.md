## 6. Dettagli tecnici

Ordine di lavoro: 1) migrazione, solo dopo il tuo ok; 2) controllo server; 3) componenti; 4) prove.

Nuovi file:

- `src/components/products/product-image-picker.tsx` — `ProductImagePicker` (Dialog shadcn con Tabs Galleria / Carica / Scatta e AlertDialog di conferma): riusa `SharedImageGallery`, `useProductLibraryImageSelection`, `saveProductImage`. `optimize`, `WebcamCapture` e `isCoarsePointer` vengono **spostati** qui da `product-image-manager.tsx`, non copiati. Per `expectedImageId` legge all'apertura l'id della foto propria da `product_images` (sola lettura già consentita ai membri).
- `src/components/products/product-image-trigger.tsx` — `ProductImageTrigger`: miniatura o segnaposto; con `editable` è un pulsante (`stopPropagation`) che apre la finestra, altrimenti immagine ferma. Sostituisce `ShoppingProductImage`, `ProductGridImage`, il pulsante di `product-mobile-list.tsx` e il blocco foto dell'Inventario.
- `src/lib/product-image-picker.ts` + test — regole pure: `canChangeProductPhoto(ruoli)` (amministratore o operatore sì, trasportatore no), `canRemoveProductPhoto` (solo amministratore), ordine delle tre scelte, conferma richiesta quando esiste una foto propria.

File modificati:

- `src/lib/product-images.functions.ts`: `getAuthorizedProduct` accetta il livello «foto» (nuova funzione) o «amministratore»; `saveProductImage` usa il primo, `removeProductImage` il secondo.
- `product-image-manager.tsx`: usa `ProductImagePicker`; riceve `editable` (amministratore o operatore) e `canRemove` (solo amministratore) per «Rimuovi» e «Scollega dalla galleria».
- `product-detail-sheet.tsx`, `products-workspace.tsx`, `product-grid.tsx`, `product-mobile-list.tsx`: aprono la nuova finestra con il nuovo permesso.
- `shopping-list-panel.tsx`, `shopping-list-card.tsx`, `catalog-entries.tsx`: `imageEditable` = amministratore o operatore; `ShoppingProductImage` sostituito.
- `inventory-count-panel.tsx` (+ `acquisti.inventario.tsx` per passare il permesso): blocco foto con `ProductImageTrigger`. `proposed-photo-button.tsx` resta nel progetto, non usato.
- `product-image-gallery-dialog.tsx`: resta l'hook; il Dialog non è più usato dalle card.
- `AGENTS.md` di `products`, `shopping`, `inventory`: una riga aggiornata ciascuno; nota di memoria sulla regola «foto: amministratore e operatore, Rimuovi solo amministratore».

Prove (solo dati d'esempio di questa bozza: un'azienda, un amministratore, un operatore, un trasportatore, pochi prodotti, alcune immagini di galleria):

- test delle regole pure e test esistenti (`product-image-cache`, `card-display`, `product-grid`);
- in browser, computer e cellulare, con utenti veri della bozza e non con accessi privilegiati:
  - amministratore: finestra dalle quattro pagine, galleria, file, conferma di sostituzione, «Rimuovi»;
  - operatore: cambia foto da galleria e da file, la foto si aggiorna nelle altre pagine, «Rimuovi» assente, scollega senza foto propria rifiutato dal database;
  - trasportatore: foto e segnaposto fermi; chiamata diretta rifiutata dal database.
- La fotocamera vera non è provabile in automatico: resta la prova a mano su 3 EMME ROMA.
