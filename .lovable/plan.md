# Pagina «Analisi» nell'area Piattaforma (sola lettura, super admin)

## Cosa ho trovato (verificato ora su codice e database)

### 1. Super admin e protezione
- Tabella `platform_team_members` (`user_id`, `is_super`, `status`, `perm_aziende`, `perm_utenti`, `perm_registro`, `perm_assistenza`, `perm_impostazioni`). Non è un ruolo aziendale: il super admin non appartiene ad alcuna azienda.
- Funzioni SECURITY DEFINER: `is_platform_admin()` (membro attivo del team), `_is_active_platform_super()` (`is_super` e `status='attivo'`), `platform_permission(_section)`.
- Menu e pagine: `src/components/platform/platform-shell.tsx` e route `src/routes/piattaforma.*.tsx`. Le voci con `superOnly: true` sono visibili solo al super admin.
- Protezione vera: non il menu, ma le funzioni del database. Le tabelle riservate hanno RLS chiusa (es. `platform_usage_events`: policy `false`, nessuna lettura diretta) e si leggono solo da funzioni SECURITY DEFINER che controllano `_is_active_platform_super()` e restituiscono solo aggregati. Ogni consultazione va in `platform_audit_log`.

### 2. Tracciamento d'uso: esiste già
- Pagina `/piattaforma/statistiche` («Statistiche di utilizzo», solo super admin): pagine viste, clic, pagina più aperta, uso da smartphone, andamento, pagine più visitate, elementi più cliccati.
- Tabella `platform_usage_events`: `occurred_at`, `event_type` (`page_view`, `click`, `page_load`, `page_engagement`, `error`), `page_key`, `element_key`, `area`, `device` (`smartphone`/`computer`), `visit_id`, `metric_value`. Scrittura via `record_platform_usage_event`, lettura via `platform_usage_snapshot`.
- Oggi: 1.804 eventi dal 22/11 (858 pagine viste, 713 tempi di caricamento, 186 permanenze, 47 clic).
- Limiti attuali:
  - Volutamente anonimo: nessun utente, azienda o ruolo (regola scritta in `src/lib/AGENTS.md`). Quindi oggi non si può dire «chi» usa cosa, né utenti attivi per azienda.
  - Solo 11 pagine riconosciute (Lista, Ordini clienti, Inventario, Prodotti, Preparazione, Catalogo e 5 della piattaforma).
  - Solo 5 pulsanti tracciati, scritti a mano nel codice (`confirm-quantity`, `confirm-cart`, `add-catalog-product`, `confirm-inventory-count`).
  - Un invio per evento (non a gruppi), nessuna scadenza dei dati.
- `audit_events` registra azioni sui dati (es. `shopping_list.open`), non la navigazione. Le statistiche di Lovable sul sito pubblicato contano le visite ma non sanno l'azienda.

### 3. Dati già presenti per le analisi
- Ordini `purchase_orders`: `company_id` (acquirente), `relation_id` → `supplier_customer_relations.seller_company_id` (venditore), `status`, `origin` (`cliente` / `telefonico_ddt`), `sent_at`, `seen_by_supplier_at`, `delivery_date`, `closed_at`, `cancelled_at`, `send_channel`, `danea_number`. Oggi 67 ordini; 9 senza `relation_id` (fornitori non B2B, solo `supplier_record_id`).
- Righe `purchase_order_items`: `product_id`, `product_name`, `product_code`, `supplier_product_code`, `purchase_quantity` + `purchase_unit_code`, `ordered_quantity` + `unit_code` (equivalente magazzino, può essere NULL), `conversion_factor`, `conversion_mode`, `unit_cost` + `price_unit_code`. Oggi 360 righe, 4 senza prezzo. U.M. presenti: kg 179, pz 55, mazzo 40, cassa 24, vaschetta 16, cs 16, confezione 14, nr 11, pezzo 5.
- Valori reali consegnati: `supplier_delivery_documents.lines` (`code`, `description`, `qty`, `um`, `um_normalized`, `price`, `total`), con `seller_company_id`, `buyer_company_id`, `doc_date`, `consegna_stato`, `consegna_at`.
- Prezzi di listino: `product_prices` (`product_id`, `list_number`, `net_price`, `gross_price`), `danea_price_lists` (`list_number`, `display_name`, `is_active`).
- Prodotti `products`: `category`, `subcategory`, `publish_status`, `b2b_visible`, `origin`, `commercial_availability`.
- Aziende `companies`: `city`, `province`, `country`, `postal_code`, `can_buy`, `can_sell`, `status`, `created_at`. Oggi 9 aziende, 1 sola venditrice.
- Collegamenti `supplier_customer_relations`: `status`, `origin`, `requested_at`, `decided_at`. Utenti: `profiles`, `company_members`, `company_member_roles`. Liste: `shopping_lists` (`status`, `confirmed_at`, `closed_at`; oggi 22 aperte, 29 chiuse, 34 annullate). Inventari: `inventory_sessions`, `inventory_counts`. Danea: `danea_sync_runs` (`mode`, `outcome`, `received_count`, `error_message`, `total_ms`), `danea_auth_failures`, `danea_stations.last_success_at`.

### 4. Regione e nazione
- `companies.province` oggi non è affidabile: valori «RM», «monterotondo», vuoto. `country` è sempre «IT».
- Proposta: tabella di riferimento `geo_province` (`sigla`, `nome`, `regione`, `nazione`) con le 107 province italiane, in sola lettura. L'analisi abbina per sigla; se la sigla manca prova con il CAP (`postal_code`).
- Aziende non abbinate: gruppo «Provincia non indicata», sempre mostrato con il suo conteggio (mai nascosto). Estere: raggruppate per `country`, senza regione.
- Nessuna correzione automatica dei dati delle aziende: la pagina elenca quelle da sistemare.

### 5. Calcoli (nel database, restituiscono solo aggregati)
- Regola valida per tutti: solo ordini inviati (`sent_at` non nullo), esclusi `bozza` e `annullato`.
- Prodotti più venduti: mai sommare U.M. diverse. Classifica per quantità separata per U.M.; classifica unica «in kg» solo per le righe con equivalente certo (`conversion_mode` esatto), con indicata la quota di righe escluse. Classifica per valore = quantità × `unit_cost` solo quando `price_unit_code` coincide con l'U.M. della quantità; altrimenti si usa il `total` della riga DDT.
- Attenzione: per regola del progetto il valore dell'ordine è indicativo; il valore reale nasce dal DDT. La pagina mostra due colonne distinte: «ordinato (indicativo)» e «consegnato (da DDT)».
- Prezzo medio per prodotto: medio ponderato sulla quantità, minimo, massimo, numero di venditori, scarto tra venditori. Confronto tra venditori possibile solo per stesso prodotto e stessa U.M. di prezzo.
- Venditore top: valore consegnato, numero ordini, clienti attivi nel periodo, quota telefonici. Acquirenti top: spesa, numero ordini, giorni tra un ordine e l'altro, fornitori usati.
- Velocità: con i volumi attuali bastano funzioni di lettura con filtri. Tabelle riassuntive giornaliere solo se un domani i tempi lo richiedono.

### 6. Pagina proposta
Filtri in alto: periodo, nazione, regione, provincia, categoria prodotto, venditore, acquirente, canale (B2B / telefonico), dispositivo.

Schede:
- Utilizzo: l'attuale «Statistiche» (pagine e pulsanti più usati) spostata qui.
- Vendite: andamento ordini, prodotti più venduti, venditori top, acquirenti top, valore medio ordine.
- Prezzi: medio, min, max, dispersione.
- Geografia: tabella per regione/provincia.
- Salute: Danea e qualità dei dati.

Idee extra e disponibilità dei dati:

| Analisi | Dati |
|---|---|
| Andamento ordini nel tempo, valore medio ordine | Ci sono |
| Tempo tra invio e «visto dal fornitore» | Ci sono, esclusi i telefonici (orari non reali) |
| Tempo tra invio e consegna, puntualità sulla `delivery_date` | Ci sono, dove esiste il DDT collegato |
| Quota ordini telefonici | Ci sono |
| Ordini annullati (oggi 24 su 67) e motivo | Ci sono |
| Ordini ricevuti in magazzino ogni giorno (obiettivo dell'app) | Ci sono |
| Prodotti in catalogo mai ordinati | Ci sono |
| Liste abbandonate (aperte e ferme da N giorni) | Ci sono |
| Nuove aziende, nuovi collegamenti, tempo di approvazione | Ci sono |
| Salute Danea per venditore (ultimo invio, errori, accessi falliti) | Ci sono |
| Chiusure automatiche e ordini «da controllare» | Ci sono |
| Utenti attivi giornalieri/settimanali, per azienda e ruolo | Serve tracciamento nuovo |
| Pagine e pulsanti più usati su tutta l'app | Serve estendere il tracciamento |
| Ricerche senza risultati | Serve tracciamento nuovo (solo conteggio, senza testo cercato, oppure testo solo se approvato) |

### 7. Riservatezza
- Solo super admin attivo, anche per i membri del team con altri permessi.
- Prezzi solo aggregati. Sotto 3 venditori il dato mostra l'avviso «meno di 3 venditori: non è una media di mercato». Oggi c'è 1 solo venditore, quindi ogni prezzo medio coincide con il suo listino: l'avviso comparirebbe ovunque.
- Stessa soglia per gli acquirenti nelle viste geografiche (una provincia con 1 sola azienda la identifica).
- Nessuna esportazione nella prima versione; ogni apertura registrata in `platform_audit_log`.
- Serve altro: aggiornare l'informativa privacy e le condizioni d'uso (tracciamento d'uso e analisi aggregate dei dati commerciali), e dare alle aziende un modo per conoscere questa pratica.

## Punto da decidere prima di tutto
La richiesta di registrare utente, azienda e ruolo sugli eventi contrasta con la regola attuale (tracciamento solo anonimo). Due strade:
- A. Restare anonimi: aggiungere solo `role` e tipo azienda (compra/vende) all'evento. Niente informativa nuova, ma niente «utenti attivi per azienda».
- B. Registrare `user_id` e `company_id`: analisi complete, ma serve informativa, conservazione 13 mesi con cancellazione automatica e nuova regola in AGENTS.md.

## Fasi
1. Mockup della pagina «Analisi» con dati finti (regola del progetto: prima il mockup), poi tracciamento esteso: tutte le pagine, pulsanti con identificatore stabile `data-track`, invio a gruppi, scadenza 13 mesi; scheda Utilizzo con dati reali.
2. Vendite e prezzi: funzioni aggregate, soglia dei 3 venditori, doppia colonna ordinato/consegnato.
3. Geografia (`geo_province`) e idee extra, salute Danea, qualità dati.

Ogni fase con test delle regole di calcolo e di accesso, senza pubblicare e senza toccare dati delle aziende.

## Domande per Andrea
1. Strada A (anonimo) o B (utente e azienda)?
2. La nuova pagina sostituisce «Statistiche» o le si affianca?
3. Il valore da mostrare come principale: consegnato da DDT o ordinato indicativo?
4. Sotto 3 venditori: solo avviso (come hai scritto) oppure nascondere il prezzo?
5. Ricerche senza risultati: salvare il testo cercato o solo il conteggio?
6. Gli altri membri del team interno potranno mai vederla, o resta solo tua?
7. 3 EMME ROMA SRL (azienda di prova) va esclusa dalle analisi?

## Dettagli tecnici
- Nuove funzioni di sola lettura SECURITY DEFINER con `search_path = public`, `EXECUTE` solo `authenticated`, controllo `_is_active_platform_super()` come prima istruzione; chiamate da server function con `context.supabase`.
- Estensione di `platform_usage_events` solo con colonne aggiunte; `record_platform_usage_event` accetta un gruppo di eventi e ricava ruolo/azienda dal database, mai dal browser.
- Cancellazione oltre 13 mesi con il lavoro programmato già esistente.
- Nessuna modifica a ordini, Danea, Incassi, ricezione, prezzi.
