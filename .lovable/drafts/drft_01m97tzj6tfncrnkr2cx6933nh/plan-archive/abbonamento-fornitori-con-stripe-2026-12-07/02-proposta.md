## Proposta

### A) Chi paga
- Ogni azienda con Vendo approvato ha una riga di abbonamento.
- Esenzione = impostazione per azienda (sì/no, motivo, chi, quando). Alla creazione delle tabelle vengono segnate esenti tutte le aziende che in quel momento hanno già Vendo: oggi solo `trevi srl`. Un'azienda esente non viene mai sospesa né addebitata.

### B) Prova gratuita
- Parte quando la piattaforma approva la richiesta Vendo. Lo aggancio con un trigger nuovo su `company_sell_requests` (stato → approvata), senza riscrivere `decide_company_sell_request`.
- Durata letta dalle impostazioni (valore iniziale 20). La scadenza viene salvata sulla riga dell'azienda: cambiare i giorni vale per le prove nuove; le prove in corso si prorogano a mano.

### C) Dopo la prova, senza toccare ordini e DDT
- Una sola funzione di lettura `company_sell_access(company_id)` con esito: esente, in prova, attiva, avviso (pagamento fallito in tolleranza), sospesa. Lo stato «scaduta» si calcola dalle date al momento della lettura: nessun processo che cambia dati.
- `can_sell` non viene spento e nessuna riga viene cancellata o modificata.
- Sospesa = si fermano solo le azioni che creano cose nuove. Aggiungo un controllo in testa alle funzioni che creano un nuovo ordine verso quel fornitore; se è sospeso l'ordine non nasce e il cliente legge «fornitore momentaneamente non disponibile». Questo è l'unico punto che tocca un flusso protetto: una riga di controllo all'inizio, nient'altro. Lo faccio solo con il tuo sì esplicito, dopo averti elencato le funzioni.
- Ordini già inviati, DDT, ricezione, chiusura automatica, contestazioni e scarico Danea continuano a funzionare.
- Il fornitore vede un avviso fisso con «Attiva abbonamento», che apre direttamente la pagina Stripe.

### D) «Abbonamenti e regole» in /piattaforma
- Regole (finché l'interruttore generale è spento nessuno viene sospeso): giorni di prova, giorni di tolleranza, giorni di preavviso dell'avviso in Home, comportamento alla scadenza, modalità prova/reale, interruttore generale.
- Piani: nome, importo, periodo, valuta, IVA (aliquota e inclusa/esclusa), attivo. Nessun importo nel codice: i piani nascono vuoti e li compili tu.
- Testi di email e avvisi modificabili.
- Aziende: stato, scadenza prova, prossimo rinnovo, storico pagamenti; azioni proroga, esenta, sospendi, riattiva, ognuna con motivo e registrata in `platform_audit_log`.

### E) Lato fornitore
- Pagina «Il mio abbonamento»: stato, giorni rimasti, piano, prossimo rinnovo, fatture, «Cambia carta» e «Annulla» che aprono il portale Stripe.
- Avviso discreto in Home negli ultimi giorni di prova, solo per amministratori dell'azienda.

### F) Sicurezza
- Webhook: verifica della firma; ogni evento salvato con ID Stripe univoco, un evento ripetuto non fa nulla; prima di scrivere si rilegge lo stato da Stripe, così eventi fuori ordine non lasciano stati sbagliati.
- Stato dell'abbonamento scritto solo dal webhook. Il browser non scrive mai su queste tabelle; le azioni manuali passano da funzioni che controllano il ruolo piattaforma.
- RLS su tutte le tabelle nuove: ogni azienda legge solo la propria riga (azienda ricavata dall'utente autenticato), la piattaforma legge tutto.
- Un pagamento di prova vale solo per le aziende in un elenco di prova (3 EMME); per le altre conta solo un pagamento reale.

## Fasi
1. Anteprima con dati finti: pagina piattaforma, «Il mio abbonamento», avviso in Home. Niente database.
2. Tu attivi Stripe in prova dalla chat principale.
3. Tabelle, funzioni e pagine vere, con interruttore spento ed esenzioni già segnate.
4. Collaudo in prova solo su 3 EMME: prova, scadenza, pagamento, carta rifiutata, tolleranza, sospensione, riattivazione, evento doppio. Verifica che Trevi faccia le stesse cose di prima.
5. Pagamenti reali solo quando lo decidi tu.

## Domande
1. Approvazione: resta la piattaforma ad approvare Vendo e la prova parte da lì (richiesta di oggi), al posto di «paga e si attiva da solo» del 2/12?
2. Importi: il 2/12 avevi indicato 19,99 €/mese annuale e 26 €/mese mensile IVA inclusa. Li inserisco come valori iniziali modificabili o lasci i piani vuoti?
3. Annuale: un addebito unico all'anno, oppure rate mensili con impegno di 12 mesi come il 2/12?
4. Tolleranza: il 2/12 era «nessuna, decide Stripe». Con quanti giorni iniziali la vuoi adesso?
5. Sospensione: cosa si ferma esattamente? Io propongo solo i nuovi ordini dei clienti verso quel fornitore. Per «documenti» intendi anche lo scarico Danea dei nuovi ordini?
6. Chi apre la pagina in /piattaforma: solo il super admin, oppure un nuovo permesso «abbonamenti» assegnabile al team?
7. Chi nell'azienda può pagare e annullare: solo il titolare o anche gli amministratori?
8. Dati fiscali e accettazione dei testi prima del pagamento (piano 2/12): li mantengo?
