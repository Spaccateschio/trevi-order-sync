# Obiettivo

Fare in modo che titolo, pulsante e avviso indichino l’azienda scelta nel filtro, senza cambiare dati, permessi, navigazione operativa o funzioni esistenti.

# Stato verificato nel codice

- `src/routes/_authenticated/riepilogo-aziende.tsx`: `Page` legge `Route.useSearch()`, calcola `sectionTitle` da `search.sezione` e passa `title` e `description` ad `AppShell`. Il titolo usa `sectionTitle ?? (canAll ? "Dashboard amministratore" : "Riepilogo aziende")`: non legge `search.azienda`.
- `src/components/companies/admin-companies-summary-page.tsx`: `AdminCompaniesSummaryPage({ search, onSearch })` ricava `selected` cercando `search.azienda` tra le sole aziende amministrate. Lo stesso valore filtra già `getAdminCompaniesSummary`, `shownIds` e, tramite `search`, gli elenchi di `AdminScopeRecords`. Il selettore «Azienda» aggiorna `azienda` nell’indirizzo con `onSearch`.
- Il riquadro di avviso nella stessa pagina dipende oggi solo da `section`: con una sezione mostra «Solo consultazione…», altrimenti «In questo ambito il menu è quello dell’amministratore…». Non distingue il filtro di una singola azienda.
- `src/components/app-shell.tsx`: `AppShell` ricava `allScope` da `?ambito=tutte` tramite `isAllScope` e conserva i filtri dell’indirizzo con `parseSummarySearch`. `DashboardCompanyMenu`, usato dentro `AppShell` e anche nella Dashboard, non riceve props per il filtro e mostra sempre «Dashboard amministratore». Il suo `activeCompany(identity)` serve all’azienda operativa e alle destinazioni, non coincide necessariamente con `search.azienda`.
- `src/routes/_authenticated/persone-e-ruoli.tsx`: il titolo è sempre «Persone e ruoli». Il componente `AllCollaborators` riceve già `selected={search.azienda}` e `onSelect={select}`, quindi il contenuto segue il filtro anche se il titolo non lo mostra.
- «Spese e acquisti», «Liste e inventari», «Chi ha fatto cosa» e «Movimenti» sono sezioni della stessa rotta `/riepilogo-aziende`, scelte da `search.sezione`; ereditano quindi lo stesso titolo che non considera l’azienda.
- I colori non vanno inventati: `sortScopeCompanies` e `scopeCompanyColor` in `src/lib/company-scope.ts` sono già usati per menu, grafico, schede azienda e collaboratori.

Conclusione: il filtro dei contenuti è già collegato; la correzione richiesta riguarda soltanto la presentazione del contesto scelto.
