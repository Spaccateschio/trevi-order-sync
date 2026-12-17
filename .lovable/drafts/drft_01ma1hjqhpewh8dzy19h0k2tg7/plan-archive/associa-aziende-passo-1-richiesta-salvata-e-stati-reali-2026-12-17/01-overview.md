# Associa aziende — Passo 1: richiesta salvata e stati reali

## Obiettivo
In questa bozza, e solo qui: la richiesta di associazione resta salvata e le righe di Clienti mostrano lo stato vero di ogni azienda (In attesa, Confermata, Rifiutata con motivo).

Fuori da questo passo: nessuna email, nessun accesso dato o tolto, nessun utente cancellato, nessuna modifica a Incassi.

## Cosa esiste oggi (verificato nella bozza)

| Cosa | Dove |
| --- | --- |
| Gruppo di aziende | `customer_link_groups` (`id`, `seller_company_id`, `created_by`, `created_at`, `updated_at`) |
| Email del titolare | `customer_link_groups.owner_email` (una per fornitore) |
| Colore del gruppo | `customer_link_groups.color` (p01, p06, p03, p08, p05, p07, p10, p12) |
| Aziende del gruppo | `customer_link_group_members` (`customer_record_id`, `group_id`, `seller_company_id`, `added_by`, `created_at`) |
| Scheda cliente | `customer_records` (`id`, `seller_company_id`, `legal_name`, `vat_number`, `internal_reference`, `email`, `status`) |
| Invito al cliente | `company_invitations` (`customer_record_id`, `email`, `status`, `sent_at`, `decided_at`, `expires_at`, `relation_id`) |
| Collegamento vero | `supplier_customer_relations` (`customer_record_id`, `status`, `seller_enabled`, `buyer_enabled`) |
| Stato «Collegamento» | `linkStatusOf` in `src/lib/relation-link-status.ts`: Non collegato, Invito inviato, In attesa di risposta, Collegato, Sospeso, Collegamento chiuso |
| Comandi attuali | `associate_customer_records`, `unlink_customer_records`, `set_customer_link_group_color` |

Tutto questo resta invariato: inviti, collegamento vero e calcolo di «Collegamento» non vengono toccati.

Oggi nelle righe reali «Vedi risposta», «Correggi email e reinvia» e «Simula risposta del cliente» leggono ancora lo stato di prova in memoria (`company-link-requests-store`), che per le righe reali è vuoto.

## Cosa cambia per chi usa la pagina Clienti
1. «Associa aziende» salva la richiesta: ogni azienda proposta parte «In attesa».
2. La riga mostra il collegamento vero e, accanto, lo stato dell'associazione: «In attesa», «Confermata», «Rifiutata».
3. «Vedi risposta» mostra stato, email del titolare, date e motivo del rifiuto presi dai dati salvati.
4. «Correggi email e reinvia» cambia l'email del titolare per le aziende non confermate e le riporta «In attesa»; l'email vera parte solo al passo 4.
5. «Simula risposta del cliente» sparisce dalla pagina Clienti; resta nella pagina di anteprima.
6. «Scollega aziende» toglie dal gruppo e non tocca accessi né collegamento.

In questo passo il cliente non può ancora rispondere (la sua pagina arriva al passo 2): nell'uso reale gli stati restano «In attesa». Confermata e Rifiutata si vedono con dati d'esempio inventati, aggiunti solo a questa bozza.
