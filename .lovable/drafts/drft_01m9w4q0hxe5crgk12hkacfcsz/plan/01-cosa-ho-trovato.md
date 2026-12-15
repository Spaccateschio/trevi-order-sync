# Lista della Spesa: correzioni dall'uso reale (15/12)

Tutto quanto segue è stato letto oggi nel codice e nei dati reali, in sola lettura. Nessun dato è stato modificato.

Perimetro: punti 1, 2, 3, 5 e 6. Il punto 4 (doppia conferma all'invio) è escluso: l'invio dell'ordine resta com'è oggi.

## 1. Carrello pieno dopo l'invio

Come si distingue oggi «inviato» da «da inviare»
- Ordine inviato = `purchase_orders.sent_at` valorizzato oppure `status` diverso da `bozza` (ordini annullati esclusi).
- Riga → ordine: `purchase_order_items.source_assignment_id` = quota della riga (`shopping_list_item_suppliers.id`); in mancanza, prodotto + collegamento fornitore.
- Nel database la regola è una sola: `_shopping_list_order_facts` (stato `ordinato / in_parte / da_ordinare` e «fatto» = tutte le quote in ordini inviati). Nel browser `use-shopping-list-extras.ts` la ripete in `orderSent` e `orderNumbers`, che oggi servono solo alla nota «Già ordinato N kg · numero».

Dove nasce il numero
- Icona in testata (`header-cart.tsx`): `shopping_current_list.toOrder` (righe con quantità non ancora «fatte») + bozze sul dispositivo. Questo conteggio è già corretto.
- Barra in basso (`entry-cart-dock.tsx`, `barMetrics`): bozze + tutte le righe con `decided_quantity > 0` non escluse (`confirmedCartLines` nel pannello), comprese quelle già inviate. Qui c'è l'errore, e la stessa lista riempie la sezione «Confermati» del Carrello.
- Esempio reale: ALDER SRL ha una lista del 7/12 ancora aperta con 8 righe, tutte nell'ordine inviato ORD-2026-00015. La barra dice «8 prodotti», la testata 0.

Correzione: barra, Carrello e riepilogo usano solo le righe non in un ordine inviato (`orderSent` falso). In lista resta la nota «Già ordinato». Nessuna modifica al database.

## 2. Ordine di aggiunta nel carrello

- `shopping_list_items` ha `created_at` (quando il prodotto entra in lista, non quando riceve la quantità), `updated_at` (cambia a ogni modifica), `decided_at` (non scritto dal salvataggio della quantità `commit_shopping_list_item_quantity`), `quantity_locked_at` (momento della conferma). Nessuno registra «prima quantità inserita».
- La bozza sul dispositivo (`local-entry-cart.ts`) salva quantità per riga ma senza ordine; il carrello oggi segue l'ordine della lista (`cartLines` scorre `allRows`).

Proposta (solo aggiunte)
- Colonna nuova `shopping_list_items.quantity_set_at`, facoltativa. Un automatismo sulla tabella la riempie quando la quantità passa da vuota/zero a positiva, la lascia ferma se cambia solo il numero, la svuota se la quantità torna vuota. Vale per ogni percorso di salvataggio senza toccare le funzioni esistenti.
- Bozza sul dispositivo: campo facoltativo «aggiunto alle» per riga, scritto alla prima quantità e tolto quando la riga si svuota. Le bozze già presenti restano valide e si accodano nell'ordine attuale.
- Al Conferma, una piccola funzione nuova riservata ai membri dell'azienda scrive `quantity_set_at` nell'ordine del carrello, così l'ordine è identico anche su un altro dispositivo. Scrive solo quel campo, solo su liste aperte.
- Ordinamento carrello: prima per momento di aggiunta, a parità per ordine di lista.

## 3. Foto mancanti

Da dove legge la card: `getProductImageUrls` (`product-images.functions.ts`), in quest'ordine:
1. foto propria (`product_images`);
2. immagine scelta dalla galleria (`products.library_image_id` → `shared_product_images`);
3. foto dell'articolo del fornitore collegato (stesse due fonti, sul prodotto del venditore).

Numeri reali
- trevi srl: 147 prodotti; 3 con foto propria, 4 con immagine di galleria, 140 senza foto.
- Galleria: 21 immagini. In tutta la piattaforma solo 4 prodotti hanno un'immagine di galleria collegata (tutti di trevi srl).
- Clienti: ALDER 0 su 15, ZIA BETTA 0 su 15, RIPOSATI 0 su 7 e 0 su 6. Vedono una foto solo se l'articolo trevi collegato è uno dei 7 con foto.
- Nella vista Righe la foto è spenta di default («Visualizza dati»); nella vista Card è accesa.

Perché le 21 immagini non compaiono: la galleria si mostra solo dopo una scelta manuale prodotto per prodotto. Era la regola decisa («sceglie sempre l'utente»), quindi caricare le immagini non ha collegato nulla.

Proposta più semplice, senza scrivere sui dati
- Quarta fonte, solo a schermo: se un prodotto non ha foto, la card mostra l'immagine di galleria più adatta al nome, con la stessa regola dei suggerimenti già in uso (`suggestLibraryImages`). Niente viene salvato sul prodotto; chi sceglie una foto a mano vince sempre.
- Stima per trevi srl: circa 40 prodotti su 147 troverebbero un'immagine (stima da confronto dei nomi, non un conteggio esatto). Il resto cresce aggiungendo immagini alla galleria.
- Dove non c'è nulla: segnaposto neutro con icona per categoria (frutta, verdura, erbe, altro), da `products.category`.
- Foto accesa di default anche nella vista Righe solo se lo chiedi; non la cambio.
