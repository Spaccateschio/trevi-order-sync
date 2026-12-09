## Rischi

1. Cambia una tua decisione precedente: oggi la pagina parte sempre vuota al primo ingresso. Con il piano, una lista aperta non ancora ordinata si riapre da sola con le sue quantità. Parte vuota solo dopo l'invio dell'ordine.
2. Quantità scritte e non confermate: restano sul dispositivo. Non si perdono, ma non compaiono su un altro telefono né nella Home finché non premi «Conferma».
3. Più persone della stessa azienda vedranno la stessa lista: se due modificano la stessa riga vale l'ultimo salvataggio, come già oggi.
4. «Lista di ieri da chiudere»: la pagina la riapre ma non la chiude da sola. Finché resta aperta, la card continua a segnalarla.
5. Puntarelle: la causa è un'ipotesi fino alla lettura autorizzata; la correzione riguarda solo come la pagina legge e mostra, mai l'ordine.
6. La regola vale per tutte le aziende, Trevi compresa: la provo solo su dati di esempio e 3 EMME.
7. Card Home più alte: su telefono si vede una riga di card in meno senza scorrere.
8. Accettando la bozza, le nuove letture arrivano nell'app insieme al codice; i dati di questa bozza no.

## Dettagli tecnici

- Nuova funzione di sola lettura `shopping_current_list(_company_id)`: SECURITY DEFINER, `search_path = public`, appartenenza da `auth.uid()`, EXECUTE solo `authenticated`/`service_role`. Restituisce id lista, stato, data consegna, conteggi, fornitori e `sent_at`.
- `home_secondary`: il blocco `shopping` richiama la stessa funzione; il campo `items` resta per compatibilità.
- Nuova lettura per riga dello stato d'ordine basata su `purchase_order_items.source_assignment_id` (e acquisti diretti), al posto del confronto `product_id|product_supplier_link_id` in `use-shopping-list-extras.ts`.
- `shopping-list-selection.ts`: la selezione iniziale viene dal server; `purchaseSelectionKey` non decide più, resta solo l'apertura esplicita.
- `listCounters` e Home condividono lo stesso predicato «con quantità».
- File previsti: una migrazione (solo funzioni di lettura), `src/lib/home-secondary.ts`, `src/components/navigation/home-activity-card.tsx`, `home-dashboard.tsx`, `src/components/shopping/shopping-list-panel.tsx`, `shopping-list-selection.ts`, `use-shopping-list-extras.ts`, relativi test, `src/components/shopping/AGENTS.md`.
- Nessuna scrittura su `shopping_lists`, `shopping_list_items`, `purchase_orders`, `purchase_order_items`.

## Idee facoltative

- Salvare sul server anche le quantità non ancora confermate (richiede una tabella nuova per le bozze): le renderebbe visibili su ogni dispositivo.
