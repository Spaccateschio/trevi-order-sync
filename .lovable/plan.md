# Richiesta documento non caricato — Documenti e fatture

## Risposte preliminari

1. Notifiche (campanella)
   - Tabella `public.notifications` (id, company_id, type, title, body, link, entity_id uuid, created_at) + `public.notification_reads` (notification_id, user_id, read_at, dismissed_at). Migrazione `drizzle/migrations/0003_notifications_bell.sql`.
   - Non esiste una funzione generica: ogni funzione DB fa `INSERT INTO public.notifications(company_id, type, ...)` (es. `notify_purchase_order_event`, `create_phone_order_from_document` in 0124).
   - Recapito: per azienda, non per persona. Policy SELECT `is_company_member(company_id)`: ogni membro attivo dell'azienda la vede; lettura per utente in `notification_reads`. UI: `src/components/notification-bell.tsx` (realtime su `notifications`).
   - Preferenze per tipo: non esistono.
   - Notificare tutti i membri attivi di Trevi = una riga con `company_id = seller_company_id`. Nessun sistema nuovo.
2. Fornitore del documento: `hub_contab_documenti.seller_company_id` (PK `seller_company_id, documento_id`), scritto dal ricevitore con `TREVI_INCASSI_SELLER_COMPANY_ID`.

## Comportamento

- PDF 404 nel dettaglio → «Documento non ancora caricato» + pulsante «Richiedi il documento» (gli altri errori restano invariati).
- Se esiste già una richiesta aperta → «Richiesta già inviata il gg/mm», senza pulsante.
- Click → richiesta creata, notifica a Trevi: «Il cliente <nome> chiede il documento <DDT|Fattura> n. <numero> del <gg/mm/aaaa>», link alla pagina del fornitore.
- Limite: massimo 10 richieste per utente al giorno (oltre: «Hai raggiunto il limite di richieste per oggi»).
- Fornitore: sezione «Documenti richiesti» in cima a Vendite → Clienti (`/vendite/clienti`), elenco aperte con cliente, documento, data e pulsante «Segna evasa». Nessun menu nuovo.
- Chiusura automatica: quando il link PDF di quel documento risponde 200 (cliente o fornitore che lo apre), la richiesta aperta passa a «evasa».
- Il cliente vede solo le proprie richieste; nessun dato interno.

## Dettagli tecnici

Migrazione additiva:
- `hub_contab_doc_requests`: id, seller_company_id, documento_id text, customer_code, requested_by uuid, requester_company_id uuid, stato text check (aperta|evasa), created_at, closed_at, closed_by. Indice unico parziale `(seller_company_id, documento_id) WHERE stato='aperta'`.
- GRANT SELECT authenticated, ALL service_role; RLS SELECT: membro del fornitore (`is_company_member(seller_company_id)`) oppure `(seller_company_id, lower(btrim(customer_code))) IN my_contab_customer_codes()`. Nessun INSERT/UPDATE diretto.
- RPC SECURITY DEFINER (search_path public), con `auth.uid()`:
  - `request_contab_document(_documento_id text)`: verifica documento visibile al chiamante tramite `my_contab_customer_codes()` e non annullato (altrimenti RAISE), lock advisory per documento, se aperta esiste restituisce quella (`gia_inviata=true`), controllo limite giornaliero, insert + insert notifica `type='richiesta_documento'`, `entity_id=richiesta.id`.
  - `close_contab_document_request(_id uuid)`: solo membro attivo del fornitore; aperta→evasa.
  - `auto_close_contab_document_request(_seller uuid, _documento_id text)`: EXECUTE solo service_role, chiamata dal server dopo un 200 del PDF.
- Nota regola workspace «company_id = get_user_company_id()»: qui la visibilità è per customer_code/fornitore come le tabelle `hub_contab_*`; la segnalo come scostamento voluto.

File:
- `src/lib/incassi/contabilita-pdf.ts`: nuovo esito `not_uploaded` per 404 (additivo) + test.
- `src/lib/contab-documents.functions.ts`: `getDocumentPdfLink` chiama l'auto-chiusura su 200; nuovi serverFn `requestContabDocument`, `getMyDocumentRequest`, `listSellerDocumentRequests`, `closeDocumentRequest` (sessione utente, RPC).
- `src/components/contab-documents/contab-documents-page.tsx`: stato «Documento non ancora caricato» / pulsante / «Richiesta già inviata il gg/mm».
- Nuovo `src/components/contab-documents/seller-document-requests.tsx` inserito in `src/routes/_authenticated/vendite_.clienti.tsx` (solo aggiunta in alto).
- `src/lib/AGENTS.md`: regola richieste documento.

Test (vitest + verifiche DB con rollback, solo 3 EMME / dati di prova):
- doppia richiesta → seconda restituisce la stessa, una sola riga e una sola notifica;
- documento non suo → rifiutata;
- notifica solo con company_id del fornitore, il cliente non la legge;
- 200 del PDF → richiesta evasa; 404 → esito `not_uploaded`.

## Rischi
- La chiusura automatica avviene solo quando qualcuno richiede il PDF: se nessuno lo riapre, la richiesta resta aperta finché il fornitore non la segna evasa.
- La notifica va a tutta l'azienda fornitrice (nessuna preferenza per tipo).
- Collaudo end-to-end richiede un documento di prova di 3 EMME senza file in Incassi.
