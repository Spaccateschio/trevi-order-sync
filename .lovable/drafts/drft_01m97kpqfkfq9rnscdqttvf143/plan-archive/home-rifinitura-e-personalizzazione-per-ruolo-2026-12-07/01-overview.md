# Home: rifinitura e personalizzazione per ruolo

Tutto resta in questa bozza, niente pubblicazione. Nessuna modifica a ordini, DDT, abbinamenti, preparazioni, Arduino: solo letture nuove, una tabella nuova per le preferenze e la schermata.

## Prima cosa da sapere

In questa bozza la Home vera ha ancora gli 8 riquadri piccoli. «Situazione operativa» raggruppata, barra delle consegne e «Tutto in ordine» esistono solo nell'anteprima «Migliorata» (`/home-anteprima`, dati finti). Uso quella come base e la collego ai dati veri; colori blu e ocra invariati.

## 5) I 156 DDT «da abbinare»: verifica fatta (sola lettura)

| Fascia | DDT |
|---|---|
| Ultimi 7 giorni (30/11 – 03/12) | 156 |
| Da 8 a 30 giorni | 0 |
| Oltre 30 giorni | 0 |

- Tutti di Trevi, 64 clienti diversi, nessuno con un cliente collegato all'app.
- Non sono documenti storici e non sono anomalie: sono i DDT normali dei clienti che non ordinano dall'app (i DDT arrivano in app dal 19/11). Senza intervento il numero cresce ogni giorno.
- Proposta, senza toccare abbinamenti né documenti: nell'avviso distinguo
  - urgenti: richieste di modifica in attesa, ordini da controllare, DDT senza ordine di clienti collegati all'app (oggi 0);
  - informativi: DDT di clienti non collegati (oggi 156), mostrati in grigio con il loro elenco.
  - Senza urgenti: indicatore verde «Tutto in ordine», con la riga informativa sotto.

## Da dove arriva ogni dato

| Blocco | Fonte e campi | Oggi esiste? |
|---|---|---|
| Fatturato (Oggi/Ieri/Settimana/Mese) | `hub_contab_documenti`: `tipo='D'`, `data`, `totale`, `annullato=false`, `seller_company_id` | Sì, DDT dal 31/10. Settimana = da lunedì, Mese = dal giorno 1 |
| Incassato (stessi periodi) | `hub_contab_pagamenti`: `data`, `importo`, `seller_company_id` | Sì, pagamenti dal 31/10 |
| Più venduto e primi 10 | `supplier_delivery_documents.lines` (`code`, `description`, `qty`, `um`/`um_normalized`, `total` o `qty`×`price`), `doc_type='ddt'`, `doc_date` | Sì, oggi i primi 5. Solo DDT arrivati in app (dal 19/11): lo scrivo nel riquadro |
| Ordini da preparare / in lavorazione / pronti | `_order_preparation_stage` su `purchase_orders`; `order_preparations.ready_at` | Sì, invariato |
| Consegne di oggi, effettuate, rimaste | `hub_contab_documenti` (`documento_id`, `numero`, `customer_code`) unito a `supplier_delivery_documents` (`external_id`, `consegna_stato`, `consegna_at`, `in_carico_at`); cliente da `customer_records.legal_name` via `internal_reference` | Sì; «rimaste» è un conteggio nuovo sugli stessi dati |
| Lista della spesa: articoli da acquistare | `shopping_lists` (lista aperta dell'azienda: `status`, `closed_at`) e `shopping_list_items` (`decided_quantity` > 0, `excluded_at` vuoto) | Dato presente; conteggio nuovo. Senza lista aperta resta il testo attuale |
| Tramogge: collegate / libere / occupate / offline | `hopper_stations` (`is_active`), `hopper_station_sessions` (`member_id`, `last_seen_at` entro 2 minuti = occupata), `hopper_read_keys.last_used_at` (collegata/offline, stessa soglia della pagina Tramogge) | Sì, stesse regole di `hopper_stations_overview` |
| Attenzione | `supplier_delivery_documents` (+ `buyer_company_id` per urgente/informativo), `purchase_order_change_requests.status='in_attesa'`, `purchase_order_auto_close_issues.resolved_at` | Sì |
| Cassa | Nessuna tabella contiene il denaro in cassa (`hub_contab_saldi` sono saldi clienti) | No: pulsante «In arrivo» |
| Ruoli | `company_member_roles.role`: amministratore, operatore, trasportatore | Sì. «Magazziniere» non esiste come ruolo: vale come operatore |
| Compra / vende | `companies.can_sell` e capacità già lette dall'app | Sì |

Criterio del «Più venduto»: classifica separata per unità di misura (kg, pz, colli…), ordinata per quantità; nessuna somma tra unità diverse. Nome intero su più righe, periodo scritto accanto (segue il selettore Oggi/Ieri/Settimana/Mese). Il valore in euro compare solo a chi può vedere gli importi.

## Chi vede cosa (regola unica nel database)

| Blocco | Amministratore | Operatore | Trasportatore |
|---|---|---|---|
| Andamento economico | sì | sì (regola importi attuale) | no |
| Situazione operativa (ordini) | sì | sì | no |
| Consegne | sì | no | sì, senza importi |
| Più venduto | sì | sì (euro solo con permesso importi) | no |
| Tramogge, Preparazione, Lista spesa | sì | sì | no |
| Attenzione | sì | sì | no |
| Cassa (in arrivo) | sì | no | no |

Chi ha più ruoli vede la somma. Per chi non ha accesso, i dati non escono dal database.

## Punti che ti segnalo

1. Operatore e importi: oggi `can_see_amounts` vale per amministratore e operatore, quindi l'operatore vedrebbe fatturato e incassato. Lo lascio così; se li vuoi solo per l'amministratore, dimmelo ed è una riga.
2. Attenzione per il trasportatore: oggi la vedono tutti; con la tabella sopra il solo trasportatore non la vede più.
3. Consegne «mie»: nei dati non c'è l'assegnazione di un DDT a un autista. Le consegne sono dell'intera azienda; i DDT senza stato da Trevi Incassi contano tra le rimaste. Resta in arrivo.
4. Permesso «vede la cassa»: non esiste ancora; per ora solo amministratore.
5. Home senza scorrimento: garantita su computer e tablet; su cellulare con tutte le sezioni accese potrebbe non entrare tutto. In quel caso le sezioni secondarie si richiudono su una riga e si accendono da «Personalizza Home».
6. Dati di prova: la bozza parte vuota; aggiungo dati di esempio inventati, validi solo qui.

## Lavori

1. Grafica: via cerchi decorativi e sfondi sfumati, bordi e ombre più leggeri, testi secondari più scuri, numeri ed etichette più grandi. Controllo a 390, 820 e 1280 px.
2. Andamento economico separato dall'operativo, con selettore di periodo.
3. Più venduto con dettaglio primi 10.
4. «Le tue attività» con i numeri veri al posto delle descrizioni.
5. Attenzione urgente/informativa e «Tutto in ordine».
6. Pulsante Cassa «In arrivo».
7. Blocchi per ruolo.
8. «Personalizza Home» dall'icona a quattro quadratini: indicatori, sezioni mostra/nascondi, ordine, ripristino. Predefiniti diversi per chi compra, chi vende, entrambi.
9. Prestazioni: una lettura per l'essenziale, una seconda per i blocchi secondari, elenchi solo al tocco; segnaposto grigio durante il caricamento e «—» se il dato manca, mai «0».
10. `/home-anteprima`: confronto Attuale / Migliorata con dati veri; i comandi di confronto restano solo lì.

## Resta «in arrivo»

Cassa e permesso «vede la cassa»; consegne del singolo trasportatore; abbinamento a mano dei DDT (già in elenco a parte).

## Dettagli tecnici

Una migrazione additiva; raggiunge l'app solo accettando la bozza.

- `home_visible_blocks(_company_id) RETURNS text[]`: unica regola dei blocchi per ruolo, azienda verificata su `auth.uid()`; richiama `can_see_amounts`, include `cash` solo per amministratore. Punto unico per future regole per persona.
- `home_day_summary`: aggiunge `blocks`, `deliveriesRemaining`, avvisi divisi in urgenti/informativi; i campi dei blocchi non visibili escono NULL. Nomi esistenti invariati.
- Nuova `home_secondary(_member_id, _period)`: fatturato/incassato del periodo (NULL senza `can_see_amounts`), più venduto per U.M., articoli da acquistare, stato tramogge. `_period` solo `oggi|ieri|settimana|mese`.
- `home_day_detail`: NULL per pannelli non visibili; `topProducts` a 10 con periodo e raggruppamento per U.M.; nuovo pannello `deliveriesRemaining`.
- Nuova tabella `user_home_preferences` (`user_id`, `company_id`, `layout jsonb`, unico per utente+azienda); GRANT a `authenticated`; RLS: ognuno legge e scrive solo la propria riga e solo nell'azienda di cui è membro attivo. Scrittura tramite `save_home_preferences(_member_id, _layout)` che scarta ogni blocco fuori da `home_visible_blocks`; anche in lettura i blocchi non permessi vengono ignorati dal database.
- Tutte le funzioni SECURITY DEFINER con `search_path = public`, EXECUTE solo `authenticated`/`service_role`.

File previsti: `src/components/navigation/dashboard-grid.tsx`, `home-day-summary.tsx`, nuovo `home-customize.tsx`; `src/lib/home-day-summary.ts`, `home-day-detail.ts`, nuovo `home-layout.ts` con test; `src/routes/_authenticated/home-anteprima.tsx`; `src/styles.css` (solo token); `.lovable/sql/tests/home_amounts.sql` aggiornato e nuovo `home_blocks.sql` (amministratore, operatore, solo trasportatore, ruoli sommati, estraneo, blocco non permesso rifiutato nelle preferenze); `db/seed.sql`; `src/lib/AGENTS.md`.

Verifica: test del database in transazione annullata, Vitest, controllo a schermo con i tre ruoli su cellulare, tablet e computer, solo nella bozza.
