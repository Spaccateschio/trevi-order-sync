# App installabile e notifica sul telefono per i nuovi ordini

Solo piano: nessun codice finché non approvi, nessuna pubblicazione, solo aggiunte. Ordini, DDT, abbinamenti e i loro automatismi non vengono toccati. Niente WhatsApp.

## Cosa c'è già (verificato oggi)

Installazione
- Non esistono: file di installazione dell'app (manifest), icona per iPhone, icone dedicate, meccanismo di ricezione in background, notifiche push. Esiste solo l'icona piccola della scheda del browser.
- Conferma: il collegamento che hai oggi sulla schermata Home dell'iPhone è un segnalibro e non può ricevere notifiche.
- Il nome mostrato oggi dall'app è «Trevi Fruit».

Campanella
- Gli avvisi sono per azienda, non per persona: ogni avviso ha azienda, tipo, titolo, testo, pagina da aprire e riferimento (per gli ordini, l'ordine).
- Lo vedono tutti i collaboratori attivi di quell'azienda, senza distinzione di ruolo.
- Per ogni persona si ricorda solo «letto» e «cancellato».
- La campanella si aggiorna da sola quando nasce un avviso, ma solo ad app aperta.
- Non esiste nessuna impostazione per scegliere quali avvisi ricevere.

Da dove nasce il «nuovo ordine»
- Quando un ordine di un cliente collegato passa a «inviato», un automatismo già esistente sugli ordini crea l'avviso «Nuovo ordine <numero> — Da <cliente>» per l'azienda fornitore, con apertura su Ordini clienti.
- «Richiesta di modifica»: l'avviso nasce quando il cliente invia la richiesta; il testo contiene la nota scritta dal cliente.
- «Ordine da controllare»: oggi NON genera alcun avviso nella campanella. È solo un conteggio calcolato nella Home. Questo dato manca (vedi domande).
- Ordini telefonici da DDT: l'avviso va al cliente, non al fornitore.

Permessi
- Esistono i ruoli amministratore, operatore, trasportatore. Non ho trovato un permesso separato «può vedere gli ordini» per persona: la regola «amministratori con permesso sugli ordini» oggi coincide con «amministratori dell'azienda fornitore».

Servizio di invio
- Nessun servizio di notifiche push è collegato al progetto.
