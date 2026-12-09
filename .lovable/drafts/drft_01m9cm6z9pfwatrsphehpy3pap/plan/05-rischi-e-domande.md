## Rischi

- L'aggancio sugli avvisi gira nello stesso momento in cui l'ordine viene inviato. Lo tengo minimo (una riga in coda). Alternativa senza alcun aggancio: un controllo a tempo ogni minuto (1.440 esecuzioni al giorno, ritardo fino a 60 secondi, consumo continuo anche senza ordini). Consiglio l'aggancio.
- iPhone: serve iOS 16.4 o successivo e l'app installata; Apple può sospendere le notifiche se l'app non viene aperta per molto tempo. Non controllabile da noi.
- Le notifiche non si possono provare davvero dentro l'anteprima: la prova reale richiede la versione online. In bozza provo tutto il resto con un utente di prova e dati di prova, senza toccare aziende reali.
- Il pulsante di prova e gli invii reali escono dalla bozza verso telefoni veri: li uso solo sui miei dispositivi di prova o sui tuoi, dopo tua conferma.
- «Ordine da controllare»: oggi non esiste come evento. Farlo nascere significa agganciarsi alla chiusura automatica dei DDT, che è un flusso protetto: non lo faccio senza una tua decisione separata.

## Domande

1. Nome dell'app sull'icona: «Suitefficio», «Trevi Fruit» o altro? (massimo 12 caratteri circa per il nome breve)
2. Icona: hai un logo da usare o ne preparo una proposta blu notte e ocra da farti approvare?
3. Servizio di invio: va bene Firebase (gratuito, richiede che tu crei un progetto Google e lo colleghi da qui: https://lovable.dev/connectors/firebase_messaging/connect?workspace=oekiFJhmyevHxtIUDZbB)?
4. Aggancio: sulla tabella degli avvisi (immediato, consigliato) oppure controllo ogni minuto senza alcun aggancio?
5. «Ordine da controllare»: lo lasciamo fuori per ora, oppure vuoi un piano separato per farlo nascere come avviso?
6. Operatori e trasportatori possono attivarsi la notifica da soli, o solo gli amministratori?
7. Ordini telefonici da DDT: devono avvisare anche il fornitore? Oggi non lo fanno.
8. Confermi che la Fase 1 la provi tu sull'iPhone dopo aver accettato e pubblicato, e che la Fase 2 parte solo dopo?
