## Come lo implementerei nella fase reale (da approvare a parte)

**1. Registrazione venditore.** Stessa registrazione di oggi, con partita IVA obbligatoria per chi sceglie Vendo e accettazione dei testi salvata con versione e data. L'azienda nasce con Vendo spento, come oggi.

**2. Carta e prova.** Titolare o amministratore sceglie il piano e viene mandato alla pagina Stripe. La carta resta lì. Stripe crea l'abbonamento in prova per i giorni impostati, senza addebito.

**3. Attivazione automatica senza indebolire la protezione.** La protezione su Vendo resta identica. Aggiungo una sola nuova «porta», uguale a quella dell'approvazione ma riservata al server: la può aprire solo l'avviso firmato di Stripe, mai un utente né il browser. Prima di accendere Vendo la porta ricontrolla tutto: attivazione automatica accesa, abbonamento in prova o attivo registrato da quell'avviso, testi accettati, partita IVA presente, azienda non sospesa o revocata dalla piattaforma. Lo stesso avviso ricevuto due volte non fa nulla la seconda volta.

**Registro di attivazione.** Le richieste Vendo diventano il registro di come Vendo è stato acceso: alle voci «approvata dal super amministratore» si affiancano le voci «attivata automaticamente da abbonamento» con data e riferimento all'abbonamento. Le righe vecchie non cambiano. Con l'interruttore spento tutto torna come oggi: richiesta in attesa e decisione del super amministratore.

**4. Addebito e rinnovo.** Li fa Stripe a fine prova e a ogni scadenza; l'app aggiorna lo stato solo dagli avvisi firmati.

**5. Annullamento.** Da «Il mio abbonamento»: ferma il rinnovo, accesso fino a fine periodo pagato; in prova chiude subito senza addebito. A fine accesso Vendo non viene spento: si sospendono solo i nuovi ordini dei clienti verso quel fornitore, come già deciso (le funzioni che creano ordini te le elenco prima e aspetto il tuo sì).

**6. Rimborso — proposta.** Automatico per il primo pagamento di ogni azienda entro i giorni impostati (iniziale 2): il server verifica la data dell'ultimo pagamento, chiede a Stripe il rimborso completo e chiude l'abbonamento. Dal secondo rimborso in poi la richiesta arriva alla piattaforma e decidi tu con un pulsante. Così un cliente onesto non aspetta e nessuno può usare l'app gratis pagando e facendosi rimborsare a ripetizione.

**7. Anti abuso.**
- Una sola prova per partita IVA: registro delle partite IVA che hanno già avuto la prova; chi l'ha già usata può abbonarsi, ma paga da subito.
- Email confermata: già obbligatoria.
- Numero massimo di aperture della pagina di pagamento per azienda al giorno, configurabile.
- Da Stripe: l'impronta della carta permette di riconoscere la stessa carta usata per più prove, e i suoi controlli antifrode bloccano carte rubate. Devo verificare se lo Stripe gestito da Lovable ci fa leggere l'impronta; se no, restano partita IVA ed email.
- In più: controllo formale della partita IVA; facoltativo il controllo che esista davvero (servizio europeo VIES).

**8. Controllo della piattaforma.** Notifica nell'area piattaforma ed email al super amministratore per ogni nuovo venditore; riepilogo giornaliero via email (nuovi venditori, annullamenti, rimborsi, pagamenti falliti); Sospendi e Revoca sempre disponibili con motivo obbligatorio, e prevalgono sull'abbonamento: un'azienda sospesa non può riattivarsi pagando. Tutto nello storico.

**9. Impostazioni.** Attivazione automatica, giorni di prova, giorni di rimborso e tolleranza salvati nelle regole, modificabili solo dal super amministratore, ogni modifica nello storico.

**10. Pagina pubblica.** «Diventa fornitore» legge i piani attivi dalle regole.

**Esenti.** Trevi e le aziende già venditrici: nessun abbonamento richiesto, nessun addebito, nessun blocco.
