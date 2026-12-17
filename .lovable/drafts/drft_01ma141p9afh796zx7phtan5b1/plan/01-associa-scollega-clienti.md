# «Associa aziende» e «Scollega aziende» nella pagina Clienti — solo anteprima

## Cosa vedrai
Nella vera pagina Clienti, senza togliere o cambiare nessun pulsante esistente:

1. **Barra della selezione multipla** (con 1 o più clienti selezionati), dopo «Genera inviti per i selezionati»:
   - **Associa aziende**: sempre attivo.
   - **Scollega aziende**: attivo solo se tra i selezionati c'è almeno un cliente «Collegato»; altrimenti spento, con la spiegazione al passaggio del mouse (e al tocco su telefono): «Nessuno dei clienti selezionati è collegato».
2. **Finestra «Associa aziende»**: elenco dei selezionati (denominazione, P.IVA, codice Danea), scelta fra «Azienda dell'Hub» (menu a tendina) e «Email» (campo), la riga «Più P.IVA possono essere collegate alla stessa email», pulsante **Conferma**. Dopo la conferma la colonna Collegamento mostra «Collegato · nome azienda» (o l'email).
3. **Finestra «Scollega aziende»**: elenco dei soli clienti collegati fra i selezionati, la frase «Toglie solo il collegamento: nessun cliente e nessun dato viene cancellato», pulsante **Scollega**. Dopo la conferma tornano «Non collegato». In una selezione mista i non collegati vengono ignorati e la finestra lo dice («2 di 3 selezionati sono collegati»).
4. **Menu «Azioni» della singola riga**: «Associa azienda» e «Scollega azienda» (la seconda spenta se la riga non è collegata), che aprono le stesse due finestre con un solo cliente.
5. **Avviso discreto** in entrambe le finestre e accanto ai due pulsanti: «Anteprima: il collegamento reale non è ancora attivo».

Tutto resta nella pagina aperta: ricaricando, la colonna torna allo stato vero.

## Punto da segnalare prima di costruire
La colonna «Collegamento» oggi mostra un dato **vero**: il rapporto fra te e il cliente nato da un invito accettato (Non collegato / Invito inviato / In attesa di risposta / Collegato / Sospeso / Collegamento chiuso). «Associa aziende» è un'altra cosa: più partite IVA sotto la stessa email. Per non confondere le due cose, le mie scelte sono:

- La simulazione si **sovrappone** al valore vero solo sullo schermo e la cella porta il segno «anteprima» (es. «Collegato · ALDER SRL · anteprima»). Il rapporto vero, gli inviti e i permessi non vengono toccati né letti in modo diverso.
- «Scollega» su un cliente realmente collegato lo mostra «Non collegato · anteprima» solo sullo schermo: **il rapporto vero resta attivo**, e la finestra lo scrive.
- **Stampa, Excel e CSV** continuano a riportare lo stato vero, mai quello simulato.
- La voce «Invita» del menu Azioni continua a seguire lo stato vero.
- Nel menu «Azienda dell'Hub» metto le tre aziende d'esempio già usate nell'anteprima Locali (ALDER SRL, RIPOSATI GIOVANNI SAS, RIPOSATI GIOVANNI SRL), non l'elenco vero delle aziende: la regola attuale dell'Hub è che le aziende non si cercano liberamente, i collegamenti nascono solo da invito.
- Come nell'anteprima Locali, nella versione reale il collegamento varrà solo dopo la conferma dell'azienda; qui, come hai chiesto, passa subito a «Collegato».
- I due pulsanti sono visibili solo all'amministratore dell'azienda, come «Genera inviti».

Se preferisci una colonna separata «Gruppo» invece della sovrapposizione su «Collegamento», dimmelo prima dell'approvazione.

## Dettagli tecnici

File toccati (nessun altro):

- `src/lib/sites-preview.ts` — aggiunta di regole pure, accanto a `linkedCompanyIds`:
  - tipo `CustomerLinkPreview = { target: string } | "scollegato"` e mappa per id cliente;
  - `effectiveLinked(realKey, override)`: collegato se la simulazione dice collegato, non collegato se dice scollegato, altrimenti `realKey === "attivo"`;
  - `unlinkableIds(selected, isLinked)`: i soli selezionati collegati;
  - `canUnlink(selected, isLinked)`: vero con almeno un collegato;
  - `applyAssociate` / `applyUnlink`: restituiscono la nuova mappa senza mutare.
- `src/lib/sites-preview.test.ts` — nuovi test: nessun collegato → Scollega spento; tutti collegati → acceso; selezione mista → acceso e scollega solo i collegati; associare poi scollegare torna «Non collegato»; scollegare un collegato vero lo mostra non collegato senza cambiare lo stato vero in ingresso; selezione vuota → spento.
- `src/components/companies/customer-link-preview-dialogs.tsx` (nuovo) — le due finestre shadcn (`Dialog`, `RadioGroup`/`Select`, `Input`, `Badge` «Anteprima»), stesso linguaggio e stile di «Collega azienda» in `sites-preview.tsx`; riceve i clienti e richiama `onConfirm`. Nessuna importazione del client dati.
- `src/components/companies/customer-records-panel.tsx` — solo aggiunte:
  - stato `linkPreview` (mappa) e `associateFor` / `unlinkFor` (elenco clienti della finestra aperta);
  - `LinkCell` e la cella compatta su telefono mostrano la sovrapposizione con il segno «anteprima»; `rowInfo`, esportazioni e «Invita» restano sul dato vero;
  - due pulsanti in coda alla barra della selezione, «Scollega» dentro `Tooltip` con `span` contenitore per funzionare anche da spento;
  - due voci nel menu `RowActions` dopo gli inviti, prima del separatore.
- `roadmap.md` — riga sotto «17/12 — Locali e più aziende».

Esclusi esplicitamente: migrazioni, RPC, chiamate di scrittura, `use-identity`, `relation-link-status.ts`, pagina Collegamenti, pubblicazione.

## Verifica
- Test delle regole con `bun test src/lib/sites-preview.test.ts`.
- Prova nella bozza con l'accesso di esempio, a 1280×1800 e 390×844: selezione di 1 e di 3 clienti, Scollega spento con spiegazione, associa con azienda e con email, colonna aggiornata, selezione mista, scollega, stesse azioni dal menu Azioni, pulsanti esistenti invariati, nessuna richiesta di scrittura in rete durante le azioni, nessuno scorrimento laterale su telefono.
- Alla fine: elenco di file e righe modificati.
