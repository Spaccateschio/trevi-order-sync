## Da dove arrivano i dati (controllato sulla struttura dei dati)

Liste realizzate — già registrato
- `shopping_lists`: `company_id`, `confirmed_at`, `confirmed_by`, `closed_at`, `created_by`, `status`, `number`.
- Conteggio del passo 1: liste con `confirmed_at` nel periodo. I valori esatti di `status` li verifico come prima azione del lavoro.

Inventari fatti — data registrata, autore della chiusura no
- `inventory_sessions`: `company_id`, `status`, `started_at`, `finished_at`, `created_by`, `purchase_evaluated_at`, `purchase_evaluated_by`.
- Conteggio del passo 1: sessioni con `finished_at` nel periodo.
- Non esiste un campo «chiuso da»: si sa chi ha aperto il conteggio (`created_by`) e chi ha contato ogni riga (`inventory_counts.counted_by`, `counted_at`), non chi ha premuto la chiusura.

Chi ha fatto cosa — in parte registrato
| Azione | Dove | Autore e data | Stato |
| --- | --- | --- | --- |
| Lista confermata / chiusa | `shopping_lists`; `audit_events` azione `shopping_list.closed` | `confirmed_by`, `confirmed_at`; `actor_user_id`, `created_at` | registrato |
| Ordini generati e inviati | `audit_events`: `purchase_order.generated_from_list`, `purchase_order.send`; `purchase_orders.created_by` | `actor_user_id`, `created_at` | registrato |
| Ricezione merce | `goods_receipts`; `audit_events`: `goods_receipt.confirmed`, `purchase_order.received_atomic`, `purchase_order.auto_closed` | `confirmed_by`, `confirmed_at` | registrato |
| Correzione dopo conferma automatica | `goods_receipt_item_corrections` | `corrected_by`, `corrected_by_name` | registrato |
| Modifica di un ordine inviato | `purchase_order_changes` | `changed_by`, `changed_at`, `field`, `old_value`, `new_value` | registrato |
| Rettifiche di magazzino | `inventory_adjustments`, `inventory_movements` | `created_by` | registrato |
| Collaboratori invitati / entrati | `collaborator_invitations` | `invited_by`, `accepted_by`, `revoked_by` | registrato |
| Chiusura inventario (chi) | — | manca | non registrato |
| Cambi di quantità in Lista e Inventario | solo ultimo autore (`inventory_count_drafts.updated_by`, `shopping_list_items.quantity_locked_by`), nessuno storico | — | non registrato |
| Cambio ruoli di un collaboratore | da verificare in `audit_events` | — | non confermato |

`audit_events` ha: `company_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `detail`, `created_at`. Da verificare prima del passo 4: se l'amministratore può già leggerlo per le sue aziende e come trasformare `actor_user_id` nel nome (`profiles`).

Quindi nel passo 1 «Chi ha fatto cosa» resta «In arrivo». Quando lo costruiamo mostrerà solo le righe «registrato»; per le tre mancanti proporrò un passo separato (campo «chiuso da» sull'inventario e storico dei cambi di quantità), solo con il tuo ok.

## Passi successivi (ognuno con il tuo ok)
- Passo 2 — Spese e acquisti: DDT, fatture, prodotti e prezzi di tutte le aziende, con colonna e filtro «Azienda».
- Passo 3 — Liste e inventari: elenco in sola lettura di liste confermate e inventari chiusi, con «Apri in [azienda]».
- Passo 4 — Chi ha fatto cosa e Movimenti: solo dai dati registrati qui sopra.
- Passo 5 — Registrazione delle azioni mancanti (chiusura inventario, cambi di quantità).
- Passo 6 — Vendite, se almeno un'azienda vende.
- Regole nuove, solo descritte: prezzi visibili per azienda e per persona; limite ai luoghi. Oggi non esistono come impostazione (gli importi dipendono dal ruolo): richiedono decisioni tue e un passo dedicato.

## Cosa non tocco
- `activeCompany`, `selectActiveCompany`, `handleCompanyChange`, appartenenze e ruoli: stessa firma e stesso comportamento.
- Le pagine in ambito singolo: Home, Acquisti, B2B, Vendite, Impostazioni identiche.
- Regole di accesso del database, funzioni che scrivono, ordini, giacenze, prezzi, scarichi Danea.
- Trevi Incassi: nessuna chiamata nuova (la rotella «Aggiorna» resta quella di oggi). Nessuna email.
- Nessuna pagina copiata, nessun dato inventato nell'app, nessun codice esistente eliminato: la vecchia bozza con numeri inventati resta nel codice ma senza pulsanti che la aprono.
- Nomi del mockup e dati reali (P.IVA, codici Danea, indirizzi) mai in esempi e test: solo nomi di fantasia, in questa bozza.
