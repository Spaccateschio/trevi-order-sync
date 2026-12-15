## 4. Doppia conferma all'invio — ESCLUSO

Punto escluso su tua indicazione del 15/12: l'invio dell'ordine resta esattamente com'è oggi, con lo stesso numero di passaggi e gli stessi testi. Nessuna modifica all'invio ordine.

Solo per informazione, dove nasce oggi il doppio passaggio (non viene toccato)
- Passo 1: «CONFERMA» nella barra apre «Cosa confermi», poi «Conferma N prodotti» salva le quantità (`saveShoppingCart`).
- Passo 2: si apre «Ordini per fornitore» (`supplier-orders-dialog.tsx`) e l'aeroplanino invia.
- Fornitori non B2B: «Confermo: ordine inviato» dopo aver aperto il canale (`order-share-dialog.tsx`).

## 5. Nuovo layout del carrello

```text
Carrello
  Da inviare (N)            nell'ordine di aggiunta
    prodotto · [-] qtà [+] · U.M. · fornitore · togli
  [ comandi di oggi, invariati ]
  v Preferiti senza quantità (M)      chiuso di default
    prodotto · [-] qtà [+] · U.M.
```

- «Preferito» non è nella riga della lista: è una stella dell'azienda sul prodotto (`company_product_favorites`) oppure sull'articolo del catalogo del fornitore (`buyer_product_favorites`), letta con `getFavoriteProductIds` (stessa stella dell'Inventario).
- «Senza quantità» = la regola già usata per «Mancanti» (`cartMissing`: righe in lista senza quantità e senza bozza, più prodotti preferiti non ancora in lista), limitata ai preferiti.
- I controlli +/− e U.M. sono quelli della card; scrivono solo la bozza del dispositivo. Appena la quantità è positiva il prodotto sale in «Da inviare», in fondo.
- Cambia solo la finestra «Carrello»: le sezioni «Mancanti», «Inseriti» e «Confermati» diventano questo schema. I pulsanti in fondo, la finestra «Cosa confermi» e «Ordini per fornitore» restano identici.

## 6. Numero nella voce «Lista della Spesa»

- Nasce in `home-summary.functions.ts` (`shoppingRows`), mostrato dalla voce nel menu Acquisti (`dashboard-grid.tsx`, scritta «da acquistare»).
- Conta tutte le righe con quantità di tutte le liste ancora aperte dell'azienda, comprese le righe già inviate e le liste vecchie mai chiuse.
- Esempi reali: trevi srl mostra 4 (liste di ottobre); ALDER mostra 8 (righe tutte già inviate).
- Non è lo stesso conteggio del punto 1: la card della Home e l'icona in testata usano `shopping_current_list.toOrder`, che è corretto.

Correzione: la voce usa lo stesso numero dell'icona in testata (prodotti con quantità ancora da inviare nella lista corrente). Con zero non mostra alcun numero.

## Dettagli tecnici

Modifiche al database (solo aggiunte, una migrazione)
- Colonna `shopping_list_items.quantity_set_at`, facoltativa.
- Automatismo che la mantiene e funzione per scrivere l'ordine del carrello (identità dall'utente autenticato, solo membri dell'azienda, solo liste aperte).
- Vale solo in questa bozza finché non la accetti; accettandola, la modifica alla struttura arriva nell'app senza altri passaggi. I dati di prova della bozza non arrivano mai nell'app.

File toccati
- `entry-cart-dock.tsx`, `local-entry-cart.ts`, `shopping-list-panel.tsx`
- non toccati: `supplier-orders-dialog.tsx`, `order-share-dialog.tsx`, `generate-orders-dialog.tsx` e ogni funzione di invio
- `product-images.functions.ts`, `shopping-list-card.tsx`, `catalog-entries.tsx` (foto proposta e segnaposto)
- `home-summary.functions.ts`, `dashboard-grid.tsx`
- test delle regole accanto a quelli esistenti; regole aggiornate in `src/components/shopping/AGENTS.md`; `roadmap.md` alla fine

## Rischi

- Foto proposta per nome: può proporre un'immagine non perfetta (es. «Zucchina» per «Fiori di zucchine»). È solo a schermo e una foto scelta a mano la sostituisce.
- Ordine di aggiunta: le righe già salvate prima della modifica non hanno il momento di aggiunta e restano in ordine di lista.
- Carrello: le righe già inviate non compaiono più nel carrello; restano visibili in lista con «Già ordinato» e in «Ordini per fornitore».

## Prove

- Lettura dei dati reali di trevi srl in sola lettura, come fatto oggi.
- Prove di scrittura solo sui dati di esempio di questa bozza, separati dall'app: nessun dato di trevi srl o di altre aziende viene toccato.
- Nessun ordine o email reale: l'invio non viene modificato né provato.

## Scelte fatte da me

- Foto: proposta a schermo, senza collegare nulla sui prodotti.
- Voce di menu: stesso numero della testata, nascosto a zero.
- Nessuna decisione tua necessaria per partire.
