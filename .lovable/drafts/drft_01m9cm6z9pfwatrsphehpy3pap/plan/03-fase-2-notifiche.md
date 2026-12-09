## Fase 2 — Notifica push (dopo la Fase 1, verificabile da sola)

Come da regola del progetto: prima un'anteprima della sezione in Impostazioni con dati finti, poi il collegamento reale dopo la tua approvazione.

### Testo della notifica
- Nuovo ordine: titolo = nome del cliente; testo = «Nuovo ordine <numero>». Al tocco apre quell'ordine in Ordini clienti.
- Richiesta di modifica: titolo = cliente; testo = «Richiesta di modifica <numero>». La nota del cliente NON viene inviata, perché è testo libero e potrebbe contenere importi.
- Mai importi: il testo è composto solo da nome cliente e numero ordine.

### Un solo punto in cui nasce l'avviso
```text
ordine inviato (automatismo esistente, invariato)
        |
        v
avviso nella campanella (come oggi)
        |
        v   <- unico aggancio nuovo, sulla tabella degli avvisi
coda di invio push
        |
        v
invio ai telefoni di chi deve riceverla
```
- L'aggancio è sulla tabella degli avvisi della campanella, non sulle tabelle protette degli ordini. Gli automatismi sugli ordini restano identici.
- La push nasce sempre e solo da un avviso della campanella: stesso evento, nessuna logica duplicata.
- L'aggancio fa una sola cosa: mette una riga in coda. Se l'invio fallisce, l'ordine e la campanella non ne risentono.

### Chi la riceve
- Di default: amministratori attivi dell'azienda fornitore. Ognuno può disattivarla.
- Operatori e trasportatori: spenta di default (da confermare se possono attivarla).

### Impostazioni (per utente e per azienda)
- Interruttore generale per l'azienda corrente.
- Scelta eventi: nuovo ordine, richiesta di modifica, ordine da controllare (quest'ultimo solo se decidiamo come farlo nascere).
- Elenco dei propri dispositivi registrati (tipo, data di registrazione, ultimo utilizzo) con «Scollega».
- Pulsante «Invia notifica di prova» verso i propri dispositivi.
- Guida passo per passo:
  - iPhone: aggiorna a iOS 16.4 o successivo; elimina il vecchio collegamento; apri in Safari; Condividi → Aggiungi a schermata Home; apri l'app dall'icona; accedi; Impostazioni → Attiva notifiche → Consenti. Nota: su iPhone le notifiche funzionano solo con l'app installata.
  - Android: apri in Chrome; Installa app; Attiva notifiche → Consenti.
- Messaggi chiari se le notifiche sono bloccate, non supportate, o se l'app è aperta da un'anteprima.

### Sicurezza
- Le chiavi del servizio di invio restano solo sul server, mai nel telefono o nel codice visibile.
- Ogni dispositivo è legato alla persona che lo ha registrato: ognuno vede e scollega solo i propri. Registrazione e scollegamento passano da funzioni che ricavano utente e azienda dall'accesso, mai dal telefono.
- Un dispositivo non più valido viene disattivato automaticamente al primo rifiuto. Disattivato, non cancellato.
- Chi lascia l'azienda o perde il ruolo smette di ricevere: i destinatari si ricalcolano a ogni invio.

### Alternative gratuite (non costruite)
- Email: funziona ovunque ma è più lenta e meno visibile. Telegram: immediato e gratuito, ma ogni persona deve collegare il proprio account.
