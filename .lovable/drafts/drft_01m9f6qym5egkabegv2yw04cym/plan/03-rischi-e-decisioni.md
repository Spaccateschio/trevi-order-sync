## Rischi, da leggere prima dell'anteprima

1. **Giacenza non verificata.** La conferma automatica mette in magazzino merce che nessuno ha contato. Se il DDT è sbagliato, la giacenza è sbagliata finché qualcuno non corregge, e nel frattempo Inventario, Fabbisogno e Lista della Spesa ragionano su quel numero.
2. **Correzione tardiva.** Se la merce caricata da sola è già stata venduta o preparata, la correzione può portare un lotto sotto zero. Serve una regola: la proposta è di ammettere la correzione ma avvisare, senza bloccare.
3. **Costo del lotto.** Con la conferma automatica il costo viene dal prezzo del DDT. Una correzione di quantità non ricalcola i costi già usati.
4. **Abbinamento per posizione.** Con lo stesso codice ripetuto e quantità diverse, la regola «nell'ordine in cui compaiono» è una scelta, non una certezza. Per questo quelle righe non vengono mai confermate da sole se le quantità non coincidono.
5. **Documento rimandato da Incassi.** Se il DDT cambia dopo la conferma automatica, il carico resta quello vecchio. La fotografia salvata permette di vederlo, non di correggerlo da solo.
6. **Ora di consegna.** Senza la nuova colonna, una consegna comunicata in ritardo fa partire la conferma quasi subito. Con la colonna, i documenti già presenti restano senza valore e per loro vale solo `consegna_at`.
7. **Modifica di «Conferma carico».** È la funzione più delicata: oggi è stata ritoccata con sostituzioni di testo in tre migrazioni. Va protetta con le prove di confronto prima/dopo già esistenti (`receive_freeze`, `auto_close_rollback`), che devono dare lo stesso risultato sui casi senza codici ripetuti.
8. **Ordini parziali.** Confermando solo le righe sicure, più ordini resteranno «parzialmente consegnati» in attesa di una persona. È voluto, ma cambia quanto si vede in Ordini fornitore e nella Home.

## Vincoli rispettati
- Solo aggiunte: due colonne nuove vuote, una tabella nuova, funzioni nuove. Nessuna modifica a ordini, DDT, lotti e movimenti già registrati.
- La chiusura automatica resta spenta; nessuna prova su trevi srl o su altre aziende reali, solo dati di questa bozza e 3 EMME dove serve.
- Le modifiche alla struttura dei dati fatte in questa bozza arrivano all'app solo se accetti la bozza; i dati della bozza non si spostano mai.

## Decisioni che servono da te
1. Riga in più nel DDT con lo stesso codice (richiesta del giorno prima): la carico **sommandola** alla riga d'ordine di oggi, oppure resta **riga separata** da decidere a mano? Proposta: separata, a mano.
2. Conferma automatica **per riga** (solo quelle sicure) o **tutto l'ordine o niente** come oggi? Proposta: per riga.
3. Chi può usare «Correggi» e fino a quando: proposta amministratore e magazziniere del cliente, senza scadenza.
4. Secondo interruttore lato cliente: lo vuoi, o decide solo il fornitore?
