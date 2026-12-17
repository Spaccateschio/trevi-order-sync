# Schermata dell'amministratore di più aziende e locali — solo anteprima

Dati finti, nessuna migrazione, nessuna scrittura, solo aggiunte. La build precedente (cliente con più destinazioni) è conclusa e salvata.

Nuova pagina: `/amministratore-anteprima`, dentro l'app (serve l'accesso), non collegata ai menu: si apre dal link. Tutto resta nello stato della pagina e si azzera ricaricando.

## Aziende e locali dell'esempio

| Azienda | Locali |
|---|---|
| ALDER SRL | Bar, Cucina |
| RIPOSATI GIOVANNI SAS | Negozio |
| RIPOSATI GIOVANNI SRL | Ristorante |
| ALBERGO TREVI S.R.L. | Sede operativa, Albergo Trevi, Al Manthia, Sala nuova |

Otto locali in tutto. Per ALDER e i due Riposati riuso i locali già presenti nell'anteprima «Collaboratori»; per ALBERGO TREVI le quattro destinazioni appena create, con gli stessi indirizzi inventati.

## 1. Home dell'amministratore (sola lettura)
In alto «Guarda come» e il filtro **Tutti / azienda / locale** (un solo menu a due livelli: prima l'azienda, poi i suoi locali). Il filtro restringe tutto ciò che sta sotto:
- quattro numeri: speso nel mese, documenti ricevuti, da pagare, ordini aperti;
- grafico «Spesa degli ultimi 7 giorni» e «Prodotti più acquistati» (primi 5);
- elenco «Fatture e documenti» con data, numero, fornitore, azienda, locale e importo.

Nessun comando per creare liste o inventari: al loro posto la riga «Liste e inventari si fanno dentro il locale».

Da sapere:
- La Home di oggi (verificato) mostra lavoro del giorno e venduto; non esiste ancora una versione «acquisti» divisa per locale. L'anteprima la disegna nello stesso stile con numeri inventati.
- Regola già fissata nel progetto: «Ordini: mai totali in euro». La rispetto: gli importi vengono solo da fatture e documenti ricevuti; degli ordini mostro soltanto quanti sono aperti.

## 2. «I tuoi locali»
Sotto la dashboard, schede raggruppate per azienda (nome e P.IVA dell'azienda come titolo del gruppo). Ogni scheda: nome del locale, azienda, indirizzo della destinazione merce e tre numeri: ultima lista, ultimo inventario, ordini aperti. Il filtro in alto evidenzia le schede corrispondenti senza nascondere le altre, così si può sempre entrare in qualsiasi locale.

## 3. Spazio del locale
Toccando una scheda si entra nello spazio di quel locale, nella stessa pagina:
- **barra fissa in alto**: nome del locale, azienda, menu «Cambia locale» (solo i locali a cui si ha accesso, raggruppati per azienda) e «Torna alla panoramica»;
- **menu a gruppi con sottomenu**, come nell'app: Acquisti → Lista della Spesa, Inventario, Ordini fornitore, Ricezione ordini, Prodotti, Fornitori; Documenti → Documenti e saldo, Fatture;
- **contenuto solo di quel locale**: Lista della Spesa e Inventario riusano l'anteprima a schede già esistente, limitata a quel solo locale; le altre voci mostrano brevi elenchi d'esempio filtrati sul locale (per Documenti: sul locale e sulla sua azienda).

Cambiando locale dal menu, la voce aperta resta la stessa e i dati cambiano.

## 4. Collaboratori
«Guarda come»: **Amministratore**, **Giulia** (solo Bar di ALDER, prezzi spenti), **Marco** (Cucina di ALDER e Al Manthia di ALBERGO TREVI, prezzi accesi solo per ALBERGO TREVI).
- Il collaboratore non vede dashboard di gruppo né filtro: solo «I tuoi locali» con i locali assegnati, e lo spazio del locale.
- Importi e prezzi compaiono solo nelle aziende in cui l'amministratore li ha attivati; altrove «Prezzi non visibili». Con Marco si vede la differenza passando da Cucina ad Al Manthia.
- Le voci Documenti e Fatture nello spazio del locale compaiono al collaboratore solo dove vede i prezzi.

## 5. Regole e test
Nuovo file `src/lib/admin-overview-preview.ts`, che riusa `memberSites` e `memberSeesPrices` già esistenti:
- `filterByScope`: Tutti / azienda / locale su documenti e ordini;
- `overviewTotals`: speso, da pagare, numero documenti, ordini aperti per il filtro scelto;
- `groupSitesByCompany`: locali visibili raggruppati per azienda, nell'ordine delle aziende, senza gruppi vuoti;
- `visibleSites` e `showsGroupDashboard`: per ruolo;
- `pricesVisibleInSite`: prezzi sì/no per il locale aperto.

Test: totale «Tutti» uguale alla somma delle aziende; un'azienda uguale alla somma dei suoi locali; un locale conta solo i propri documenti; collaboratore vede solo i locali assegnati e nessuna dashboard; raggruppamento senza aziende vuote; prezzi per azienda (Marco: no in ALDER, sì in ALBERGO TREVI); un locale non assegnato non è apribile.

## Scelte mie
- Filtro unico a due livelli invece di tre menu separati.
- Lo spazio del locale vive nella stessa pagina (non una seconda rotta): così «Torna alla panoramica» e «Cambia locale» non perdono lo stato.
- La Sede operativa di ALBERGO TREVI è un locale come gli altri.
- I documenti d'esempio hanno sempre un locale; nessun documento «di azienda senza locale».
- Nessun collegamento nuovo nei menu dell'app: la pagina si apre dal link.

## Dettagli tecnici
File nuovi:
- `src/lib/admin-overview-preview.ts` e `src/lib/admin-overview-preview.test.ts`
- `src/components/locations/admin-overview-preview.tsx` (panoramica, filtro, schede, «Guarda come»)
- `src/components/locations/site-workspace-preview.tsx` (barra fissa, menu, contenuti del locale)
- `src/routes/_authenticated/amministratore-anteprima.tsx`

File toccati:
- `src/components/locations/locations-tabs-mockup.tsx` — solo se serve, un'opzione in più per mostrare un solo locale senza la scheda «Riepilogo»; il comportamento attuale non cambia.
- `roadmap.md`

Non toccati: la Home vera, i menu veri, Clienti, le altre anteprime, tabelle e funzioni del database, i dati d'esempio della bozza.

## Verifica
- Test delle regole.
- Prova nella bozza a 1280×1800 e 390×844: filtro Tutti → azienda → locale con totali che cambiano; entrata in un locale, cambio locale, ritorno alla panoramica; vista Giulia e Marco con prezzi nascosti o visibili; nessuna richiesta di scrittura.
- Alla fine: file e righe modificati.
