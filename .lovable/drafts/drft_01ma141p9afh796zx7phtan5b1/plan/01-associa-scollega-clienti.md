# «Associa aziende» e «Scollega aziende» nella pagina Clienti — solo anteprima

Solo lato fornitore, nella vera pagina Clienti. Nessun pulsante esistente viene tolto o cambiato. Niente migrazioni, niente scritture: tutto vive nella pagina aperta e sparisce ricaricando. Il lato cliente («Collega azienda» nella sua app) non viene toccato: è una fase successiva.

## Cosa vedrai

### Barra della selezione (1 o più clienti selezionati)
Dopo «Genera inviti per i selezionati», visibili solo all'amministratore:
- **Associa aziende** — sempre attivo.
- **Scollega aziende** — attivo solo se almeno un selezionato è «Collegato»; altrimenti spento, con la spiegazione al passaggio del mouse o al tocco: «Nessuno dei clienti selezionati è collegato».

### Finestra «Associa aziende»
- Elenco dei clienti selezionati: denominazione, P.IVA, codice Danea. I selezionati sono le aziende: nessun menu per sceglierne altre.
- Un solo campo: **Email del titolare**.
- Frase: «Il titolare riceve un solo invito e, dopo l'accettazione, vede queste aziende sotto un unico accesso. Ogni azienda resta separata (ordini, prezzi, dati)».
- Avviso discreto: «Anteprima: il collegamento reale non è ancora attivo».
- **Conferma** → i selezionati risultano «Collegato». Nessun invito parte davvero.

### Finestra «Scollega aziende»
- Elenco dei soli clienti collegati fra i selezionati; in selezione mista lo dice («2 dei 3 selezionati sono collegati: scollego solo questi»).
- Frase: «Toglie solo il collegamento: nessun cliente e nessun dato viene cancellato», più lo stesso avviso discreto.
- **Scollega** → risultano «Non collegato» e lo restano finché non ricarichi la pagina. Nessuna sovrapposizione, nessun segno «anteprima» nella cella.

### Colonna «Collegamento»
- Una sola azienda collegata: resta «Collegato», come oggi.
- Più aziende collegate alla stessa email: **«Collegato · N ▾»**, cliccabile. Il menu elenca le aziende del gruppo (denominazione e P.IVA) e accanto a ciascuna la voce **Scollega**, che chiede conferma e toglie solo quell'azienda. Se nel gruppo ne resta una, quella torna al semplice «Collegato».
- Stessa cosa nella lista compatta su telefono.
- Stampa, Excel e CSV seguono lo stato mostrato a schermo.

### Menu «Azioni» della riga
«Associa azienda» e «Scollega azienda» (spenta se la riga non è collegata), solo amministratore, con le stesse due finestre su un solo cliente.

## Scelte mie sui dettagli
- Il gruppo è l'email del titolare: associare altri clienti alla stessa email li aggiunge allo stesso gruppo e N cresce. Un cliente associato a una nuova email lascia il gruppo precedente.
- Un cliente già «Collegato» per davvero conta come un'azienda collegata da sola: mostra «Collegato» e si può scollegare nell'anteprima.
- Il menu del gruppo elenca aziende; i locali compariranno quando esisteranno nei dati veri.
- La voce «Invita» del menu Azioni continua a seguire lo stato vero: è un comando reale e non deve proporre un invito a un cliente realmente collegato solo perché l'anteprima lo mostra scollegato.
- Email obbligatoria e in formato valido per abilitare Conferma.

## Dettagli tecnici

File toccati (nessun altro):

- `src/lib/sites-preview.ts` — regole pure aggiunte accanto a `linkedCompanyIds`:
  - `CustomerLinkState = Record<string, { linked: boolean; ownerEmail: string | null }>` (solo le righe cambiate nell'anteprima);
  - `isLinked(id, realLinked, state)`;
  - `canUnlink(selectedIds, isLinked)` e `unlinkableIds(selectedIds, isLinked)`;
  - `associate(state, ids, email)` e `unlink(state, ids)`, senza mutazioni;
  - `linkGroup(id, state)`: gli id collegati alla stessa email (email normalizzata in minuscolo);
  - `linkLabel(...)`: «Non collegato», «Collegato» oppure «Collegato · N».
- `src/lib/sites-preview.test.ts` — test: Scollega spento senza collegati e con selezione vuota; acceso con almeno un collegato; selezione mista scollega solo i collegati; tre aziende sulla stessa email → «Collegato · 3» e gruppo di tre; scollegare una azienda dal gruppo → le altre «Collegato · 2», poi una sola → «Collegato»; associa poi scollega → «Non collegato»; scollegare un collegato vero → «Non collegato».
- `src/components/companies/customer-link-preview-dialogs.tsx` (nuovo) — finestre «Associa», «Scollega» e conferma della singola azienda, con componenti shadcn e lo stesso linguaggio di «Collega azienda» in `sites-preview.tsx`. Nessun accesso ai dati.
- `src/components/companies/customer-records-panel.tsx` — solo aggiunte: stato locale dell'anteprima; `rowInfo` espone anche lo stato mostrato; `LinkCell` e la riga compatta usano l'etichetta nuova e, con N>1, un `DropdownMenu`; esportazioni sull'etichetta mostrata; due pulsanti in coda alla barra (Scollega dentro `Tooltip` con contenitore, per funzionare da spento); due voci in `RowActions`. `relation-link-status.ts`, `use-identity` e la pagina Collegamenti restano invariati.
- `roadmap.md` — riga sotto «17/12 — Locali e più aziende».

## Verifica
- `bun test src/lib/sites-preview.test.ts`.
- Prova nella bozza con l'accesso di esempio a 1280×1800 e 390×844: 1 e 3 selezionati, Scollega spento con spiegazione, associa con email, «Collegato · 3 ▾» con elenco, scollega una sola azienda dal menu, selezione mista, stesse azioni dal menu Azioni, export coerente con lo schermo, pulsanti esistenti invariati, nessuna richiesta di scrittura in rete, nessuno scorrimento laterale su telefono.
- Alla fine: file e righe modificati.
