# Dettagli tecnici

## Stato verificato oggi
- App (main, commit fdb2394c): tabelle `customer_link_requests`, `customer_link_request_items`, `customer_link_access_secrets`; funzioni `request_customer_link`, `decide_customer_link`, `customer_link_inbox`, `unlink_customer_link`, `reserve_customer_link_email`, `finish_customer_link_email`; riquadro `customer-link-inbox.tsx` dentro `home-dashboard.tsx`, presente anche nel sito pubblicato.
- Dati reali: 1 richiesta, 3 aziende `in_attesa`, `email_state = inviata`.
- Bozza: migrazione `0183_customer_link_request_states` (colonne di stato su `customer_link_group_members`, `correct_customer_link_request`). Stesso numero 0183 e modello diverso da main: non accettabile.

## Passo A
- Lettura di `drizzle/migrations/0183_*` e `0184_*` di main e di `customer-link.functions.ts` con `git show origin/main:…`.
- Letture dei dati con query di sola lettura; nessuna chiamata che scrive, nessuna email.
- Risultato: tabella regola → funzione → esito, con righe di codice.

## Passo B
- Nessuna azione dell'assistente nell'app: solo letture dopo ogni passaggio di Andrea (`customer_link_requests`, `customer_link_request_items`, `notifications`, `company_members`, `supplier_customer_relations`) limitate all'azienda di prova.

## Passo C
- Solo modifiche additive, in una bozza nuova da main; test con ruoli reali e dati d'esempio inventati.

## Questa bozza
- Resta aperta ma inutilizzata; si può eliminare dalla chat principale del progetto.
