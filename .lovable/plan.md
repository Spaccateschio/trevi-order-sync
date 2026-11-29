# Documenti e fatture (lettura da Trevi Incassi)

## Risposte preliminari

**1. Endpoint esistente**
- File: `src/routes/api/public/integrations/trevi-incassi/documents.ts` (POST, `X-Incassi-Key` confrontata a tempo costante con `TREVI_INCASSI_KEY`; spento se `TREVI_INCASSI_ENABLED` ≠ `true`; venditore da `TREVI_INCASSI_SELLER_COMPANY_ID`).
- Oggi **non distingue eventi**: c'è un solo schema Zod `.strict()` (external_id, doc_type ddt/preventivo, doc_number, doc_date, customer_code, notes, prepared_at, in_carico_at, consegna, lines). Tutto viene scritto con upsert su `supplier_delivery_documents` (chiave `source='trevi_incassi'` + `external_id`).
- Nota: nel progetto **non esiste** nessuna tabella o integrazione `hub_documenti`; "Hub" corrisponde a questa app. L'integrazione da non toccare è questa sui DDT.

**2. Cliente ↔ codice Danea e pagina attuale**
- Collegamento: `customer_records.internal_reference` (scheda cliente del venditore) = `customer_code` del DDT, confrontati senza maiuscole/spazi nella funzione DB `incassi_find_orders` → `supplier_customer_relations.customer_record_id` → `purchase_orders.company_id` (azienda acquirente). Il risultato si salva in `supplier_delivery_documents.buyer_company_id`.
- Pagina attuale: rotta `src/routes/_authenticated/acquisti.documenti-saldo.tsx` → `src/components/purchase-documents/customer-documents-page.tsx`, dati da `src/lib/customer-documents.functions.ts` (legge `supplier_delivery_documents` per `buyer_company_id`, controllo `is_company_member`; saldo tentato da `TREVI_INCASSI_SALDI_URL`, oggi non configurato).
- Conteggio (sola lettura): 199 schede cliente su 199 hanno `internal_reference` valorizzato; 8 sono legate a una relazione attiva con un'azienda acquirente in app; 0 codici puntano a più aziende acquirenti.
- Rischio: il legame cliente→codice oggi passa da un ordine collegato. Per la nuova pagina serve un legame diretto azienda acquirente → `customer_code` che non dipenda dagli ordini.

## Ricevitore (stesso endpoint, stessa chiave)
- In `documents.ts`: se il corpo ha `evento: "contabilita_cliente"` si usa il nuovo schema strict; altrimenti resta identico il ramo DDT attuale (nessun cambiamento di comportamento).
- Validazione completa: campi mancanti o non previsti → 400. Con `sostituzione=false` sono ammessi solo chiave + campi cambiati, ma comunque solo nomi previsti.
- `versione` è un hash md5 dello stato completo: se è UGUALE a quella già applicata per il customer_code → 200 senza modifiche; se è diversa si applica (nessun confronto maggiore/minore).
- `sostituzione=false`: solo upsert dei campi cambiati per chiave (`documento_id/pagamento_id/saldo_id`), nessuna cancellazione, così eventi ripetuti o in ritardo non tolgono dati.
- `sostituzione=true`: unico caso che cancella le righe del customer_code mancanti negli elenchi, poi upsert delle altre.
- Tutto in una sola transazione DB (funzione SECURITY DEFINER, EXECUTE solo service_role) protetta da `pg_advisory_xact_lock` per customer_code, anche se Incassi serializza già gli invii. Nessuno stato a metà: in caso di errore RAISE EXCEPTION e nulla viene scritto.
- La versione viene scritta in `hub_contab_versioni` nella stessa transazione, come ultima operazione: risulta salvata solo se il commit riesce.
- Nessuna risposta verso Incassi oltre 200/400/401/503.

## Tabelle nuove (solo copia)
- `hub_contab_documenti`, `hub_contab_pagamenti`, `hub_contab_saldi` con i campi del contratto, `customer_code`, `seller_company_id`, `updated_at`.
- `hub_contab_versioni` (customer_code, ultima versione).
- Collegamento cliente: funzione `my_contab_customer_codes()` che ricava i codici dell'utente autenticato da `customer_records.internal_reference` solo con relazione `supplier_customer_relations` attiva e utente membro attivo dell'azienda acquirente. Un codice con più aziende acquirenti viene escluso; codice mancante o escluso → nessun dato e messaggio «Dati in aggiornamento».
- RLS: SELECT solo se `customer_code` ∈ `my_contab_customer_codes()`; nessun INSERT/UPDATE/DELETE per authenticated; scrittura solo service_role.
- Documenti con `annullato=true` non vengono mai mostrati al cliente (filtro nella lettura e nella policy). Un pagamento rimosso da una sostituzione completa viene cancellato dalla copia e non compare più.
- Le colonne interne (trasportatore, giro, chi ha incassato) non esistono proprio: il contratto non le prevede e verrebbero rifiutate.

## PDF
- Funzione server: verifica che il documento appartenga ai codici dell'utente, poi chiede a Incassi un link firmato breve con `X-Incassi-Key` e lo apre. Il percorso del file non arriva mai al browser.
- URL esatto: lo chiedo a te dal codice di Incassi **dopo il tuo ok**; fino ad allora il pulsante mostra «PDF non ancora disponibile».

## Pagina (mobile 390 px, una sola freccia indietro)
- Nuova rotta `Acquisti → Documenti e fatture`, accanto alla pagina attuale che resta invariata finché la nuova non funziona.
- E «Documenti e fatture»: riquadro scuro saldo (saldi con `totale=true`) e documenti aperti; chip destinazione e periodo; storico; righe DDT con stato; barra in basso Documenti / Fatture / Pagamenti; riepilogative in sezione a parte; abbuoni come riga «Abbuono», rettifiche come «Nota di credito / rettifica».
- F «Dettaglio documento» e G «Saldo e riscontri» come da design.
- Senza dati: «Dati in aggiornamento», mai 0,00 €.

## Test
- Test puri: validazione (manca/extra → 400), sostituzione completa vs differenze, idempotenza su versione uguale, differenze senza cancellazioni, annullati nascosti, calcolo stati e testi delle righe.
- Collaudo solo con 3 EMME ROMA SRL e dati di prova, nessuna scrittura su aziende reali.

## File toccati
- `src/routes/api/public/integrations/trevi-incassi/documents.ts` (solo ramo aggiuntivo)
- nuovi: `src/lib/incassi/contabilita-schema.ts`, `src/lib/incassi/contabilita-apply.ts` (+ test), `src/lib/contab-documents.functions.ts`, `src/components/contab-documents/*`, `src/routes/_authenticated/acquisti.documenti-fatture*.tsx`
- `src/lib/navigation.ts` (nuova voce), migrazione con tabelle/RLS/funzioni, `src/lib/AGENTS.md`

## Rischi
- Codice cliente su più aziende acquirenti o assente in `internal_reference`: l'utente non vede nulla (sicuro ma da verificare con Trevi).
- Toccare l'endpoint DDT: mitigato con ramo separato e test che il vecchio corpo resta valido.
- Differenze arrivate in ritardo dopo una sostituzione completa possono riportare un valore vecchio finché non arriva il prossimo stato completo (non cancellano mai nulla).
- URL PDF da confermare in Incassi.
