# Dettagli tecnici

## Stato attuale verificato

- `order_preparations` e `order_preparation_lines`: lettura solo con `preparation_actor_allowed(company_id)`. Stati riga: pending / confirmed / missing; una riga missing ha sempre `prepared_quantity` NULL.
- `supplier_delivery_documents`: lettura solo per il fornitore (`is_company_member(seller_company_id)`); `consegna_stato` ammette consegnato / non_consegnato.
- Esiste già `order_delivery_progress(uuid[])` (SECURITY DEFINER): dà al cliente `prepared_at`, `in_carico_at`, `consegna_stato`, `consegna_at`. Resta invariata.
- Stati ordine: bozza, inviato, parzialmente_consegnato, consegnato, chiuso, annullato.
- In questa bozza: 237 ordini e 243 documenti d'esempio, nessuna preparazione.

## Migrazione (solo aggiunta)

Una sola funzione nuova, nessuna tabella, nessuna policy modificata.

`customer_order_progress(_order_ids uuid[]) RETURNS jsonb` — `STABLE SECURITY DEFINER`, `SET search_path = public`.

- Considera solo gli ordini con `is_company_member(purchase_orders.company_id)`; gli altri vengono ignorati in silenzio. Nessun `company_id` in ingresso.
- Per ordine restituisce:
  - `ready_at`;
  - righe: `item_id`, `requested_quantity`, `prepared_quantity`, `unit_code`, `state`;
  - dal documento collegato (`link_status = 'collegato'`, `buyer_company_id` = azienda dell'ordine): `prepared_at`, `in_carico_at`, `consegna_stato`, `consegna_at`;
  - se confermi il punto 3: righe del documento ridotte a `code`, `qty`, `um`, solo con consegna «consegnato».
- Mai: preparatore, note, pesi, tare, giri, trasportatori, numero DDT, codice cliente, prezzi.
- `REVOKE` da PUBLIC e anon, `GRANT EXECUTE` a authenticated.

Primo passo dell'esecuzione: verificare che `order_preparation_lines.item_id` corrisponda a `purchase_order_items.id` e quanti documenti può avere un ordine.

## Codice

| File | Cosa |
|---|---|
| `src/lib/customer-order-status.ts` (nuovo) | Regole pure: stato a tre valori, variazioni, conteggi pillole, ordinamento per urgenza |
| `src/lib/customer-order-status.test.ts` (nuovo) | Un test per regola, con i valori del tuo messaggio |
| `src/lib/customer-orders.functions.ts` (nuovo) | Lettura con la sessione dell'utente (`context.supabase`), nessun client privilegiato; applica `matchIncassiLines` e passa al browser solo ordinato/consegnato per riga |
| `src/components/purchase/customer-requests-panel.tsx` (nuovo) | Titolo, pillole, card apribili, griglia |
| `src/routes/_authenticated/acquisti.ordini.tsx` | Titolo e passaggio tra «Le mie richieste» e l'elenco attuale (`PurchaseOrdersPanel` invariato) |
| `db/seed.sql` | In aggiunta: due fornitori inventati e ordini d'esempio in ogni stato (in preparazione, in arrivo con presa in carico, consegnato, riga mancante, quantità diversa, non consegnato, prossimi giorni) |

Non modificati: `purchase-orders-panel.tsx`, `order-list-presentation.ts`, `incassi-receive.ts`, tutto ciò che riguarda Incassi e Danea.

## Verifiche

- Test delle regole pure.
- Funzione provata con ruoli reali nella bozza: un membro legge i propri ordini, un estraneo non riceve nulla, i campi vietati non compaiono nella risposta.
- Browser a 1280 px e 390 px: altezza della parte alta ≤ 10%, pillole su una riga, apertura della card, numeri fermi durante la ricerca.
