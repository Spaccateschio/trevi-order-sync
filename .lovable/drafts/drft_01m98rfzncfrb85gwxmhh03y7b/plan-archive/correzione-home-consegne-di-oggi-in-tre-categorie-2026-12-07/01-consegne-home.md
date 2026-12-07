# Correzione Home: consegne di oggi in tre categorie

Lavoro in bozza, nessuna pubblicazione. Solo letture: nessun dato, ordine, DDT o abbinamento viene modificato.

## Come calcola oggi la Home (verificato nel codice)

Le letture attuali sono `home_day_summary` e `home_day_detail` (ultima versione nella modifica 0150, con le parti interne `_home_day_summary_core` e `_home_day_detail_core` nate nella 0147).

| Dato in Home | Da dove nasce oggi |
|---|---|
| Consegne di oggi (`deliveriesToday`) | `hub_contab_documenti` con `seller_company_id` = azienda, `tipo = 'D'`, `data` = oggi (Europe/Rome), `NOT annullato` |
| Rimaste (`deliveriesRemaining`) | gli stessi DDT del giorno per cui NON esiste una riga in `supplier_delivery_documents` con `doc_type = 'ddt'`, `external_id = documento_id` e `consegna_stato = 'consegnato'` |
| Effettuate (numero nella barra) | calcolato nella schermata come totale − rimaste |
| Consegnati (`deliveredToday`) | conteggio separato: `supplier_delivery_documents` con `consegna_stato = 'consegnato'` e `consegna_at` di oggi, senza passare dal DDT del giorno |
| Stato di ogni riga dell'elenco | `consegnato` se `consegna_stato = 'consegnato'`; `in_carico` se `in_carico_at` è valorizzato; altrimenti `non_disponibile` |

Causa dell'errore: «rimaste» mette insieme due casi diversi, cioè riga di stato presente ma non consegnata e nessuna riga di stato. Per questo i 73 DDT senza ORD risultano «da fare». Anche nell'elenco i due casi ricevono lo stesso stato `non_disponibile`.

Il testo «Stato non disponibile» nasce in `deliveryStateLabel` (`src/lib/home-day-detail.ts`), usato per i pannelli `deliveriesToday` e `deliveriesRemaining`. Il testo «N consegne da fare» nasce in `deliveriesInfo` (`src/lib/home-secondary.ts`), usato sia sotto la barra sia nella card Consegne di «Le tue attività» (`home-dashboard.tsx`).

## Cosa cambia

1. Tre categorie, calcolate una sola volta sui DDT del giorno:
   - Consegnate: riga di stato con `consegna_stato = 'consegnato'`.
   - Da consegnare: riga di stato presente e non consegnata.
   - Stato non comunicato: nessuna riga di stato.
2. Barra: «4 consegnate · 77 DDT di oggi»; sotto, in grigio, «73 senza stato da Incassi» (solo se maggiore di zero). La barra si riempie con le consegnate sul totale.
3. Sotto la barra, la riga cliccabile mostra «X da consegnare» solo se X è maggiore di zero. «Tutte consegnate» compare solo quando consegnate = totale.
4. Pannello di dettaglio «Consegne di oggi»: tre schede (Da consegnare / Consegnate / Stato non comunicato), ciascuna con il proprio numero, elenco con cliente e numero DDT. Nelle non comunicate il testo a destra è «Stato non comunicato da Incassi», in grigio, senza tono di errore. La riga «X da consegnare» apre il pannello già sulla scheda Da consegnare.
5. Card «Le tue attività» > Consegne: «X da consegnare» dalla sola categoria Da consegnare; se è 0 e ci sono non comunicate, «Stato non comunicato per N DDT»; se entrambe 0, «Nessuna consegna da fare».
6. Predisposizione: la categoria dipende solo dall'esistenza della riga di stato legata al DDT. Quando Incassi invierà lo stato anche dei DDT senza ORD, le righe compariranno e i numeri si sposteranno da soli, senza altre modifiche.
7. Trasportatore e importi: invariati. Questi elenchi non contengono importi e `can_see_amounts` non viene toccata.

## Punti che segnalo

- Dentro «Da consegnare» il testo a destra distingue ciò che Incassi ha comunicato: «In carico · ora» se c'è la presa in carico, «Non consegnato» se Incassi ha scritto l'esito negativo (`consegna_stato = 'non_consegnato'`), «Da prendere in carico» se la riga c'è ma senza presa in carico. Nessuno stato dedotto.
- Il riquadro «Consegnati» della vecchia vista continua a esistere; il numero della barra userà la nuova categoria Consegnate dei DDT di oggi, così barra, schede e conteggi coincidono sempre.
- La modifica al database è una nuova versione delle due letture: vale solo in questa bozza e arriva all'app solo quando accetti la bozza.

## Dettagli tecnici

- Nuova migrazione additiva (solo `CREATE OR REPLACE FUNCTION`, nessuna tabella o dato):
  - nuova funzione interna `_home_delivery_rows(_company_id, _day)`, STABLE, SECURITY DEFINER, `search_path = public`, EXECUTE revocato a PUBLIC/anon/authenticated: restituisce per ogni DDT del giorno numero, cliente, `category` (`consegnato` / `da_consegnare` / `non_comunicato`), `state` e `at`. Unico punto in cui vive la regola.
  - `home_day_summary`: aggiunge `deliveriesDelivered`, `deliveriesPending`, `deliveriesUnreported`; `deliveriesRemaining` diventa uguale a `deliveriesPending` (non include più le non comunicate); `deliveriesToday` e `deliveredToday` restano. Tutti NULL se il blocco consegne non è visibile.
  - `home_day_detail`: `deliveriesToday` restituisce le righe con `category`; `deliveriesRemaining` solo `da_consegnare`. Controllo appartenenza e blocchi visibili invariati.
- `src/lib/home-day-summary.ts`: lettura dei tre nuovi conteggi.
- `src/lib/home-day-detail.ts`: `deliveryStateLabel` con i nuovi stati e testo «Stato non comunicato da Incassi»; categoria sulla riga; helper puro per raggruppare nelle tre schede.
- `src/lib/home-secondary.ts`: `deliveriesInfo(pending, unreported)`.
- `src/components/navigation/home-dashboard.tsx`: barra, testi e apertura del pannello sulla scheda giusta.
- `src/components/navigation/home-day-summary.tsx`: schede (Tabs shadcn) nel pannello consegne.
- `src/lib/AGENTS.md`: una riga con la regola delle tre categorie.

## Test

- `.lovable/sql/tests/home_amounts.sql` e `.expected`: su 3 EMME, in transazione annullata, tre DDT finti del giorno (consegnato, in carico, senza riga di stato); verifica dei tre conteggi, della categoria di ogni riga e che il solo trasportatore veda conteggi e nomi ma nessun importo.
- `src/lib/home-day-summary.test.ts`, `home-day-detail.test.ts`, `home-secondary.test.ts`: tre casi, testi della barra e della card («Stato non comunicato per N DDT»), raggruppamento nelle schede.
- Controllo a schermo in bozza con dati di esempio, su cellulare.

A fine lavoro: elenco dei file toccati e dei test eseguiti.
