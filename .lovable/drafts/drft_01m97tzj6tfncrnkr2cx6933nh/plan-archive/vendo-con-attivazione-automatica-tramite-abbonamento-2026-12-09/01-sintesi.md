# Vendo con attivazione automatica tramite abbonamento

Sostituisce la regola «approvazione mantenuta». Si lavora solo in bozza. Questo piano copre la Fase 1 (anteprima con dati finti) e descrive come farei la fase reale, che resta da approvare a parte. Nessuna tabella, nessuna funzione, nessun collegamento a Stripe, nessuna pubblicazione in Fase 1.

## Cosa ho verificato oggi

- **Rete chiusa (punto 11): i clienti NON vedono tutti i fornitori.** Un cliente vede un fornitore solo se è già collegato a lui; la ricerca e la richiesta di collegamento funzionano soltanto per le aziende segnate come «visibili», e quel segno lo può mettere solo il super amministratore. Oggi nell'app le aziende visibili sono 0 su 9: tutti i collegamenti nascono su invito. Quindi un nuovo fornitore che si attiva da solo non compare a nessuno finché non invita i propri clienti.
- **Protezione di Vendo.** Oggi Vendo si accende solo dentro la funzione di approvazione del super amministratore; il browser non può farlo.
- **Richieste Vendo.** Ogni richiesta ha stato (in attesa, approvata, rifiutata, annullata), origine (azienda o registrazione), chi ha deciso e quando. Una sola richiesta in attesa per azienda.
- **Registrazione.** Oggi la partita IVA è facoltativa; due aziende con la stessa partita IVA non possono già esistere. Chi si registra come venditore nasce con Vendo spento e una richiesta in attesa.
- **Email confermata.** Già obbligatoria per accedere.

Non ho verificato: dove è registrata oggi la sospensione/revoca di Vendo da parte della piattaforma, e che cosa permette esattamente lo Stripe gestito da Lovable (prova con carta, rimborsi, impronta della carta, portale cliente). Sono i primi due controlli della fase reale.
