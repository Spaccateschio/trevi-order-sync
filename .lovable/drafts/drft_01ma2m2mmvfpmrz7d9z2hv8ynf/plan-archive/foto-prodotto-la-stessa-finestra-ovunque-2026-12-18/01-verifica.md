# Foto prodotto: la stessa finestra ovunque

## 1. Cosa ho verificato (codice e database di questa bozza)

### a) Da dove arriva la foto

| Fonte | Dove sta | Note |
|---|---|---|
| Foto propria | tabella `product_images`, bucket privato `product-images` | Vincolo `product_images_one_per_product`: una sola per prodotto. Solo WebP, foto grande + miniatura. |
| Foto di galleria | `products.library_image_id` → `shared_product_images`, bucket privato `shared-product-images` | Affiancata da `products.prefer_library_image`. |
| Foto del fornitore collegato | foto (propria o di galleria) dell'articolo del fornitore B2B attivo con lo stesso codice | Solo a schermo, nessuna scrittura. |
| Proposta dal nome | immagine di galleria adatta alla descrizione | Solo se la pagina chiede `suggest`; solo a schermo. |

Ordine di precedenza in `getProductImageUrls` (regola `productImageSource`):

1. foto propria, **salvo** che il prodotto abbia una foto di galleria collegata con `prefer_library_image = true`: in quel caso vince la galleria;
2. foto di galleria collegata;
3. foto dell'articolo del fornitore collegato;
4. proposta dal nome (segnata `proposta`).

Funzioni di scrittura esistenti:

- `saveProductImage` → carica i due file e chiama `set_product_image`. Se esisteva già una foto propria, **i vecchi file vengono cancellati** (è il «Sostituisci» di oggi). Il trigger `product_own_photo_preferred` rimette `prefer_library_image = false`, quindi la foto appena caricata diventa quella visibile; il collegamento alla galleria resta.
- `selectProductLibraryImage` → `select_product_library_image`: collega la galleria con preferenza. La foto propria **non viene cancellata**, resta in archivio.
- `removeProductImage` → `remove_product_image`: cancella la foto propria. Oggi è solo nella scheda prodotto.

Il database di questa bozza è vuoto (0 foto proprie, 0 immagini di galleria): i numeri reali non li ho letti da qui.

### b) Dove compare la foto e cosa succede oggi al tocco

| Punto | Oggi al tocco |
|---|---|
| `shopping-list-card.tsx` (`ShoppingProductImage`, card della Lista) | Amministratore: apre solo la galleria. Altri: niente. Il segnaposto è cliccabile solo per l'amministratore. |
| `catalog-entries.tsx` (card prima di creare la Lista) | Come sopra, solo per articoli propri (`ownProductId`); gli articoli del solo fornitore non sono cliccabili. |
| `inventory-count-panel.tsx` (card Inventario) | Foto vera: niente. Segnaposto: niente. Foto proposta: `ProposedPhotoButton` la **salva con un tocco**, senza finestra. Nella disposizione a righe la foto non è mostrata. |
| `product-detail-sheet.tsx` → `ProductImageManager` | Foto/segnaposto aprono la galleria; pulsanti separati «Guarda la galleria», «Carica immagine/Sostituisci», «Scatta foto», «Rimuovi», «Usa la foto propria». |
| `products-workspace.tsx` → `product-grid.tsx`, `product-mobile-list.tsx` | Amministratore: apre solo la galleria. Altri: la foto apre il prodotto (cellulare) o non fa nulla (griglia). |
| `add-products-dialog.tsx`, `inventory-to-evaluate.tsx`, `inventory-requirements-panel.tsx` | Solo miniatura, nessun tocco. |
| `preparation-panel.tsx` | Solo miniatura dell'articolo venduto, nessun tocco. |

### c) Chi può cambiare la foto oggi

- **Database**: `select_product_library_image` controlla `is_company_admin` (ruolo `amministratore`). Su `product_images` esistono solo regole di lettura (membri dell'azienda e clienti del catalogo pubblicato): nessuna scrittura diretta dal browser.
- **Server**: `saveProductImage` e `removeProductImage` verificano `is_company_admin` prima di scrivere con il client privilegiato.
- **Schermo**: scheda prodotto, elenco Prodotti e Lista della Spesa mostrano i comandi solo all'amministratore (`isAdmin`).
- **Operatore e trasportatore**: non possono cambiare nessuna foto. Unica incoerenza trovata: nell'Inventario la foto proposta è toccabile da tutti, ma per un operatore il database rifiuta e compare l'errore «Operazione riservata agli amministratori dell'azienda».
- Permessi di esecuzione letti in questa bozza: `set_product_image` e `remove_product_image` sono eseguibili **solo dal server** (service_role) e **non contengono alcun controllo di ruolo**: il controllo amministratore sta nel codice server di `saveProductImage` / `removeProductImage`. `select_product_library_image` è eseguibile dagli utenti autenticati e controlla il ruolo al suo interno.
