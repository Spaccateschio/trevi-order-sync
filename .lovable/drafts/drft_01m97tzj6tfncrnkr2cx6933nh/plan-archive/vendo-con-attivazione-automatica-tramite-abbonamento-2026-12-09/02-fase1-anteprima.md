## Fase 1 — Anteprima con dati finti (quello che costruisco dopo il tuo sì)

1. **Pagina pubblica «Diventa fornitore»** (`/diventa-fornitore`): cosa offre l'app a chi vende, piani mensile e annuale, prova gratuita, regola di annullamento e rimborso, pulsante «Registrati come fornitore». Importi e giorni letti dai dati dell'anteprima, mai scritti nella pagina.
2. **Percorso di registrazione venditore** (anteprima a passi, senza salvare nulla):
   dati azienda → dati fiscali (partita IVA obbligatoria con controllo formale, solo aziende) → testi da accettare con versione e data → conferma email → scelta piano → finta «pagina Stripe» → «Vendo attivo, prova fino al …».
   Mostra anche i casi negativi: partita IVA che ha già usato la prova, email non confermata, pagamento non confermato, azienda sospesa dalla piattaforma.
3. **«Il mio abbonamento»** (anteprima esistente, ampliata): annullamento in prova (non paghi nulla), annullamento entro i giorni di rimborso (con rimborso), annullamento oltre (nessun rimborso, accesso fino a fine periodo), rinnovo fermato con data di fine accesso.
4. **«Abbonamenti e regole»** in /piattaforma (anteprima esistente, ampliata):
   - scheda Regole: attivazione automatica sì/no, giorni di prova, giorni per annullare con rimborso, tolleranza; con l'interruttore spento l'anteprima mostra il ritorno alla richiesta da approvare;
   - scheda Aziende: elenco «Nuovi venditori» con data di attivazione, pulsanti Sospendi e Revoca con motivo obbligatorio, rimborsi da gestire;
   - esempio della notifica per ogni nuovo venditore e del riepilogo giornaliero;
   - Storico con le nuove voci (attivazione automatica, annullamento, rimborso, sospensione, revoca).
5. **Regole pure con prove automatiche**: quando spetta il rimborso, quando Vendo si attiva da solo e quando serve l'approvazione, una sola prova per partita IVA.

Cosa NON tocco in Fase 1: la sezione Vendo vera nel profilo azienda continua a funzionare con la richiesta di approvazione (nel database la regola è ancora quella); aggiungo solo il collegamento alla nuova anteprima. Registrazione vera, ordini, DDT, Danea invariati.

File previsti: nuova pagina pubblica e nuovo percorso di registrazione in anteprima; modifiche alle due anteprime abbonamento, ai dati finti, alle regole e alle loro prove; nota nelle guide della piattaforma; roadmap.
