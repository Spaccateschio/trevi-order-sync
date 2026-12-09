## Parte 2 – Anteprima con dati finti (da costruire dopo il tuo ok)

Pagina `/comunicazioni-anteprima`, non nel menu, senza letture né scritture sui dati dell'app: tutto resta nella memoria della pagina e sparisce ricaricando.

```text
+----------------------+------------------------------------------+
| [Nuovo][Duplica][Elimina]                                       |
| E-MAIL               | Nome modello  [.....................]    |
|  Avviso scadenze     | Oggetto       [.....................]    |
|  Primo sollecito  <  | Messaggio            [Inserisci campo v] |
|  ...                 | [..................................]     |
| LETTERE              | ( ) Invia alla PEC quando possibile      |
| WHATSAPP             | [Anteprima]                 [Invia...]   |
| AVVISO IN APP        |                                          |
+----------------------+------------------------------------------+
Schede: Modelli | Invia | Storico      (su cellulare: elenco, poi scheda)
```

1. Modelli
   - Elenco a sinistra diviso per canale: E-mail, Lettere, WhatsApp, Avviso in app.
   - A destra: Nome modello, Oggetto (solo e-mail e lettera), Messaggio; menu «Inserisci campo» che mette il segnaposto tra parentesi quadre nel punto del cursore.
   - Nuovo, Duplica, Elimina (con conferma).
   - Interruttore «Invia alla PEC quando possibile» solo sui modelli e-mail; all'invio vale solo per i clienti che hanno la PEC.
2. Modelli di partenza, scritti per ogni canale: avviso pagamenti in scadenza, primo sollecito, secondo sollecito, chiusura per ferie, cambio sede, problema tecnico; in più «sollecito d'amicizia» solo WhatsApp. WhatsApp breve; e-mail formale con oggetto e firma; lettera con intestazione, data e firma; avviso in app: titolo e una riga.
3. Anteprima per un cliente d'esempio con i campi compilati: fumetto WhatsApp, e-mail con oggetto, pagina A4 della lettera con «Scarica PDF» (file creato sul dispositivo), avviso come nella campanella. Un campo senza dato viene evidenziato, non lasciato vuoto in silenzio.
4. Invia: scelta del modello, poi dei clienti (tutti i collegati oppure alcuni, con filtro «con pagamenti in scadenza» e «con pagamenti scaduti»); accanto a ogni cliente si vede se manca il recapito per quel canale; riepilogo e conferma esplicita. In anteprima l'invio è simulato:
   - WhatsApp: un link per cliente con il testo già compilato (mostrato, non aperto verso numeri veri);
   - e-mail: solo simulata;
   - lettera: un PDF per cliente;
   - avviso in app: solo simulato.
5. Storico: data e ora, cliente, canale, modello, esito (inviato / non riuscito con motivo / link aperto / PDF generato). Per WhatsApp si potrà sapere solo che il link è stato aperto, non che il messaggio è partito: lo scrivo così.

Accessibilità come nel resto dell'app (pulsanti veri, tocco 44 px, niente barre di scorrimento visibili, colori dai token del tema).

## Da decidere prima del collegamento vero (non blocca l'anteprima)
- [Numero documento] e [Scadenza] valgono per un solo documento: nell'anteprima uso il documento non pagato più vecchio. Va bene questa regola, oppure li usiamo solo quando si invia per un documento scelto?
- IBAN: aggiungere un campo nelle impostazioni del fornitore, oppure lasciarlo scrivere a mano nel testo del modello?
- Chi può usare la pagina: solo amministratore, o anche operatore?
- PEC: tenere l'interruttore o toglierlo, visti i limiti del punto 4.

## Dettagli tecnici
File nuovi (solo aggiunte, nessun file esistente modificato):
- `src/routes/_authenticated/comunicazioni-anteprima.tsx`
- `src/components/communications-mockup/` (schermata, dati finti, modelli di partenza)
- `src/lib/communication-templates.ts` + test: funzione pura che sostituisce i segnaposto, segnala quelli senza dato, costruisce il link WhatsApp; regola «non pagato» riusata da `contabilita-view.ts`
- `src/lib/communication-letter-pdf.ts`: lettera con jsPDF, stile di `invite-pdf.ts`

Fase successiva, solo dopo il tuo ok (non in questo intervento): tabelle nuove per modelli e storico con accesso limitato all'azienda dell'utente; funzione di sola lettura per scadenze e saldi dei clienti collegati; funzione di invio per e-mail e campanella con controllo di appartenenza e collegamento attivo; voce «Comunicazioni» in Vendite. Nessuna modifica a clienti, ordini, prezzi e dati contabili.
