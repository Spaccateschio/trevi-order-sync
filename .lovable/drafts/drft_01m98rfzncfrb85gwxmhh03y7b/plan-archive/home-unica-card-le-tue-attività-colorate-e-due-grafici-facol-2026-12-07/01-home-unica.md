# Home unica: card «Le tue attività» colorate e due grafici facoltativi

Lavoro in questa bozza, nessuna pubblicazione. Solo aggiunte: nessun dato modificato o cancellato. Situazione operativa, Consegne di oggi, Attenzione, Andamento economico, Prodotto più venduto, Cassa «in arrivo» e Personalizza Home restano come sono.

## Da dove arriva ogni dato (verificato nel codice)

Blocchi che restano invariati:

| Blocco | Lettura | Campi | Esiste oggi |
|---|---|---|---|
| Da preparare / In lavorazione / Pronti | `home_day_summary` | `toPrepare`, `inProgress`, `readyToday` | sì |
| Consegne di oggi (barra) | `home_day_summary` (regola in `_home_delivery_rows`) | `deliveriesToday`, `deliveriesDelivered`, `deliveriesPending`, `deliveriesUnreported` | sì |
| Attenzione | `home_day_summary` | `pendingDdt`, `pendingDdtLinked`, `changeRequests`, `autoCloseIssues` | sì |
| Andamento economico | `home_secondary` | `invoiced` (somma `hub_contab_documenti.totale`), `collected` (somma `hub_contab_pagamenti.importo`) | sì |
| Prodotto più venduto | `home_secondary` | `topProduct` (`name`, `qty`, `um`, `value`) | sì |
| Cassa | nessuna lettura | testo fisso «in arrivo» | dato assente: resta il testo |

Card «Le tue attività»:

| Card | Lettura | Campo | Esiste oggi |
|---|---|---|---|
| Preparazione · DA PREPARARE | `home_day_summary` | `toPrepare` | sì |
| Lista della Spesa · DA ACQUISTARE | `home_secondary` | `shopping.items` (righe della lista aperta con quantità decisa maggiore di zero, non escluse) | sì; senza lista aperta il dato manca e resta la descrizione attuale |
| Consegne · DA CONSEGNARE | `home_day_summary` | `deliveriesPending`; se 0, `deliveriesUnreported` | sì |
| Tramogge · Online / Offline | `home_secondary` | `hoppers.total`, `online`, `offline`, `free`, `occupied` | sì |

Grafici:

| Grafico | Fonte | Campi | Esiste oggi |
|---|---|---|---|
| Consegne fatte, ultimi 7 giorni | `supplier_delivery_documents` | `doc_type = 'ddt'`, `consegna_stato = 'consegnato'`, giorno da `consegna_at` (ora di Roma) | sì, ma solo per i DDT di cui Incassi invia lo stato |
| Importi venduti, ultimi 7 giorni | `supplier_delivery_documents` | somma di `lines[].total` degli stessi DDT consegnati | sì, ma parziale (vedi sotto) |

Per i grafici non esiste ancora una lettura: serve una funzione nuova di sola lettura.

## Punti che segnalo prima di procedere

1. «Senza IVA» non è verificabile nell'app: nessun campo dice se un importo è con o senza IVA. La bozza del 4 dicembre sommava `lines[].total` e lo chiamava «senza IVA» senza una prova. Userò la stessa fonte, con il titolo «Importi venduti · ultimi 7 giorni» e la nota «dalle righe dei DDT arrivati in app». Aggiungo «senza IVA» solo quando Trevi Incassi conferma che il totale di riga è al netto.
2. I due grafici oggi sono parziali: contano solo i DDT di cui Incassi invia stato e righe (oggi quelli con ORD, circa 4 su 77). Lo scrivo nella nota sotto il grafico. Quando Incassi invierà tutti i DDT i grafici si completano da soli.
3. Tramogge: «Online» quando almeno una postazione è collegata, altrimenti «Offline». È l'unica regola di presentazione nuova.
4. Chi può vedere i grafici: «Importi venduti» solo chi ha `can_see_amounts` (amministratore, operatore); «Consegne fatte» amministratore, operatore e trasportatore. Per il solo trasportatore il grafico Consegne parte nascosto e può accenderlo da Personalizza Home; quello degli importi per lui non esiste.
5. Le altre attività che un utente ha scelto (per esempio Ordini clienti, Clienti) non hanno un numero: restano con lo stile attuale, senza colore.

## Cosa cambia

1. «Le tue attività»: le quattro card prendono lo stile della bozza del 4 dicembre.
   - Sfondo morbido: blu Preparazione, ocra Lista della Spesa, verde Consegne, ardesia Tramogge.
   - Icona nel riquadro colorato, titolo, numero grande in alto a destra con etichetta piccola sotto, riga di descrizione.
   - Consegne: numero = da consegnare; se 0 e ci sono DDT senza stato, al posto del numero la riga «Stato non comunicato per N DDT».
   - Tramogge: «Online» / «Offline» e riga «N collegate · N libere, N occupate».
   - Mentre carica: segnaposto grigio, mai «0». Dato assente: «—» e descrizione attuale.
   - Card compatte, cliccabili verso la pagina come oggi, testi scuri su fondo chiaro per un buon contrasto.
2. Due sezioni nuove, proposte sotto «Le tue attività»: «Importi venduti» e «Consegne fatte» (barre per giorno, ultimi 7 giorni).
   - Compaiono in Personalizza Home come le altre sezioni: mostra, nascondi, sposta.
   - Lettura separata, avviata dopo i blocchi essenziali; segnaposto grigio durante il caricamento; «Nessun dato ancora» se vuoto.
   - Animazione breve, spenta con «riduci movimento».
3. Nessuna seconda dashboard: tutto dentro la Home attuale.

## Riuso dalla bozza del 4 dicembre (non viene accettata)

- Riuso: i quattro toni delle card, la disposizione icona / numero / etichetta, la card del grafico e le barre per giorno, i movimenti delle icone (camion, carrello, tramoggia).
- Resta fuori: la sua intestazione e lo sfondo sfumato, «Situazione ordini», «Vendite di oggi», i grafici «Prodotto più venduto» e «Liste preparate», la sua lettura dei dati dal server (leggeva con criteri diversi e filtrava gli importi fuori dal database).

## Dettagli tecnici

- Migrazione additiva (solo funzioni, nessuna tabella):
  - `home_visible_blocks`: due blocchi nuovi, `salesChart` (vende e `can_see_amounts`) e `deliveriesChart` (vende e amministratore, operatore o trasportatore). Gli altri blocchi invariati.
  - `_home_clean_layout`: accetta le sezioni `graficoVenduto` e `graficoConsegne` solo se il blocco è permesso.
  - nuova `home_week_charts(_member_id)`: STABLE, SECURITY DEFINER, `search_path = public`, azienda dall'appartenenza attiva; restituisce 7 giorni con `delivered` e `amount`. `amount` è NULL se manca `salesChart`; `delivered` è NULL se manca `deliveriesChart`. Gli importi non escono dal database per chi non può vederli.
- `src/lib/home-layout.ts`: due sezioni e due blocchi nuovi, ordine predefinito dopo `attivita`, nascosti in partenza per chi non ha `can_see_amounts`.
- `src/lib/home-secondary.ts`: testi delle card (numero, etichetta, riga) come funzioni pure.
- nuovo `src/lib/home-week-charts.ts`: lettura e mappatura dei 7 giorni.
- nuovo `src/components/navigation/home-activity-card.tsx` e `home-week-charts.tsx` (grafico caricato a parte, dopo l'essenziale).
- `src/components/navigation/home-dashboard.tsx`: solo la sezione attività e le due sezioni nuove.
- `src/styles.css`: movimenti delle icone e ingresso del grafico, con «riduci movimento».
- `src/lib/AGENTS.md`: una riga sulle regole dei grafici.

## Test

- `.lovable/sql/tests/home_blocks.sql` e `.expected`: blocchi nuovi per amministratore, operatore, solo trasportatore; importi dei grafici NULL per il trasportatore.
- Test unitari: testi delle card (numero, «Stato non comunicato per N DDT», Online/Offline, dato assente), mappatura dei 7 giorni, sezioni permesse e predefinite per ruolo.
- Controllo a schermo in bozza, su cellulare e computer, come amministratore e come solo trasportatore.

A fine lavoro: elenco dei file toccati, dei test e di cosa è stato riusato dalla bozza del 4 dicembre.
