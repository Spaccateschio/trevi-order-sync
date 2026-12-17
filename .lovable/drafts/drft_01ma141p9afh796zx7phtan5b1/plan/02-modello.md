## Modello proposto (un solo modello per A e B)

```text
Gruppo (facoltativo)      es. «Locali di Mario»
  └─ Azienda (P.IVA)      Albergo Trevi S.R.L.        ← come oggi
       └─ Locale          AL MANTHIA · Via dei Giardini 35/B
            ├─ Inventario e giacenza propri
            ├─ Lista della Spesa propria
            └─ Ordini propri → Danea con quell'indirizzo
```

- Caso A: un'azienda, più locali. Caso B: più aziende nello stesso gruppo, ognuna con almeno un locale. Nell'app sono sempre schede: una per locale, raggruppate per azienda, più «Riepilogo» per l'amministratore.
- Un'azienda con un solo locale non vede nessuna scheda: tutto resta com'è oggi.
- Ordini mai uniti: la lista è di un locale, quindi ogni ordine nasce con un solo locale e un solo indirizzo.

### Scelte secondarie che ho deciso io
1. Il locale è una **tabella nuova**, non le zone di magazzino: le zone (`inventory_locations`) restano «dove sta la merce» dentro il locale.
2. La giacenza per locale si ricava dalla zona (`stock_lots.location_id` → zona → locale): nessuna colonna nuova sulla giacenza, storico intatto.
3. Collaboratore senza locali assegnati = non vede nulla di operativo; amministratore e titolare vedono sempre tutti i locali.
4. Il gruppo è solo una comodità per vedere insieme più aziende: non dà permessi. Gli accessi restano per azienda e per locale.
5. I locali di un cliente di Trevi vengono **proposti** dalle destinazioni di Incassi (nome + indirizzo) e l'amministratore li conferma e li rinomina; mai creati da soli.
6. Niente trasferimenti di merce tra locali in questa fase.
7. Ordini già inviati o già scaricati da Danea restano senza locale e non vengono toccati.

### Migrazioni (tutte additive, nessuna colonna tolta o resa obbligatoria)
- Nuova `company_sites`: `company_id`, `name`, `address_id` → `addresses`, `is_default`, `status`, `incassi_luogo_id` (testo, facoltativo).
- Nuova `company_member_sites`: `member_id`, `site_id`.
- Nuove `company_groups` e `company_group_companies` (`group_id`, `company_id`).
- Colonna facoltativa `site_id` su: `inventory_locations`, `inventory_sessions`, `shopping_lists`, `purchase_orders`, acquisti diretti.
- Colonna facoltativa `buyer_site_id` su `customer_destinations` (già esistente e vuota): è il ponte fornitore → destinazione Danea, con `danea_reference` e `separate_documents` già presenti.
- Funzioni: `can_access_site`, `manage_company_site`, `manage_member_sites`; RLS su ogni tabella nuova. Poi `site_id` nei controlli di inventario, lista, generazione ordini e carico merce.
- Indici «una sola aperta» da rifare per locale: `inventory_sessions_open_general_key` e la regola di una sola lista aperta per azienda.

### File toccati (fase reale)
- Inventario: `acquisti.inventario.tsx`, `src/components/inventory/*`, `inventory.functions.ts`, `inventory-count.functions.ts`.
- Lista e ordini: `acquisti.lista-spesa.tsx`, `src/components/shopping/*` (`generate-orders-dialog.tsx`, `supplier-orders-dialog.tsx`), `purchase.functions.ts`.
- Carico merce: `src/components/purchase/*`.
- Accessi: `use-identity.ts`, `app-shell.tsx`, `collaborators.ts`, pannello Collaboratori, `role-access-freeze.test.ts`.
- Fornitore: `received-orders-panel.tsx`, `destination-manager.tsx`, Preparazione.
- Danea: `danea_orders_export_candidates`, `danea-orders-xml.ts` (campi `Delivery…` solo al primo scarico; `danea-orders-xml.legacy.ts` invariato).
- Documenti e saldo: riepilogo per locale già presente (`contabilita-view.ts`).

### Rischi
- **Danea**: se Easyfatt non riconosce l'indirizzo importato come destinazione dell'anagrafica, la fattura per destinazione non funziona. Da provare prima di tutto.
- **Storico**: inventari, giacenze e ordini fatti finora non hanno locale; vanno attribuiti al locale principale solo con la tua conferma.
- **Giacenza**: dividere un magazzino unico tra locali richiede un conteggio iniziale per locale.
- **Accessi**: ogni lettura va filtrata anche nel database; è la parte più lunga e tocca molte funzioni.
- **Più aziende per utente**: previsto ma mai usato con dati veri; va collaudato su 3 EMME.
- **Nomi uguali**: Incassi ha locali con lo stesso nome; servono nomi scelti da te.
- **Numerazione Danea e riscarichi**: restano invariati; un ordine per locale significa più documenti Danea per cliente nello stesso giorno.
- Regole già decise e non rispettate dal codice sui giorni di consegna (giorno mensile esclusivo, blocco date non servite): il lavoro sui locali le tocca da vicino, dimmi se correggerle insieme o lasciarle.

### Fasi
1. **Anteprima con dati finti** (unica cosa che farei ora, dopo il tuo sì): estendo `/acquisti/locali-anteprima` con gruppo → aziende → locali, schede per locale, «Riepilogo», assegnazione collaboratori ai locali ed esempio del documento Danea diviso per indirizzo. Nessun dato vero, nessuna migrazione.
2. Prova Danea con un file di esempio su un cliente di prova.
3. Solo dopo il tuo «collega»: tabelle e locali, poi inventario e lista, poi ordini e carico, poi accessi, poi Danea. Una parte alla volta, collaudo su 3 EMME.

### Cosa serve da te
1. Da Danea: esporta un ordine cliente che abbia una destinazione diversa dalla sede (Utilità → Esporta documenti Easyfatt-Xml) e mandami il file: così vedo i campi esatti che usa.
2. I nomi che vuoi per i locali di Albergo Trevi e Fratelli Ciccazzo.
3. Per il caso B: quali aziende sono dello stesso proprietario.
4. Se ogni locale deve avere fatture separate o solo DDT separati.
5. Se un collaboratore può vedere i prezzi del proprio locale.
