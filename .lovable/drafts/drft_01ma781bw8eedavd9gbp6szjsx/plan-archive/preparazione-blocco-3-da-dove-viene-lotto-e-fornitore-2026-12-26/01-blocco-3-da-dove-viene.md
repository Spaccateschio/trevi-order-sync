# Preparazione · Blocco 3 — «Da dove viene» (lotto e fornitore)

Solo aggiunte. Mai obbligatorio, mai un blocco per chi prepara. Nessun movimento di magazzino. Nulla pubblicato.

## Cosa vedrà chi prepara

```text
Spinaci                                  [X]
Ordinato 6 kg · venduto a kg
+--------------------------------------+
| Peso (kg)                            |
| 0                                    |
| Lordo — · Tara 0 · Netto —           |
+--------------------------------------+
[ Bilancia v ]        [ Tara v ]
[ Da dove viene v                      ]   <- nuovo, 40 px, tutta larghezza
[1] [2] [3] ...                            <- tastierino invariato
[ ··· ] [ Annulla ] [   Conferma   ]
```

- Il pulsante compare per ogni riga, anche «Aggiunto» e anche per i prodotti non a peso.
- Dopo la scelta mostra il riassunto: «Garbaglia · L-0412»; con due lotti «2 lotti · Garbaglia, Belmonte».
- Il popup a peso oggi è alto 446 px su 667: con 44 px in più resta senza scorrimento. Lo misuro di nuovo per Limoni, mele n/kg e cassa.

### Foglio dal basso «Da dove viene»

```text
Da dove viene                            [X]
(o) Garbaglia · entrato 22/12 · L-0412      <- il più vecchio, già scelto
( ) Belmonte  · entrato 24/12 · L-0419
[ + Aggiungi altro lotto ]
[        Conferma        ]                  <- un tocco, il foglio si chiude
```

- Elenco: lotti disponibili del prodotto del fornitore, dal più vecchio al più recente.
- «+ Aggiungi altro lotto»: ogni lotto scelto prende un campo quantità (nell'unità della riga). Se la somma è diversa dal preparato compare un avviso «Somma 5 kg, preparato 6 kg»: si può confermare lo stesso.
- Senza lotti disponibili: scelta del fornitore tra quelli collegati al prodotto + codice scritto a mano (facoltativo).
- Riga senza prodotto collegato: solo testo libero (fornitore e codice).
- «Togli» per svuotare la scelta.
- Si può aprire prima o dopo la pesata, e anche su una riga già confermata.

## Dove compare dopo

- **Stampa ordine**: nuova colonna «Da dove viene» con fornitore e codice per ogni riga (e quantità quando i lotti sono più di uno). La colonna «Peso kg» con lordo/tara/netto del Blocco 2 resta com'è.
- **Storico**: una voce «Provenienza» con prima/dopo, autore e ora.
- **Cliente**: non vede nulla di tutto questo in questo blocco.

## Passi di lavoro

1. Struttura dei dati: nuova tabella delle provenienze per riga e due funzioni (lettura e salvataggio).
2. Regole pure e test: riassunto del pulsante, lotto più vecchio proposto, confronto somma/preparato.
3. Pulsante e foglio nel popup; salvataggio.
4. Stampa e Storico.
5. Dati d'esempio inventati in questa bozza: ordine nuovo con Spinaci (due lotti di due fornitori inventati, «Garbaglia Ortaggi» e «Agricola Belmonte»), un prodotto senza lotti, una riga «Aggiunto».
6. Prove a 375 × 667 da utente vero dell'app: scelta di un lotto, due lotti con somma diversa, prodotto senza lotti, riga «Aggiunto», scelta dopo la pesata con tara e bilancia, Storico. Stampa aperta davvero (anche con lordo/tara/netto) e schermate allegate.
7. Controllo giacenza: fotografia di lotti e movimenti di magazzino prima e dopo le prove; devono essere identici.
8. Tutti i test della Preparazione verdi; confronto con i 33 che fallivano già.

## Scelte da confermare

- **Nessuna registrazione automatica.** Il lotto più vecchio è già scelto *dentro il foglio*: serve un tocco su «Da dove viene» e uno su «Conferma». Se chi prepara non apre il foglio, non si salva nessuna provenienza (niente rintracciabilità inventata). Se invece vuoi che il più vecchio si salvi da solo alla conferma del peso, dimmelo.
- **Un solo lotto senza quantità**: vale per tutta la riga, così si può scegliere prima di pesare. La quantità si chiede solo con due o più lotti.
- **Cambio di scelta**: l'ultima sostituisce la precedente; la precedente resta leggibile nello Storico.
- **Accettazione della bozza**: la nuova tabella entra nell'app solo quando accetti la bozza; i dati d'esempio non ci arrivano mai.

## Dettagli tecnici

- Stato verificato oggi nella bozza: `stock_lots` ha 0 righe e `inventory_movements` 0; le righe ordinate risalgono al prodotto del fornitore con `product_supplier_links.b2b_item_id`, le righe «Aggiunto» con `order_preparation_added_lines.product_id`; le tabelle della Preparazione sono leggibili solo con `preparation_actor_allowed(company_id)`.
- Migrazione unica (additiva) `order_preparation_line_lots`: `id`, `company_id`, `order_id`, `item_id` (riga ordinata) oppure `added_line_id` (riga «Aggiunto») con CHECK «esattamente uno», `stock_lot_id` facoltativo, `quantity` facoltativa (> 0), `unit_code`, copie `supplier_record_id`, `supplier_name`, `lot_code`, `producer_name`, `producer_lot_code`, `free_text`, `created_by`, `created_at`. RLS attiva: solo SELECT con `preparation_actor_allowed(company_id)` (stessa regola delle altre tabelle della Preparazione, come richiesto, al posto di `get_user_company_id()`); nessun INSERT/UPDATE/DELETE per `authenticated`.
- `save_preparation_line_lots(_order_id, _item_id, _added, _lots jsonb)`: SECURITY DEFINER, `search_path = public`, azienda ricavata da `auth.uid()`, stessi controlli di accesso e di ordine aperto delle altre funzioni; verifica che lotto e fornitore appartengano all'azienda e al prodotto; ogni controllo prima della prima scrittura, poi solo RAISE EXCEPTION; sostituisce l'insieme della riga e scrive un evento `lots` in `order_preparation_events` con prima/dopo. Non tocca `stock_lots` né `inventory_movements`. Non richiede che la riga sia già pesata.
- `preparation_lot_bundle(_member_id)`: sola lettura, restituisce per gli ordini aperti le provenienze salvate, i lotti `disponibile` per prodotto (ordinati per `entered_at`) e i fornitori da `product_supplier_links`. `preparation_bundle` e `save_preparation_line_weighed` restano invariati.
- File: `src/lib/preparation.ts` (+test), `src/lib/preparation.functions.ts`, `preparation-line-detail.tsx`, `preparation-panel.tsx` (Storico, passaggio dati), `preparation-print.ts`, `db/seed.sql`, memoria e `roadmap.md`.
- I lotti d'esempio richiedono una catena carico → riga di carico → lotto: scritta solo nei dati d'esempio della bozza, prima della fotografia della giacenza.

## Fuori da questo blocco

- Parte visibile al cliente (codice e produttore).
- Scarico Danea, riga aggiunta in Danea.
- Qualsiasi scarico di giacenza dai lotti.
