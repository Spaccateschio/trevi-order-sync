# Preparazione: tre passaggi coerenti con Ordini clienti e tramogge

Nessuna modifica fatta. Niente pubblicazione. Nessuna colonna nuova su `purchase_order_items`.

## Come funziona oggi (verificato)
- Il passaggio è calcolato solo nel browser da `preparationStatus` (`src/lib/preparation.ts`): «Pronti» se `order_preparations.ready_at`; «In lavorazione» se `order_preparations.assigned_member_id` oppure una riga con `order_preparation_lines.state` diverso da `pending`; altrimenti «Da preparare». Il DDT non conta.
- L'elenco arriva da `preparation_bundle` (ordini `inviato` / `parzialmente_consegnato`); il DDT è letto a parte da `order_delivery_progress` e serve solo per «Arretrati».
- Assegnazione: è un menu nel dettaglio che chiama `manage_order_preparation` con azione `assign`. Aprire un ordine non lo prende. Chiunque (amministratore o operatore) può assegnare o togliere chiunque. In tutto il database c'è 1 sola assegnazione e 0 righe preparate: per questo le card dicono «Non assegnato».
- Conflitto: `assign` controlla già `order_preparations.version` (errore `PREP_CONFLICT`), ma non impedisce di togliere l'ordine a un collega.
- `manage_order_preparation` rifiuta ogni azione (`PREP_LOCKED`) se `purchase_orders.danea_exported_at` è valorizzato: oggi un ordine scaricato da Danea non si può né assegnare né preparare in Hub.
- ORD-2026-00004 di RIPOSATI GIOVANNI SRL: `status = inviato`, scaricato da Danea, DDT 16992 `link_status = collegato` con `prepared_at` e `in_carico_at` valorizzati, `ready_at` vuoto → oggi «Da preparare».
- Porta `hopper_next_order`: serve ordini `status = inviato`, `origin = cliente`, `ready_at` vuoto. Non esclude né Danea né DDT.
- Lampadina `order_item_hoppers`: accesa su ogni ordine `inviato` / `parzialmente_consegnato` (Preparazione e `received-orders-panel.tsx`), anche con DDT in consegna.

## Calcolo del passaggio (una sola regola, nel database)
Nuova funzione di sola lettura `_order_preparation_stage(_company_id, _order_ids)` che restituisce per ordine: `stage`, `taken_by_member_id`, `has_ddt`, `danea_exported`.

```text
pronto          ready_at valorizzato
                OPPURE DDT in supplier_delivery_documents con purchase_order_id = ordine,
                link_status = 'collegato' e (in_carico_at valorizzato o consegna_stato = 'consegnato')
in_lavorazione  non pronto E (assigned_member_id valorizzato o una riga con state <> 'pending')
da_preparare    tutto il resto
```
- `danea_exported` = `purchase_orders.danea_exported_at` valorizzato: solo etichetta, non cambia il passaggio.
- Nulla viene scritto: «Pronti» da DDT è derivato a ogni lettura.
- La usano tutti e quattro: `preparation_bundle` (aggiunge il campo `stage`), `order_preparation_stage(_order_ids)` per Ordini clienti (controllo membro del venditore), `order_item_hoppers` e `hopper_next_order`. Nel browser resta solo la traduzione in etichetta e colore.

## Cosa cambia
Preparazione
- I tre riquadri in alto diventano filtri veri con colore proprio (token in `src/styles.css`): Da preparare, In lavorazione, Pronti. Stesso colore su badge e bordo della card.
- Card: «Preso da Mario» al posto di «Non assegnato»; etichetta «Scaricato da Danea» separata; su «Pronti» da DDT la dicitura «DDT n. … in carico / consegnato».
- «Arretrati» resta com'è (DDT consegnato).

Ordini clienti (venditore)
- Sugli ordini ancora aperti compare lo stesso badge di passaggio, con gli stessi colori. Stati e barra esistenti invariati.

Porta e lampadina
- `hopper_next_order` e `order_item_hoppers` servono solo righe di ordini con `stage = da_preparare` e `danea_exported` falso. Ordini presi, pronti, con DDT, in consegna o consegnati: nessuna lampadina, mai.

Prendere e rilasciare (unica parte che scrive, solo su `order_preparations` e `order_preparation_events`)
- Nuove funzioni `take_order_preparation` e `release_order_preparation`.
- Presa atomica: blocco sulla riga dell'ordine, poi scrittura solo se `assigned_member_id` è vuoto; se un altro è arrivato prima, errore `PREP_TAKEN` con il suo nome e nessuna scrittura. Due clic nello stesso istante: uno vince, l'altro vede «Preso da …».
- Rilascio: solo chi l'ha preso o un amministratore (`is_company_admin`).
- In `manage_order_preparation` due controlli in più prima della prima scrittura: conferma righe e «Pronto» solo da chi ha preso l'ordine; `assign` ad altri solo da amministratore. È l'unica modifica a una funzione esistente.

## Rischi
- `preparation_bundle`, `hopper_next_order`, `order_item_hoppers` vengono ridefinite (stessa uscita più filtri/campo): prova di congelamento prima e dopo.
- Con le nuove regole la porta delle tramogge per Trevi resta quasi sempre vuota, perché gli ordini vengono scaricati da Danea subito.
- Ordine preso e abbandonato: resta «In lavorazione» finché non lo rilascia chi l'ha preso o un amministratore (mostro da quanto tempo).
- DDT collegato all'ordine sbagliato: l'ordine sembra «Pronti»; si corregge solo dal lato DDT.
- Impronta righe `md5(to_jsonb(i))` invariata: nessuna tabella d'ordine toccata.

## Test
- Regola: tabella di casi (ready_at, DDT in carico, DDT consegnato, DDT non collegato, preso, riga confermata, Danea sì/no) con il passaggio atteso.
- Coincidenza: per gli stessi ordini `preparation_bundle`, `order_preparation_stage`, `order_item_hoppers` e `hopper_next_order` danno lo stesso risultato; la porta non restituisce mai un ordine con DDT, pronto, preso o con etichetta Danea.
- Caso reale in sola lettura: ORD-2026-00004 RIPOSATI risulta «Pronti».
- Due utenti: su 3 EMME in rollback, due sessioni prendono lo stesso ordine: una riesce, l'altra `PREP_TAKEN`; il secondo non può confermare righe né rilasciare; l'amministratore rilascia.
- Congelamento: Danea, ricezione, chiusura automatica e `hoppers_rules.sql` rieseguiti senza differenze.

## Fasi
1. Solo lettura: funzione condivisa, colori e filtri in Preparazione, badge in Ordini clienti, filtro di porta e lampadina. Nessuna scrittura.
2. Prendere/rilasciare con blocco simultaneo, dopo l'ok sulla Fase 1.

## Domande (con proposta)
1. Ordini scaricati da Danea: oggi non si possono prendere. Proposta: permettere solo presa e rilascio (nome visibile), lasciando bloccata la conferma delle righe; passano a «Pronti» quando arriva il DDT.
2. Presa all'apertura o con comando? Proposta: pulsante «Prepara» sulla card; aprire per guardare non prende l'ordine.
3. DDT collegato ma non ancora in carico (solo `prepared_at`): Proposta: già «Pronti», perché il DDT esiste.
4. Un ordine «In lavorazione» preso a mano deve spegnere le lampadine? Proposta: sì, come da decisione 5.
