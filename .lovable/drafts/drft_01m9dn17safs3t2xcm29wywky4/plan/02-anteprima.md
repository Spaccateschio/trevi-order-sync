## Cosa costruisco adesso (solo anteprima, dati finti)

Pannello e Registro veri restano come sono finché non dai l'ok. Le anteprime stanno dentro l'area piattaforma, con lo stesso menu, e si aprono da una voce «Anteprime» visibile solo al super amministratore.

### Pannello (anteprima)
- I tre numeri restano: Aziende, Utenti, Ordini oggi.
- «Ordini oggi» apre un elenco di sola lettura «Ordini di oggi» (numero, azienda che compra, fornitore, ora), non più il registro. È una pagina nuova: in anteprima con ordini finti.
- Al posto di «Eventi recenti», il blocco «Da fare adesso» con quattro voci, ciascuna con numero, una riga di spiegazione e il collegamento alla sua pagina:
  - Richieste di vendita in attesa → Richieste Vendo
  - Richieste di assistenza aperte → Assistenza
  - Problemi di sincronizzazione → dettaglio sincronizzazione (anteprima)
  - Avvisi da gestire → elenco avvisi (anteprima)
- Le voci a zero non compaiono; se sono tutte a zero: «Tutto in ordine». Un interruttore dell'anteprima permette di vedere entrambi i casi.
- Nessun collegamento al registro dal Pannello: il registro vive solo in Controllo.

### Controllo → Registro (anteprima)
- Ogni riga è una frase in italiano con data e ora, per esempio:
  - «Marco Rossi ha aggiunto Luca Bianchi al team»
  - «Marco Rossi ha modificato i permessi di Luca Bianchi»
  - «Marco Rossi ha disattivato Luca Bianchi dal team»
  - «Luca Bianchi è stato riattivato nel team su richiesta del titolare»
  - «Richiesta di vendita approvata a Bar Aurora»
  - «Richiesta di vendita rifiutata a Bar Aurora» con il motivo sotto, apribile
- Filtro per tipo («Team», «Richieste di vendita», «Altro») e ricerca nel testo.
- Il nome tecnico resta consultabile aprendo la riga, per chi deve fare verifiche.
- Stile delle ultime pagine: righe essenziali, dettagli chiusi e apribili, niente JSON a vista.

### Tabella di traduzione unica
- Un solo file con una riga per ogni coppia sezione + azione: tipo, frase, quali dati usa (chi ha agito, persona, azienda, motivo).
- Copre le sei azioni esistenti: le cinque del codice più `riattiva_membro`.
- Azione non tradotta: mostra il nome tecnico reso leggibile («sell_request.expired» → «Sell request expired · aziende»), mai una riga vuota. Persona o azienda non trovata: «una persona» / «un'azienda», mai vuoto.
- Nessun significato inventato: per `riattiva_membro` la frase dice solo ciò che risulta dal nome e dai campi.

## Dopo il tuo ok (non in questo lavoro)
- Pannello e Registro veri sostituiti dalle anteprime approvate; il registro si legge con una nuova lettura che aggiunge i nomi (persone da `profiles`, aziende da `companies`), sempre in sola lettura.
- «Da fare adesso» vero: richieste di vendita e sincronizzazione Danea subito; avvisi e assistenza solo quando esisteranno le loro tabelle (da approvare a parte).
- Pagina vera degli ordini di oggi: da decidere cosa mostrare, perché sono dati delle aziende clienti.

## Dettagli tecnici
- Nuovi file: `src/lib/platform-audit-labels.ts` (tabella e funzione pura `describeAuditEvent`, riusata poi dalla parte vera) con test; `src/components/platform/platform-control-demo-data.ts` (dati finti); `platform-dashboard-mockup.tsx` e `platform-audit-mockup.tsx`; rotte `piattaforma.pannello-anteprima.tsx`, `piattaforma.registro-anteprima.tsx`, `piattaforma.ordini-anteprima.tsx`.
- File toccati: `platform-shell.tsx` (voce «Anteprime»), `src/components/platform/AGENTS.md`, `roadmap.md`.
- Non toccati: `piattaforma.index.tsx`, `piattaforma.registro.tsx`, `platform.functions.ts`, database, `platform_audit_log`.
- Test: una prova per ogni azione tradotta, una per l'azione sconosciuta, una per nomi mancanti, una per «Tutto in ordine».
- Verifica a 390 e 1280 px con accesso simulato; nessuna pubblicazione.

## Da confermare
- «Ordini oggi»: va bene un elenco di sola lettura degli ordini del giorno come destinazione?
- Per `disattiva_membro` registrata anche senza effetto: lasciare così per ora e segnalarlo soltanto?
