# Prova tramogge: comando luce e suono

## Cosa ho trovato (nessuna logica nuova inventata)

Tramogge attive
- `hoppers`: `id`, `company_id`, `name` (nome tramoggia), `product_id`, `board_code` (T1–T4), `is_active`, `station_id`.
- Articolo collegato: `products.code`, `products.description`, `products.danea_um` (unità), `products.publish_status`.
- Postazione: `hopper_stations` (`id`, `company_id`, `name`, `is_active`).
- Oggi in trevi srl: T1 0250 LIMONI SPAGNA, T2 0206 CIPOLLE ORO IT, T3 0225 AGLIO SPAGNA, T4 0320 KIWI EST CL, tutte a kg, tutte su «Postazione 1».
- Lettura dal browser: solo membri dell'azienda; scrittura solo con `manage_hopper` (controllo amministratore nel database).

Chiave di lettura
- `hopper_read_keys`: solo `key_prefix`, `key_hash`, `key_salt` (SHA-256 con sale), `status` attivo/revocato, `station_id`, `last_used_at`. Nessun accesso dal browser, nessuna policy: la legge solo il server.
- Una sola chiave attiva per postazione. La chiave è legata alla **postazione**, non alla singola tramoggia.
- Verifica in `src/lib/hoppers.server.ts` (`authenticateHopperRequest`): prefisso → hash a tempo costante → stato attivo. Azienda e postazione si ricavano dalla chiave.

Limiti della porta `prossimo-ordine`
- `hopper_read_log` (`bucket`, `minute`, `hits`), solo server, scritto da `hopper_rate_hit` / `hopper_key_touch`.
- 60 richieste al minuto per chiave (contatore `key:<id>`); oltre → 429.
- 10 chiavi sbagliate in 10 minuti per indirizzo (contatore `fail:<indirizzo>`) → 429.
- Oggi la scheda legge `prossimo-ordine` circa ogni 13 secondi (9 letture in 2 minuti).

## Cosa costruisco

1. Pagina «Prova tramogge» (`/tramogge-prova`, pulsante dalla pagina Tramogge)
   - Stessa regola di accesso di Tramogge: amministratore dell'azienda con «Vendo». In pratica solo trevi srl, l'unica con tramogge.
   - Un pulsante grande per ogni tramoggia attiva: codice scheda, nome tramoggia, articolo, icona del frutto (dal nome; icona generica se non riconosciuto).
   - Quantità modificabile (10 in partenza) e unità presa dall'articolo, modificabile.
   - Sotto ogni pulsante: «Ultimo comando inviato: da chi, a che ora».
   - Nessun legame con ordini, postazione scelta, Preparazione o Danea.

2. Clic → una riga in `hopper_test_commands`, scritta da una funzione del database che controlla da sola che chi clicca sia amministratore dell'azienda della tramoggia e che la tramoggia sia attiva. Codice scheda, nome e unità vengono fotografati nella riga.

3. Porta nuova `GET /api/public/tramogge/comando`
   - Stessa chiave Bearer, stessa verifica, 401 senza chiave o con chiave errata/revocata.
   - Risponde `{"comando": null}` oppure `{"comando": {"id","codice_scheda","nome","quantita","unita","durata_ms"}}`: l'ultimo comando non scaduto fra le tramogge della postazione della chiave.
   - Sola lettura: non segna il comando come «eseguito».
   - Contatore richieste **separato** da `prossimo-ordine` (60 al minuto anche qui): un controllo ogni 2 secondi (30/min) non dà 429 e non toglie spazio alle letture dell'ordine.

4. Prove
   - Test delle regole sulla risposta della porta (campi fissi, null quando scaduto).
   - Prova nel database con annullamento finale: amministratore invia, non amministratore rifiutato, altra azienda rifiutata, comando scaduto dopo 15 secondi non restituito, ordini e Preparazione non toccati.
   - Prova a schermo nella bozza con dati di esempio (questa bozza ha dati propri, separati dall'app).
   - La prova con la scheda vera la fai tu dopo aver accettato la bozza e pubblicato.

5. Note: aggiorno `roadmap.md`, `src/components/hoppers/AGENTS.md` e `src/lib/AGENTS.md` (tolgo i riferimenti superati a `hopper_next_order` come funzione della porta, aggiungo le regole del banco di prova).

## Dettagli tecnici

Migrazione additiva `0174_hopper_test_commands` (solo aggiunte)
- Tabella `hopper_test_commands`: `id uuid`, `company_id`, `hopper_id` → `hoppers`, `codice_scheda text`, `nome text`, `quantita numeric (> 0)`, `unita text`, `durata_ms int default 5000` (100–60000), `created_by uuid`, `created_at default now()`, `expires_at default now() + 15 secondi`. Indice su `(hopper_id, created_at desc)`.
- RLS attiva: SELECT solo `is_company_admin(company_id)`; nessun INSERT/UPDATE/DELETE dal browser.
- `send_hopper_test_command(_hopper_id, _quantita, _unita)`: SECURITY DEFINER, `search_path = public`, `auth.uid()` + `is_company_admin`, solo `authenticated`. Nessun `company_id` dal browser.
- `hopper_test_command_for_key(_key_id)`: STABLE, sola lettura, solo `service_role`.
- `hopper_command_touch(_key_id)`: come `hopper_key_touch` ma sul contatore `cmd:<id>`, solo `service_role`.
- Nessuna colonna aggiunta a `purchase_order_items`; nessuna funzione esistente modificata.

Codice
- `src/lib/hoppers.server.ts`: `authenticateHopperRequest` riceve un parametro facoltativo per il contatore; `prossimo-ordine` resta identico.
- `src/lib/hoppers.ts`: `buildHopperCommandResponse` con elenco campi fisso + test.
- `src/routes/api/public/tramogge/comando.ts`, `src/routes/_authenticated/tramogge-prova.tsx`, `src/components/hoppers/hopper-test-panel.tsx`, link in `tramogge.tsx`.
- `.lovable/sql/tests/hopper_test_commands.sql` + `.expected`.

## Rischi

- La porta è di sola lettura: per 15 secondi restituisce lo stesso comando a ogni controllo. Il programma Arduino deve ricordare l'ultimo `id` eseguito, altrimenti luce e suono ripartono più volte.
- Luce e suono diversi per tramoggia li decide il programma della scheda in base a `codice_scheda`: l'Hub manda solo il comando.
- Due clic ravvicinati: vale solo l'ultimo; il precedente può non essere mai eseguito.
- Chi ha la chiave può leggere il comando di prova della postazione (nome e quantità, nessun prezzo o cliente).
- Accettando la bozza la nuova tabella arriva nell'app senza altri passaggi; i dati di esempio della bozza no. La porta risponde sul sito solo dopo la pubblicazione.

## Scelte che ho fatto io (dimmi solo se le vuoi diverse)

- `nome` nel comando = nome della tramoggia (es. «LIMONI ESTERI»); l'articolo si vede sulla pagina.
- «Tramoggia legata alla chiave» = tramogge della postazione della chiave, perché oggi la chiave appartiene alla postazione.
- Accesso: amministratori dell'azienda che possiede le tramogge, senza scrivere «trevi srl» fisso nel codice.
