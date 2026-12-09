# Libreria condivisa delle immagini dei prodotti

## Risposte alle quattro domande (sola lettura, nulla costruito)

### 1. Dove vivono oggi le immagini
- Tabella `product_images`, una riga per prodotto. Campi dei file: `image_path` (immagine grande) e `thumbnail_path` (miniatura). Altri campi utili: `byte_size`, `thumbnail_byte_size`, `width`, `height`, `checksum_sha256`, `content_type`, `uploaded_by`, `company_id`, `product_id`.
- Archivio dei file: `product-images`, privato, limite 3 MB per file. Percorso: azienda / archivio / prodotto / versione / `image.webp` e `thumb.webp`.
- Formato: solo WEBP (lo impone la tabella). Immagine grande al massimo 1600 punti e 2 MB; miniatura al massimo 160 punti e 150 KB. La riduzione avviene nel browser prima dell'invio.
- Copie: una sola immagine per prodotto (vincolo `product_images_one_per_product`), ma ogni immagine è composta da due file. Tra prodotti diversi la stessa foto può esistere più volte: l'impronta del file (`checksum_sha256`) viene salvata ma nulla impedisce i doppioni.
- Quante sono, dimensione media e spazio totale: non posso dirlo da qui. Questa bozza ha un archivio dati separato e vuoto (0 immagini, 0 file) e non vede i dati veri di Trevi Fruit. I numeri si ottengono con una sola lettura sui dati veri (conteggio, somma di `byte_size` + `thumbnail_byte_size`, gruppi con la stessa impronta): è il primo passo della fase reale, oppure la puoi chiedere nella chat principale.
- I campi `image_file_name` e `image_folder` dei prodotti arrivano da Danea e contengono solo nomi: non sono file e l'app non li usa per mostrare immagini.

### 2. Dove le mostra l'app e come arriva il collegamento
- Le mostrano: Prodotti (griglia, elenco su cellulare, scheda), Lista della Spesa (card, aggiunta prodotti, voci di catalogo, inventario da valutare), Inventario (conteggio e fabbisogno), Preparazione, Catalogo del fornitore.
- Non le mostrano: Ordini clienti, Ordini fornitore, Tramogge.
- Come arriva: la schermata chiede le immagini di un gruppo di prodotti (massimo 50) alla funzione `getProductImageUrls` (catalogo fornitore: `getCatalogImageUrls`). Il server controlla che l'utente possa leggere quei prodotti, poi crea un collegamento temporaneo valido 10 minuti; negli elenchi si usa la miniatura.
- Esiste già un ripiego: se il prodotto di chi compra non ha una foto propria, viene mostrata quella dell'articolo del fornitore collegato.

### 3. Come si riconoscono i prodotti tra aziende
- Non esiste un identificativo comune tra aziende. Ogni prodotto ha `code`, `description`, `category`, `subcategory`, `barcode`, ma valgono dentro la singola azienda.
- Gli unici legami certi sono quelli espliciti: `created_from_product_id` / `created_from_company_id` (prodotto copiato dal catalogo di un fornitore) e il codice articolo del fornitore nei collegamenti prodotto-fornitore.
- Conclusione: nessun abbinamento automatico affidabile. La scelta resta sempre all'utente, come hai chiesto.

### 4. Chi può cambiare un'immagine oggi e come impostare la libreria
- Oggi: carica, sostituisce o toglie una foto solo l'amministratore dell'azienda proprietaria del prodotto (`is_company_admin`), sempre passando dal server; gli utenti non possono scrivere direttamente né nella tabella né nei file.
- Leggono: i membri dell'azienda; chi compra vede le foto degli articoli pubblicati del fornitore di cui può vedere il catalogo.
- Proposta per la libreria: leggibile da tutti gli utenti che hanno fatto l'accesso; nessuna scrittura diretta; aggiunta, sostituzione, approvazione e ritiro solo tramite funzioni che verificano `is_platform_admin`, con ogni azione nel registro della piattaforma. Gli amministratori delle aziende possono solo collegare un'immagine ai propri prodotti e inviare proposte.
