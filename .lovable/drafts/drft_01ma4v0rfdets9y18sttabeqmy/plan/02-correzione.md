# Correzione minima

## Comportamento richiesto

- Con «Tutte le aziende» restano invariati il titolo «Dashboard amministratore», il pulsante «Dashboard amministratore», le descrizioni e gli avvisi attuali.
- Con una sola azienda valida selezionata, ad esempio ALDER SRL:
  - nella Panoramica il titolo diventa «ALDER SRL»;
  - nelle altre viste il titolo conserva la sezione e aggiunge l’azienda: «Spese e acquisti · ALDER SRL», «Liste e inventari · ALDER SRL», «Chi ha fatto cosa · ALDER SRL», «Movimenti · ALDER SRL» e «Persone e ruoli · ALDER SRL»;
  - il pulsante del menu mostra «ALDER SRL» con il pallino dello stesso colore ottenuto da `scopeCompanyColor`;
  - nelle viste di consultazione la descrizione diventa «Vista di sola lettura di questa azienda»;
  - l’avviso diventa «Stai guardando solo ALDER SRL. Per lavorare dentro l’azienda aprila».
- Un identificativo assente, sconosciuto o riferito a un’azienda non amministrata continua a equivalere a «Tutte le aziende», come già avviene per i dati.
- In «Persone e ruoli» cambiano titolo e pulsante, ma la descrizione deve continuare a dire che le modifiche valgono per la singola azienda: questa pagina contiene i pannelli reali dei collaboratori e non può essere presentata come sola lettura.
- L’uso diretto di `DashboardCompanyMenu` nella Dashboard operativa resta invariato; il nome dell’azienda appare soltanto nell’ambito «Tutte» quando è attivo il relativo filtro nell’indirizzo.

## Dettagli tecnici

- Aggiungere in `src/lib/company-scope.ts` una piccola derivazione pura della selezione di presentazione: parte da `adminScopeCompanies`, ordina con `sortScopeCompanies`, riconosce soltanto l’ID amministrato presente in `azienda` e restituisce azienda e colore tramite `scopeCompanyColor`. Non introduce stato, permessi o nuove regole operative.
- In `src/routes/_authenticated/riepilogo-aziende.tsx` usare la stessa selezione per comporre `title` e `description` passati ad `AppShell`, lasciando invariati `AdminCompaniesSummaryPage`, `search` e `onSearch`.
- In `src/components/app-shell.tsx` ricavare la selezione dai filtri già letti da `parseSummarySearch`, solo quando `allScope` è attivo. Passare a `DashboardCompanyMenu` props opzionali per nome e colore; senza tali props il componente conserva l’etichetta attuale. Non cambiare `openCompany`, `activeCompany`, destinazioni o voci del menu.
- In `src/components/companies/admin-companies-summary-page.tsx` riutilizzare la medesima selezione per il solo testo dell’avviso. Query, filtri, grafici, elenchi e personalizzazione restano invariati.
- In `src/routes/_authenticated/persone-e-ruoli.tsx` aggiungere il nome selezionato al titolo e rendere la descrizione coerente con la singola azienda, senza modificare `AllCollaborators` o i suoi comandi.
- Nomi lunghi: mantenere il testo dentro lo schermo sul cellulare con contenitori `min-w-0`, testo del pulsante troncato e titolo a capo; il nome completo resta disponibile alle tecnologie assistive.

Non servono modifiche a `src/lib/navigation.ts`, `src/lib/admin-companies-summary.ts`, `AdminScopeRecords`, funzioni server o componenti dei collaboratori.
