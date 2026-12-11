# Ordini telefonici e Preparazione: stesse date e stesso stato

Tutto quanto segue è stato letto dal codice, senza modificare nulla. Il database di questa bozza non contiene ordini telefonici, quindi non ho potuto contare quanti ordini reali mostrano oggi la differenza: è il primo passo del piano.

## 1. Data di «Ordine preparato» negli ordini telefonici

### I quattro passaggi e la data di ciascuno

| Passaggio | Data mostrata | Tabella e campo |
|---|---|---|
| 1. Ordine preparato | ora di preparazione del DDT; se manca, ora di creazione dell'ordine | `supplier_delivery_documents.prepared_at`, altrimenti `purchase_orders.created_at` |
| 2. In consegna | ora di carico | `supplier_delivery_documents.in_carico_at` |
| 3. Consegnato | ora di consegna, solo se `consegna_stato = 'consegnato'` | `supplier_delivery_documents.consegna_at` |
| 4. Completato | nessuna data: acceso quando l'ordine è consegnato o chiuso | `purchase_orders.status` in (`consegnato`, `chiuso`) |

«Annullato» e «Ricevuto in parte» sostituiscono solo l'etichetta, non le date.

### Le tre sorgenti della data del passaggio 1

- **A — DDT collegato**: `supplier_delivery_documents.prepared_at` del documento con `purchase_order_id = ordine` e `link_status = 'collegato'`; se sono più di uno, vince quello aggiornato per ultimo (`updated_at`). Letta da `order_delivery_progress`.
- **B — DDT d'origine**: `supplier_delivery_documents.prepared_at` del documento indicato da `purchase_orders.source_document_id`. Letta da `phone_order_document` (campo `prepared_at`).
- **C — creazione dell'ordine**: `purchase_orders.created_at`, cioè il momento in cui il fornitore ha registrato l'ordine telefonico nell'app, non il momento in cui la merce è stata preparata. Nell'elenco arriva come `created_at` della riga (da `purchase_order_overview`; non ho trovato la definizione di questa funzione nelle migrazioni, quindi il campo d'origine non è confermato); nel dettaglio arriva come `confirmed_at` di `phone_order_document`.

### Dove le pagine calcolano in modo diverso

| Pagina | Ordine delle sorgenti | File e riga |
|---|---|---|
| Elenco «Ordini fornitore» (cliente) | A, poi C | `src/components/purchase/purchase-orders-panel.tsx` riga 245 (dati alle righe 141, 163, 208) |
| Dettaglio ordine (cliente) | A, poi **B**, poi C | `src/components/purchase/purchase-order-detail.tsx` riga 311 (dati alle righe 119-130) |
| «Ordini clienti» (fornitore), riga e riga aperta | A, poi C | `src/components/sales/received-order-presentation.ts` riga 18; `received-orders-panel.tsx` righe 244, 356, 389 |

La scelta finale avviene in `phoneOrderTimeline`, `src/components/purchase/phone-order-presentation.ts` riga 16: `prepared_at ?? confirmed_at`. La regola è una, ma ogni pagina le passa dati raccolti a modo suo.

La data cambia quindi quando A manca e B esiste: il DDT d'origine non risulta più collegato all'ordine, oppure il DDT collegato più recente è un altro senza ora di preparazione. L'elenco mostra l'ora di creazione dell'ordine (C), il dettaglio l'ora di preparazione del DDT (B). Inoltre l'elenco ignora un errore di `order_delivery_progress` (riga 163) e ricade su C in silenzio.

## 2. Scheda dell'ordine in «Preparazione» e in «Ordini clienti»

### Da dove arriva lo stato

Regola unica nel database: `_order_preparation_stage` (migrazione 0142, righe 2-23).

- **Pronti**: `order_preparations.ready_at` presente, oppure esiste un `supplier_delivery_documents` con `purchase_order_id = ordine`, `link_status = 'collegato'` e `seller_company_id` del fornitore.
- **In lavorazione**: `order_preparations.assigned_member_id` presente, oppure una riga di `order_preparation_lines` con `state <> 'pending'`.
- **Da preparare**: negli altri casi.

| Pagina | Come legge lo stato | Se lo stato non arriva |
|---|---|---|
| «Ordini clienti» | `order_preparation_stage` — `received-orders-panel.tsx` righe 233-241, etichetta alle righe 364-365 | l'errore viene ingoiato (riga 239) e l'etichetta sparisce senza avviso |
| «Preparazione» | campi `stage` e `hasDdt` dentro `preparation_bundle` (0142 riga 59), letti da `getPreparation` in `src/lib/preparation.functions.ts` riga 17 | `preparationStage` ricostruisce lo stato da sola — `src/lib/preparation.ts` righe 159-169 |

### Dove nasce la scheda sbagliata

`preparationStage` (righe 162-168): se `stage` manca o non è riconosciuto, usa `readyAt`, `hasDdt`, `assignedMemberId` e lo stato delle righe già presenti. Ma `stage` e `hasDdt` viaggiano nello stesso blocco: quando manca uno manca anche l'altro, e un ordine «Pronti» per via del DDT finisce in «Da preparare» o «In lavorazione». Un valore sconosciuto diventa «Da preparare» (prova esistente, `preparation.test.ts` riga 248).

Il risultato è usato in `src/components/preparation/preparation-panel.tsx`: conteggi delle schede (riga 275), colore e etichetta della riga (384, 401), dettaglio (474). Alla riga 389 `preparationTakeOnOpen` (`preparation.ts` righe 171-175) usa lo stesso risultato per **prendere in carico** l'ordine all'apertura: con lo stato ricostruito può tentare di prendere un ordine già pronto. Il database rifiuta comunque la presa di un ordine pronto, ma il tentativo parte.

Nota: le due pagine si aggiornano con tempi diversi (Preparazione ogni 15 secondi, Ordini clienti fino a 30 secondi di attesa). Una differenza di pochi secondi dopo un cambio resta possibile e non dipende da questo difetto.
