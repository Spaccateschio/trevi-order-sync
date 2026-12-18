# File previsti

- `src/lib/company-scope.ts`: sola derivazione condivisa di azienda selezionata e colore.
- `src/lib/company-scope.test.ts`: casi della selezione e corrispondenza del colore.
- `src/routes/_authenticated/riepilogo-aziende.tsx`: titolo e descrizione della Panoramica e delle quattro sezioni.
- `src/components/app-shell.tsx`: props opzionali ed etichetta/colorazione di `DashboardCompanyMenu`.
- `src/components/companies/admin-companies-summary-page.tsx`: testo dell’avviso quando è scelta una sola azienda.
- `src/routes/_authenticated/persone-e-ruoli.tsx`: titolo e descrizione coerenti con l’azienda selezionata.

# Verifiche previste

- Test delle regole pure: nessuna azienda, azienda amministrata valida, ID sconosciuto o non amministrato, stabilità del colore dopo l’ordinamento per nome.
- Controllo nell’anteprima con sole aziende e appartenenze di esempio del draft: «Tutte» e una singola azienda nella Panoramica, in Spese, Liste, Attività, Movimenti e Persone.
- Verificare che titolo, descrizione, pulsante, pallino colorato e avviso cambino insieme al filtro e restino coerenti dopo ricarica e navigazione avanti/indietro.
- Verificare su cellulare e computer nomi brevi e molto lunghi, senza testo tagliato o nuova larghezza orizzontale.
- Aprire il menu e controllare che «Tutte le aziende», le singole aziende e le destinazioni mantengano i comandi attuali.
- Eseguire i test interessati e il controllo del progetto dopo l’attuazione.

# Rischi e limiti

- Il rischio principale è usare per errore `activeCompany(identity)` invece di `search.azienda`: mostrerebbe il nome dell’azienda operativa mentre i dati sono filtrati su un’altra. La selezione condivisa deve quindi basarsi soltanto sul filtro amministrato nell’indirizzo.
- Il colore deve essere calcolato sullo stesso elenco ordinato usato dalle viste esistenti; un indice sull’elenco non ordinato potrebbe assegnare un colore diverso dal grafico.
- «Persone e ruoli» non deve ricevere l’avviso o la descrizione di sola lettura, perché conserva azioni reali sui collaboratori.
- Non si cambiano funzionalità e non si cancellano dati, contenuti o comandi; si aggiungono soltanto condizioni di presentazione.

# Confini

Nessuna migrazione, nessuna modifica a dati o struttura del database, nessuna nuova regola di accesso, nessuna scrittura operativa, nessun invio reale ed nessuna email. Le verifiche useranno esclusivamente dati di esempio di questo draft; nessun dato reale verrà usato o modificato.
