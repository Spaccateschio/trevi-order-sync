## Proposta

Nessuna modifica al database e nessuna scrittura: cambia solo il modo in cui le pagine leggono e mostrano dati già registrati. Ordini, date e stati salvati restano identici.

### Passo 0 — Verifica sui dati reali (sola lettura)
Contare gli ordini telefonici in cui A manca e B esiste, e quelli con più DDT collegati con ore diverse. Serve a sapere quanti ordini cambiano aspetto prima di toccare le pagine. Ti riporto i numeri prima di proseguire.

### Passo 1 — Una sola regola per le date degli ordini telefonici
- Una funzione unica raccoglie i dati dei quattro passaggi (date e stato) e la usano elenco cliente, dettaglio cliente e «Ordini clienti» del fornitore. Nessuna pagina sceglie più le sorgenti per conto suo.
- L'elenco del cliente legge anche il DDT d'origine (la stessa lettura già usata dal dettaglio e da «Ordini clienti»), così ha le stesse sorgenti del dettaglio.
- Se la lettura dell'avanzamento fallisce, l'elenco non ricade più in silenzio sull'ora di creazione.

### Due scelte che spettano a te

**Scelta 1 — quale ora di preparazione tenere quando A e B esistono entrambe e sono diverse**
- Proposta: prima **B (DDT d'origine)**, poi A. L'ordine telefonico nasce da quel documento e la sua ora non cambia se in seguito viene collegato un altro DDT.
- Alternativa: prima A, poi B (è l'ordine usato oggi dal dettaglio).

**Scelta 2 — cosa mostrare quando nessun DDT ha l'ora di preparazione**
- Proposta: passaggio acceso **senza ora**. L'ora di creazione dell'ordine (C) dice quando è stato registrato, non quando è stato preparato.
- Alternativa: mostrare C come oggi, uguale in tutte le pagine.

I passaggi 2, 3 e 4 hanno una sola sorgente e non richiedono scelte.

### Passo 2 — Invito a riprovare al posto della scheda sbagliata
- In «Preparazione», se lo stato non arriva o non è riconosciuto, l'ordine non viene messo in nessuna delle tre schede: compare in un riquadro a parte «Stato non aggiornato» con il comando «Riprova», che rilegge i dati.
- Finché lo stato manca, aprire l'ordine non lo prende in carico.
- I conteggi delle tre schede contano solo ordini con stato certo.
- In «Ordini clienti», al posto dell'etichetta che sparisce: «Stato non disponibile» con «Riprova».

### Fuori da questo intervento
- Regola del database, Tramogge, lampadina, scarico Danea, barra a sette passaggi degli ordini normali: invariati.
- La differenza di pochi secondi tra le due pagine dovuta ai tempi di aggiornamento.
- Nessuna pubblicazione.

## Dettagli tecnici

- `phone-order-presentation.ts`: nuova funzione pura `phoneOrderFacts({ status, progress, document, orderCreatedAt, contested })` che restituisce i dati per `phoneOrderTimeline`; la precedenza delle sorgenti vive solo lì. `phoneOrderTimeline` resta a quattro passaggi.
- `purchase-orders-panel.tsx` riga 245, `purchase-order-detail.tsx` riga 311, `received-order-presentation.ts` riga 18: chiamano tutte `phoneOrderFacts`. L'elenco cliente aggiunge `usePhoneOrderDocuments` per i soli ordini con `origin = 'telefonico_ddt'`; «Ordini clienti» passa i `phoneDocs` che legge già (riga 243).
- `preparation.ts`: `preparationStage` restituisce `null` quando `stage` non è riconosciuto, senza ricostruzione; `preparationTakeOnOpen` restituisce `false` con stato `null`. `preparation-panel.tsx` (righe 275, 384, 389, 401, 474) gestisce il caso `null` con riquadro e «Riprova» (`query.refetch`).
- `received-orders-panel.tsx` righe 233-241: l'errore non diventa più una mappa vuota; `stageQuery.isError` mostra l'etichetta con «Riprova».
- Prove: nuove prove per `phoneOrderFacts` (una per sorgente e per precedenza scelta) e per lo stato mancante. La prova esistente `preparation.test.ts` riga 248 (stato sconosciuto = «Da preparare») cambia di proposito, insieme alle prove della ricostruzione locale.
- Nessuna migrazione. Regole aggiornate in `src/components/purchase/AGENTS.md` e `src/lib/AGENTS.md`.
- File toccati: `phone-order-presentation.ts`, `purchase-orders-panel.tsx`, `purchase-order-detail.tsx`, `received-order-presentation.ts`, `received-orders-panel.tsx`, `preparation.ts`, `preparation-panel.tsx`, le rispettive prove, i due `AGENTS.md`, `roadmap.md`.
