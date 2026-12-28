# Roadmap

## Tare miste in Preparazione
- [x] Somma per tipo, conteggi visibili, riduzione individuale, reset e tara manuale; storico esistente e RPC invariati.
- [x] 126 test superati; somma, diminuzione e reset provati a 1280, 867 e 390 px. Conferma simulata: lordo 9,15 kg, tara mista 0,70 kg, netto 8,45 kg, due contenitori e nessun singolo tareId. Nessun ordine reale modificato.

## Conferma solo peso per pezzi/casse evasi in kg
- [x] Salvataggio protetto e completamento con peso netto positivo, senza inventare quantità preparate; regola applicata senza riscrivere dati operativi.
- [x] Dettaglio, card e stampa allineati; ordinato e peso separati.
- [x] 124 test superati; computer e telefono: 9,15 kg con pezzi/casse vuoti conferma e completa, salvataggi simulati. Helper reale verificato con sessione autenticata per pz/n/cs/cassa. Nessuna scrittura operativa reale; il salvataggio DB completo e lo scarico Danea non sono stati eseguiti.


## Ordine card reale
- [x] Approvato il mockup; stessa sequenza condivisa e modificabile da tutti.
- [x] Salvataggio aziendale protetto e controllo modifiche simultanee.
- [x] Collegamento alle card esistenti: spostamento, sequenza identica in Inventario/Lista, ripristino e categoria provati su computer e telefono con salvataggi simulati; lettura e rifiuti di input/membro errati provati con sessione reale. Nessuna quantità o ordine modificato.
- [x] Settore: mockup in /impostazioni/settori-azienda-anteprima con elenco unico della piattaforma, scelte separate acquisto/vendita e gerarchia Settore → Categoria → Sottocategoria; filtro Settore proposto solo con più settori. Solo stato locale, 3 test e prova su computer/telefono senza scritture.
- [ ] Collegamento reale dei settori dell'azienda: attende l'approvazione del mockup da parte di Andrea.
- [x] Zone interne (bar, ristorante, sala colazione): mockup in /impostazioni/zone-interne-anteprima con uno o più collaboratori per zona (ruoli esistenti invariati) e scelta del titolare Insieme/Divisa separata per Lista e Inventario. Solo stato locale.
- [ ] Collegamento reale delle zone interne: attende l'approvazione del mockup da parte di Andrea.
- [x] Filtro Sottocategoria nella Lista con categorie e filtri attuali conservati: AGRUMI provato in anteprima; 46 test superati.

## 20/12 — Unico fornitore nella Lista
- [x] Con un solo fornitore la quantità resta assegnata a lui anche se la consegna non è in tempo; senza fornitori va sempre in acquisto diretto, senza riscrivere quote o scelte già presenti.
- [x] 96 test superati; su 3 EMME «Sistema» su AGLIO SPAGNA prepara i 5 kg per trevi srl. Richiesta intercettata prima del salvataggio: quantità, ordini e comunicazioni reali invariati.
- [x] Altri 91 test superati; simulazione senza fornitori con quota diretta di 6 kg verificata nella richiesta. La scrittura sfuggita al blocco è stata subito annullata: AGLIO SPAGNA è di nuovo a 5 kg, senza quote né documenti creati.

## 26/12 — Preparazione Blocco 3: «Da dove viene» (lotto e fornitore)
- [x] Pulsante a tutta larghezza sotto «Bilancia» e «Tara», foglio dal basso con lotti disponibili (il più vecchio già scelto), più lotti con quantità e avviso sulla somma, «Altro fornitore» con ricerca in anagrafica o nome a mano. Mai obbligatorio.
- [x] Senza aprire il foglio, alla conferma del peso il lotto più vecchio viene salvato come «proposto»; senza lotti nulla. Stampa e Storico distinguono proposto e scelto.
- [x] Provato a 375 × 667 con PREP-LOTTI-17/18/19 inventati: popup senza scorrimento, stampa aperta (anche con lordo/tara/netto), giacenza identica prima e dopo. 110 test Preparazione superati.
- [ ] Parte visibile al cliente (codice e produttore, mai il fornitore): non in questo blocco, aspetta l'approvazione di Andrea.

## 26/12 — Preparazione in due colonne
- [x] Elenco iniziale con Da preparare / In preparazione; scheda separata Pronti, mantenendo ricerca, arretrati, apertura e stampa.
- [x] Provato a 375 × 667 e 1280 × 1800: colonne affiancate, scheda Pronti, ricerca, selezione stampa, consultazione e ritorno, arretrati e nessuno scorrimento laterale. 101 test Preparazione superati; nessun dato scritto, nessuna pubblicazione.

## 26/12 — Stampa dopo Ordine pronto
- [x] Dopo una chiusura riuscita, anche con avviso al cliente, tornare all’elenco e proporre Stampa / Non ora. Regole di chiusura e stampa esistente invariate.
- [x] Provato a 375 × 667 e 1280 × 1800: ritorno all’elenco, Non ora, stampa dell’ordine corretto, chiusura con avviso e errore senza uscita. 101 test Preparazione superati. Collaudo su ordini d’esempio della bozza, con ulteriori chiusure simulate; nessuna pubblicazione.

## 26/12 — Conferma Preparazione unica
- [x] Esito, avviso facoltativo e nota nella stessa schermata; conferma sotto la nota, nessuna domanda successiva. Nessuna modifica alle regole o ai dati.
- [x] Provato a 375 × 667: parziale 6,5/13 kg, avviso disattivabile, esiti selezionabili senza salvataggio, nota conservata e conferma sotto, non disponibile dal menu. 101 test Preparazione superati. Nessun dato salvato, nessuna pubblicazione.

## 26/12 — Popup Preparazione: disposizione a chiosco (solo layout)
- [x] Schermata principale a 375 × 667 senza scorrere: campo con riga lordo/tara/netto, «Bilancia» e «Tara» che aprono un foglio dal basso, tastierino 40 px, barra «··· / Annulla / Conferma». Nessuna regola o dato cambiato.
- [x] «Mancano X» su due righe, «Cosa dico al cliente?» con comandi fissi in fondo, filtri dell'elenco ordini su una riga. Provato con PREP-CARD-14/15/16 inventati; 1082 controlli come prima, 33 già falliti prima della modifica.
- [ ] «Da dove viene» (Blocco 3): spazio previsto, non mostrato; aspetta l'approvazione di Andrea.

## Foto prodotto — finestra unica
- [x] Migrazione minima permessi foto per operatore applicata solo alla bozza; rimozione solo amministratore.
- [x] Finestra unica Galleria/Carica/Scatta su Lista, Inventario e Prodotti, segnaposto cliccabile e conferma sostituzione.
- [x] Due prodotti/foto d’esempio aggiunti; riutilizzati i tre utenti d’esempio presenti. Browser computer/cellulare: quattro viste, operatore galleria/file e foto propria, amministratore rimozione, trasportatore senza comandi; RPC con sessione reale: operatore ammesso, trasportatore e scollegamento senza foto propria rifiutati. 23 test Vitest + 8 Bun, compilazione OK.
- [ ] Fotocamera/webcam vera: attende collaudo manuale di Andrea su 3 EMME; nessuna email o foto reale toccata.


## 17/12 — Titolari mancanti nelle richieste Riposati
- [x] Su autorizzazione di Andrea, assegnato il titolare registrato ai soli amministratori che hanno creato RIPOSATI GIOVANNI SAS e RIPOSATI GIOVANNI SRL; rilettura confermata. Le richieste restano «In attesa del titolare attuale» finché il rispettivo titolare non preme «Approva accesso»; nessun accesso completato al posto degli utenti.
- [ ] Dopo l’approvazione dei due titolari, il destinatario deve premere «Completa accesso» su ciascuna azienda. La correzione che apre ALDER dopo la conferma è in anteprima; il controllo degli asset del 17/12 non la trova ancora sul sito pubblicato.

## 17/12 — Conferma associazione apre l’azienda corretta
- [x] Verificato il caso ALDER: conferma e appartenenza attiva erano salvate, ma la Dashboard restava sull’azienda precedente. Ora la sola conferma finale seleziona l’azienda associata e ricarica i dati attivi; attesa del titolare, approvazione e rifiuto non cambiano pagina.
- [x] 13 test delle regole superati; collaudo autenticato con scritture simulate su computer e cellulare: nome azienda aggiornato, richiesta conclusa rimossa, accessi reali invariati. Migrazione di sola lettura per restituire l’azienda collegata; pubblicazione necessaria per suitefficio.com.

## 16/12 — Menu e post-it coerenti entrando in Aziende
- [x] Super amministratore: stessa cornice della Home sulle pagine operative, post-it conservati in memoria, Aziende/Richieste/Utenti evidenziati; elenco compatto e blocco demo invariati. Team con permessi limitati invariato.
- [x] Compilazione OK; browser a 1280×1800 e 390×844: menu Home, post-it e selezione Aziende, passaggio al Registro attività e chiusura di Tutto. Accesso e liste simulati solo nella cache del browser, nessuna scrittura reale.

## 16/12 — Azienda e Magazzino/Zone cambiano davvero sezione
- [x] Riprodotto con account disponibile: URL magazzino ma Dati generali ancora selezionato. Schede sincronizzate all’indirizzo anche per ritorno ad Azienda e cronologia; nessuna modifica ai dati.
- [x] 4 test superati; collaudo autenticato a 1280×1800 e 390×844: Magazzino, Azienda, Preferenze, ricarica e Indietro/Avanti, anche dalla card Impostazioni su computer; nessuna scrittura o errore JavaScript.

## 16/12 — Pannello nuovo sul link principale richiesto da Andrea
- [x] /piattaforma mostra la nuova Home con dati reali e menu ridotto; vecchio pannello conservato nel codice, altre pagine e autorizzazioni invariate.
- [x] Compilazione OK e 23 test superati; browser: account non amministratore respinto sul link canonico. Ritorni al Pannello aggiornati nel codice.
- [ ] Collaudo visivo con Andrea super amministratore (account disponibile non autorizzato) e pubblicazione: in attesa della richiesta esplicita.

## 16/12 — Area amministratore a blocchi (piano approvato, tutto in anteprima con dati finti)
- [x] Blocco 1 base: Home a tre domande, menu ridotto, dettagli con grafici e soglia 5, consenso e informativa in bozza.
- [x] Blocco 1 base: post-it privati su ogni pagina (colori, storti, trascinabili con dito, mouse e tastiera, data facoltativa, «Fatto» con archivio e «Riapri»), pagina Post-it.
- [x] Blocco 1 base: Calendario con viste mese, settimana ed elenco; scadenze, cose da fare e promemoria; i post-it con data compaiono da soli; «Prossime scadenze» nella Home.
- [x] Blocco 1 base: animazioni solo CSS (icone «Da fare adesso» solo sopra zero, entrata dei riquadri dei grafici, caduta dei post-it, cambio mese e segni del calendario), ferme con «riduci movimento»; animazione interna dei grafici spenta.
- [ ] Collegamento reale del Blocco 1: aspetta il «collega» di Andrea, ragione sociale e contatto del titolare, revisione legale di consenso e informativa, conferma dei 13 mesi.
- [ ] Blocco 2 denaro (Incassi, abbonamenti, coupon, buoni, offerte): solo pianificato, aspetta la richiesta di Andrea.
- [ ] Blocco 3 marketing (Instagram, Facebook, assistenti): solo pianificato, aspetta la richiesta di Andrea; pubblicazione automatica solo con collegamenti ufficiali Meta attivati da lui.

## 15/12 — Movimento visibile nelle barre e nei menu
- [x] Dopo la schermata di Andrea: movimento delle icone reso più ampio e riconoscibile (5 px di sollevamento, rotazione e ingrandimento); animato anche il solo simbolo TF nella testata, nome e contenuti fermi. «Riduci movimento» continua a spegnere tutto.
- [x] Campanella e carrello animati anche a zero; icone del menu laterale sul computer, della barra mobile e del menu amministratore con lo stesso movimento della Dashboard. Testi, conteggi e dati invariati; «riduci movimento» rispettato.
- [x] Verifica autenticata aggiornata: 9 elementi visibili su computer e 8 su cellulare cambiano effettivamente trasformazione, compreso TF; con «riduci movimento» sono tutti fermi, nessun errore nel browser. L'area amministratore non è raggiungibile con l'account di verifica: il suo menu è controllato nel codice e usa la stessa animazione.

## 15/12 — Animazioni campanella e carrello (solo grafica, nessuna pubblicazione)
- [x] Campanella sopra zero: oscillazione ±6°; carrello sopra zero: ±4° e massimo 1 px. Movimento di 0,9 s ogni 6 s, badge carrello 1→1,08→1 ogni 3 s; badge campanella invariato.
- [x] Riavvio grafico del carrello solo quando aumenta il conteggio; nessun timer JavaScript aggiunto. A zero e con «riduci movimento» tutto fermo. Dati, conteggi, navigazione e resto della testata invariati.
- [x] Collaudo browser: 16 combinazioni con valori di esempio 0/1/3/100, a 390×844 e 1280×800, con e senza «riduci movimento»; verificati movimento/riposo CSS, badge «99+», riavvio all'aumento e stabilità al render/diminuzione. Componenti reali montati in un banco di prova nel browser con cache in memoria, non nella pagina aziendale autenticata. Nessuna scrittura sui dati; 3 test esistenti sui conteggi superati e compilazione OK.

## 15/12 — Lista della Spesa: correzioni dall'uso reale (piano approvato, punto 4 escluso)
- [x] 1: barra, Carrello e riepilogo contano solo ciò che è ancora da inviare; le righe già in ordini inviati restano in lista con «Già ordinato».
- [x] 2: carrello nell'ordine di aggiunta (nuovo dato sulla riga + bozza del dispositivo); cambiare solo la quantità non sposta la riga. Una migrazione solo additiva, applicata all'app solo all'accettazione della bozza.
- [x] 3: dove manca la foto, immagine di galleria adatta al nome solo a schermo (nessun collegamento salvato) e icona neutra per categoria. Non verificata a vista: i dati di esempio della bozza non hanno immagini di galleria; regola coperta da test.
- [ ] 4: ESCLUSO su indicazione di Andrea: invio ordine invariato (stessi passaggi e testi). Non riproporre.
- [x] 5: finestra Carrello con «Da inviare» e «Preferiti senza quantità» a scomparsa (chiuso di default) con aggiunta rapida; Inventario invariato.
- [x] 6: card Home «Lista della Spesa» con lo stesso numero del carrello in testata, nessun numero a zero. Il vecchio conteggio di tutte le liste aperte era solo nella Home precedente (/home-anteprima), ora allineato.
- [x] Prove: 35 test Vitest + 18 Bun; nell'app con l'utente di esempio della bozza a 1280×1800 e 390×844: carrello a zero con ordine già inviato, ordine di aggiunta, preferiti, salvataggio, ricarica, Home = testata. Nessun invio, nessun dato reale toccato.
- [ ] Da vedere con Andrea sull'app reale dopo l'accettazione: righe inviate dentro una lista ancora aperta (caso ALDER), foto proposte su trevi srl, e quale numero vedeva nella casella se il problema resta.

## 12/12 — Pulizia anteprime Lista della Spesa (approvata)
- [x] Eliminati solo i cinque file approvati: le route lista-spesa-anteprima e lista-spesa-testata-anteprima, compact-card-mockup.tsx, header-variants-mockup.tsx e list-header-mockup.tsx. Nessun reindirizzamento; conservati compact-card-demo-data.ts, compact-card-demo-data.test.ts, immagini, componenti condivisi e tutte le altre pagine. Nessuna migrazione, modifica ai dati o pubblicazione.
- [x] Compilazione automatica pulita; 170 prove esistenti superate (28 Vitest, incluse le 3 demo, + 142 Bun), senza modifiche ai test. I due vecchi indirizzi rispondono HTTP 404 e mostrano «Pagina non trovata», senza reindirizzamenti né errori JavaScript. Elenco route rigenerato automaticamente: sole 46 righe rimosse relative alle due pagine; file eliminati: 552 righe, roadmap: 5 righe aggiunte. Lista vera, dati demo e immagini invariati.
- [ ] Apertura autenticata della Lista vera: manca una sessione autorizzata; senza accesso /acquisti/lista-spesa raggiunge correttamente /auth, senza errori JavaScript. Non creati utenti o dati per rispettare il perimetro; controllo del contenuto lasciato ad Andrea.

## 11/12 — Lista della Spesa e Home dal telefono (otto punti)
- [x] 8: «Assegnazione da verificare» e «obiettivo non indicato» non compaiono senza quantità.
- [x] 4: schede con quantità con bordo e fascia verdi (tratteggio = bozza); tinta fornitore invariata.
- [x] 3: messaggi in alto, 2 secondi; errori 7 secondi con chiusura.
- [x] 6: carrello in alto con numero e filtro «Con quantità».
- [x] 2: righe con ordine inviato mostrano quantità vuota e «Già ordinato … · numero ordine» (sola presentazione).
- [ ] 1: spazio per la barra di sistema aggiunto; causa del taglio non confermata, serve la schermata di Andrea o una prova sul telefono.
- [ ] 2: riordinare lo stesso prodotto mentre la lista ha ancora lavoro aperto resta bloccato dalle regole esistenti; decisione di Andrea.
- [x] 5: tolta la parola «(indicativo)»; prezzo breve uguale su tutte le schede.
- [ ] 7: nessuna modifica; suggerimento a schermo facoltativo, se Andrea lo vuole.

## 11/12 — Arrivo merce semplificato (anteprima, dati finti)
- [x] Le due anteprime condividono un elenco senza scelte per riga: differenze solo come etichette, «Conferma ricezione merci» e «Note» in fondo, popup Note (articolo o intero ordine, 4 motivi), vista fornitore aggiornata, «Correggi» nel dettaglio riga. 10 test delle regole; prova a 390×844 (7 righe e pulsanti visibili senza scorrere) e 1280×1800.
- [ ] Da decidere con Andrea prima del collegamento reale: riga con U.M. diversa tra ordine e documento (es. pezzi/kg); a quali motivi esistenti della contestazione agganciare «Quantità o peso errato» e «Problema di consegna».

## 11/12 — Anteprime Arrivo merce compatte
- [x] Ridotta solo la grafica delle due anteprime e le loro intestazioni: a 390×844 si vedono 6 righe complete (nella conferma automatica compare anche l’inizio della settima); pulsanti 36–40 px, nessuno scorrimento orizzontale. Verificate anche a 1280×1800, conferma e segnalazione simulate, foglio problema e vista fornitore; 56 test superati, build OK. Accesso aziendale simulato solo nel browser e scritture bloccate; nessun dato operativo, comportamento o migrazione modificati, nessuna pubblicazione.

## 11/12 — Arrivo merce: conferma unica e «Segnala un problema»
- [x] Fase 1: anteprima con dati finti su pagina separata (/acquisti/arrivo-merce-problema-anteprima) con conferma unica, problemi per riga e per consegna, nota visibile al fornitore, «Correggi» dentro la riga e scheda «Cosa vede il fornitore»; 8 test delle regole e prova su 390×844 e 1280×1800.
- [ ] Fase 2: collegamento ai dati reali (motivi nuovi, segnalazione sull'intera consegna, lettura del fornitore, conferma unica) — attende le correzioni di Andrea sull'anteprima.

## 11/12 — Conferma automatica flessibile (piano approvato)
- [x] Esiti abbinata/differenza/eccedenza alla quantità del DDT; ripresa solo dei carichi automatici e delle righe senza carico, senza doppioni o riscritture dello storico. Interruttore e job ogni 10 minuti invariati.
- [x] Conferma carico accetta pezzi interi in più entro il DDT e quantità in meno uguali al DDT; le righe già così ricevute non sono richieste di nuovo.
- [x] Differenza ordinato/arrivato sulle righe automatiche; Correggi conserva il carico originale. Controllo reale con cliente di esempio a 390 px e su computer: due differenze visibili, correzione salvata/riletta, nessun errore o scorrimento laterale.
- [x] 30 prove automatiche (compresa la copia del caso 17275 e la ripresa del parziale), 29 del carico condiviso, 15 dell'abbinamento e 57 delle regole di schermata. Dati precedenti e interruttore immutati; solo dati di esempio della bozza.
- [x] Due migrazioni additive delle sole tre funzioni approvate: la seconda completa la regola sulle righe già ricevute in meno emersa nelle prove. Nessuna pubblicazione.
- [ ] Applicazione all'app e verifica dell'ordine reale ORD-2026-00016: attendono l'accettazione di Andrea; i dati reali non sono leggibili da questa bozza.

## 11/12 — Confronto cataloghi e galleria
- [x] Anteprima separata per super amministratore, collegata dalla galleria: confronto nomi, suggerimenti, foto già presenti, nomi senza immagini e scelta esplicita simulata; prova con nomi incollati, nessuna lettura o modifica dei cataloghi aziendali.
- [x] 16 test superati; verifica a 1280×1800 e 390×844 di scelta simulata, raccolta Litchi/Mango, nomi incollati, immagini caricate e nessun overflow o errore. Accesso amministratore simulato nel solo browser: l’account disponibile viene correttamente respinto dall’area riservata. Compilazione OK, nessuna pubblicazione.
- [ ] Collegamento ai cataloghi reali e raccolta persistente: attende approvazione dell’anteprima.

## 11/12 — Scorrimento orizzontale colonne prodotti
- [x] Colonne a larghezza fissa, scorrimento orizzontale con trackpad/dito, rotellina sulle intestazioni, Shift+rotellina e frecce sinistra/destra; barre nascoste e scheda laterale conservate. Attivando una colonna viene portata subito in vista.
- [x] Verificati su 2070×1082 e 841×1061: scorrimento con mouse/frecce, colonna Immagine portata in vista (scrittura preferenze intercettata, nessuna modifica reale), nessuna barra o overflow pagina ed errori assenti. 8 test Bun superati; nell’account disponibile tutte le righe entrano in altezza, quindi lo scorrimento verticale con righe eccedenti non è stato esercitato. Nessuna pubblicazione.

## 11/12 — Richiedi immagine e foto del catalogo fornitore
- [x] Pulsante «Richiedi immagine» con modulo esplicitamente in anteprima, nome dalla ricerca/prodotto e dettagli facoltativi; solo stato locale, nessun invio reale.
- [x] Corretto il filtro del catalogo singolo fornitore e della scheda articolo: include anche library_image_id, come il catalogo globale; predicato comune con 3 test. Verificati su 841×1061 e 390×844: richiesta locale, foto reali nel catalogo globale/singolo e nel dettaglio, nessun errore o scorrimento laterale; 20 test superati, nessuna modifica ai prodotti e nessuna pubblicazione.
- [ ] Invio reale delle richieste e raccolta nell’amministrazione: attende approvazione dell’anteprima.

## 10/12 — Immagini subito visibili e ricerca per nome
- [x] Anteprima foto nella scheda senza assegnazione automatica, «Guarda la galleria», suggerimenti dal prodotto e ricerca per nome/parole chiave con categorie visibili; gestione amministratore invariata.
- [x] Verificati su 402×725 e 1280×1800: foto iniziale per Ananas Orsero senza foto, suggerimento Ananas, ricerca «ANANAS COSTA RICA» e «zucchine», stato senza risultati e filtro Latticini; nessun errore o scorrimento laterale, 13 test superati. Nessun salvataggio di foto aziendali e nessuna pubblicazione.

## 10/12 — Immagini iniziali nella galleria reale (approvato)
- [x] Caricate tramite la pagina amministratore le 20 immagini preparate e l’ananas: 21 immagini in 8 categorie, 361.632 byte totali; nessuna associazione o modifica ai prodotti.
- [x] Verificati salvataggio, rilettura delle 21 foto nell’amministrazione e ricerca Ananas dalla scheda prodotto su cellulare. Nessuna pubblicazione necessaria per i contenuti della galleria.

## 10/12 — Suggerimenti e categorie della galleria (solo anteprima)
- [x] Suggerimenti legati al prodotto e categorie visibili per ortofrutta, dispensa, bevande e latticini; 20 esempi isolati, nessun inserimento nella galleria reale. 11 test e verifica a schermo su telefono/computer, senza errori o scorrimento laterale.
- [x] 10/12: aggiunte le immagini iniziali dopo approvazione esplicita di Andrea; ricerca reale Ananas verificata. Suggerimenti e categorie visive restano nell’anteprima, non compresi nell’approvazione del solo caricamento.

## 10/12 — Collegamento reale galleria condivisa (approvato)
- [x] Archivio condiviso protetto, caricamento amministratore e scelta nei prodotti senza copie; foto proprie conservate.
- [x] 29 prove delle regole e autorizzazioni + 8 dell’elenco prodotti; apertura reale della galleria da scheda prodotto su computer e cellulare, modulo amministratore verificato. Nessuna migrazione di foto esistenti o dati demo.
- [x] 10/12: caricamento e rilettura delle 21 immagini approvate verificati con account super amministratore; galleria aperta dal prodotto Ananas su cellulare.
- [ ] Scelta e salvataggio della foto sul prodotto: lasciati ad Andrea per non modificare i prodotti aziendali.

## 11/12 — Ordini telefonici e Preparazione: date e stato condivisi
- [x] Piano approvato: DDT d'origine prima del collegato; senza ora DDT, preparato acceso senza data. Nessuna scrittura a ordini, DDT o stati e nessuna pubblicazione.
- [x] Funzione phoneOrderFacts unica per elenco/dettaglio cliente e fornitore; letture fallite mostrano Riprova. Preparazione usa solo stage riconosciuto, se manca lo tiene fuori dalle tre schede e non prende l'ordine all'apertura; Ordini clienti mostra Riprova.
- [x] 95 prove superate con configurazione isolata (il trasformatore server interferisce con i mock); controllo autenticato su dati di esempio desktop/mobile, stato mancante simulato e Riprova verificato senza scritture.
- [ ] Conteggi e confronto su ordini telefonici reali: i dati accessibili sono quelli separati della bozza (0 telefonici); manca accesso di sola lettura ai dati dell'app. Nessun dato reale modificato.

## 10/12 — Arrivo merce: conferma automatica e abbinamento riga per riga (bozza)
- [x] Piano approvato con le 4 decisioni di Andrea (riga in più separata e mai sommata; conferma per riga; «Correggi» per amministratore e magazziniere senza scadenza; nessun interruttore lato cliente).
- [x] Passo 1: anteprima con dati finti in /acquisti/arrivo-merce-anteprima, provata a schermo su cellulare e computer. Nessun dato reale, chiusura automatica spenta.
- [x] Anteprima approvata da Andrea il 10/12.
- [x] Passo 2: funzione di sola lettura `ddt_order_line_matches` + prove (`python3 tests/ddt-line-matches.py`, ordini PROVA-DDT-01…10 della bozza). Nessuna schermata la usa ancora.
- [x] Passo 3: abbinamento flessibile (codice ripetuto mai fermo; pezzi/casse ordinati e kg ricevuti = abbinata), proposta a schermo e «Conferma carico» sulla funzione condivisa, righe in più con «Carica a parte / Non caricare». Prove: `python3 tests/ddt-line-matches.py` (15) e `python3 tests/receive-shared-match.py --compare tests/receive-shared-match.before.json` (29). Non rilanciate nella bozza perché usano i dati di 3 EMME: tests/receive-rollback*.py, tests/receive-excess-rollback.sql (caso 10 aggiornato: ora carico valido), .lovable/sql/tests/receive_freeze.sql e auto_close_rollback.sql.
- [x] Passo 4: conferma automatica per riga sulla funzione condivisa (solo righe «abbinata», le altre restano aperte), ora di partenza con «consegna registrata», segno «Confermata automaticamente» in elenco, dettaglio e arrivo merce, «Correggi» con rettifica. Interruttore spento. Prove: `python3 tests/receive-auto-confirm.py` (20), più le 15 e le 29 dei passi precedenti; controllo a schermo su cellulare e computer.
- [x] «Correggi»: amministratore e operatore del cliente (deciso da Andrea il 10/12; l'operatore fa le veci del magazziniere), senza scadenza.
- [x] Ordine aperto solo da una riga in più: resta così (deciso da Andrea il 10/12).
- [ ] Prove a mano di Andrea su 3 EMME prima di accettare: receive_freeze e auto_close_rollback (in rollback).
- [ ] Accettazione e pubblicazione: le decide Andrea. La tabella di fotografia non è servita ed è stata lasciata fuori.

## 09/12 — Amministrazione senza dati dimostrativi
- [x] Nascondere sezioni demo dal menu e dal contenuto anche con link diretto; togliere campanella finta. Dati e autorizzazioni reali invariati; 18 test superati.
- [ ] Collaudo a schermo con un amministratore di piattaforma: l'account disponibile viene rimandato all'accesso riservato.

## 09/12 — Pannello «Da fare adesso» e Controllo come unico registro (bozza, solo anteprima)
- [x] Tabella unica di traduzione del registro (sei azioni, nome tecnico leggibile per le altre) con prove; anteprime con dati finti di Pannello, Registro e Ordini di oggi nel menu «Anteprime». Pannello e Registro veri invariati, nessuna scrittura.
- [ ] Collegamento vero: attende l'ok di Andrea. Avvisi e assistenza non hanno ancora tabelle; pagina vera degli ordini da decidere.
- [ ] Segnalato, non corretto: `disattiva_membro` viene registrata anche quando la disattivazione non ha effetto; `riattiva_membro` non è scritta da nessun comando dell'app.

## 09/12 — Libreria condivisa delle immagini dei prodotti (bozza, solo anteprima)
- [x] Risposte in sola lettura su dove vivono le foto, dove si vedono, come si riconoscono i prodotti e chi può cambiarle (piano approvato).
- [x] Anteprima con dati finti: /piattaforma/libreria-immagini (libreria, proposte, importazione) e /libreria-immagini-anteprima (scelta dal prodotto, caricamento ottimizzato, proposta). Regole pure in src/lib/image-library.ts con test. Nessuna tabella, nessun file salvato.
- [ ] Conteggio vero delle foto di Trevi Fruit (numero, peso, doppioni): non leggibile dalla bozza; solo lettura, con l'ok di Andrea.
- [x] 10/12: approvato e realizzato archivio reale con caricamento ottimizzato a 512 punti, categorie libere e collegamento prodotto→immagine senza copie. Proposte e importazione delle foto precedenti restano fuori da questo intervento.

## 09/12 — Icone dell'app sul telefono
- [x] Icona separata «Amministrazione» (fondo ocra, S blu) per le pagine /piattaforma, apertura diretta sull'area riservata; solo dichiarazioni, nessuna cache. Non pubblicato; installazione su telefono vero non provata.
- [x] Anteprima in /piattaforma/icone-app (menu Gestione, solo super amministratore): immagine e nome per le due icone, Suitefficio e Amministrazione, con prova sul telefono finto; nulla viene salvato.
- [ ] Parte reale delle icone (salvataggio delle immagini e icone servite a tutti): attende l'ok di Andrea sull'anteprima.

## 09/12 — Card attività della Home: numero e descrizione (solo anteprima)
- [x] Anteprima con dati finti in /home-attivita-anteprima: Lista della Spesa conta solo la lista con consegna oggi o futura, avviso «Lista di ieri da chiudere» al posto del numero, descrizione sempre visibile; stesso criterio per Preparazione e Consegne. Regole pure in src/lib/home-activity-preview.ts, 6 test, verificata a 390 e 1280 px. Home vera e database invariati.
- [ ] Collegamento vero: attende l'ok di Andrea (richiede di cambiare la lettura della Home e di reintrodurre la descrizione tolta l'8/12).

## 09/12 — Notifiche push, Fase 2 (in bozza, non pubblicata)
- [x] Anteprima con dati finti in /impostazioni/notifiche-anteprima: interruttore per azienda, stati del telefono, tipi di avviso per ruolo (amministratore, operatore, trasportatore), dispositivi con «Scollega», notifica di prova finta, guida iPhone/Android riusata; 10 test sulle regole, verificata a 390 px. Nessuna tabella, funzione, Firebase o invio reale.
- [x] 09/12: anteprima aggiornata ai sei tipi; separati In consegna e Consegnato, default approvati, sorgenti simulate e test di deduplicazione/autore. Verifica campi Incassi e piano tecnico aggiornato, nessun collegamento reale.
- [x] 09/12 parte reale nella bozza (piano approvato, limiti accettati: autore escluso solo per eventi Hub; Preparato solo da DDT): migrazioni 0158/0159, cinque tabelle con permessi espliciti, RPC personali, quattro agganci aggiuntivi con errori assorbiti, sezione reale in Impostazioni. Invio spento. 66 prove sul database della bozza + prova a schermo come trasportatore di esempio; nessuna prova su aziende reali.
- [x] 20/12: Firebase collegato e invio diretto autorizzato da Andrea; registrazione vera del telefono e consegna su evento, senza storico. Ricezione e suono sui telefoni reali restano al collaudo di Andrea.
- [ ] Bozza da non accettare né pubblicare finché Andrea non lo chiede: accettandola gli agganci iniziano a riempire la coda nell'app, sempre con invio spento.

## 07/12 — Abbonamento fornitori con Stripe (piano approvato)
- [x] 09/12: segnaposto Fase 1 su primo pagamento/rimborsi successivi, fine accesso dopo rimborso, prova già usata e ritorno senza prova; proposte da confermare e 11 domande aperte. 32 test passati, verifica telefono/computer con esempi e accesso piattaforma simulato, nessuna scrittura operativa. Tolto il nuovo collegamento dal profilo Vendo reale.
- [x] 08/12 sera: anteprima attivazione autonoma (Diventa fornitore, registrazione simulata, annullamenti/rimborsi, regole, notifiche, revoca e storico), nessun collegamento a Stripe o modifica alle autorizzazioni reali; 27 prove delle regole e verifiche computer/telefono, pannello piattaforma verificato con accesso simulato.
- [ ] Fase reale NON approvata: attende il via libera esplicito di Andrea e le risposte alle 11 domande. Nessuna tabella, funzione DB, Stripe o modifica a Vendo/registrazione reali, ordini, DDT o Danea in questa Fase 1.
- [x] 08/12: piani mensile/annuale mostrati prima della richiesta nel profilo Vendo; approvazione invariata, collegamento all'anteprima, nessun pagamento. 15 test e verifica computer/telefono con dati simulati, senza inviare richieste reali.
- [x] Fase 1: anteprima con dati finti in /piattaforma/abbonamenti (solo super admin) e /abbonamento-anteprima (pagina del fornitore + avviso Home); regole pure in src/lib/subscription.ts con test. Niente database, niente Stripe.
- [x] Risposte di Andrea alle 8 domande ricevute e applicate all'anteprima (prezzi iniziali, annuale in un addebito, tolleranza 7 giorni, dati fiscali e testi prima del pagamento, solo titolare/amministratori).
- [x] Scheda «Fatture da emettere» nell'anteprima piattaforma (promemoria, emissione in Danea).
- [ ] Fase 2 fatture: Andrea indica quale azienda emette le fatture dell'abbonamento, come ogni fornitore abbonato riceve il codice cliente Danea, e se va bene abbinare per codice+importo+data con conferma a mano nei casi ambigui.
- [ ] Andrea conferma l'importo annuale mostrato (239,88 € = 19,99 × 12, calcolato da me).
- [ ] Fase 2: Andrea attiva Stripe in prova dalla chat principale (non possibile da questa bozza).
- [ ] Fase 3: tabelle, funzioni e pagine vere con interruttore spento ed esenzioni; controllo nelle funzioni che creano ordini solo con il sì esplicito di Andrea.
- [ ] Fase 4: collaudo in prova solo su 3 EMME. Fase 5: pagamenti reali solo su decisione di Andrea.

## 08/12 — Attività della Home personalizzabili singolarmente
- [x] Ogni attività è un riquadro separato: interruttore proprio e spostamento in qualsiasi punto della Home, solo tra le pagine già autorizzate; vecchie preferenze conservate, migrazione 0157, 38 test e prove SQL annullate su 3 EMME. Percorso mobile verificato con dati simulati: spostamento e spegnimento di Consegne, rilettura e nessun errore. Non pubblicato.

## 07/12 — Grafici Home e accessi duplicati
- [x] Quattro grafici apribili con grafico ingrandito e dettagli già letti; «Vai a» rimosso su telefono e computer. Verificati apertura/chiusura, valori giornalieri e stato vuoto a 390/1803 px con account dimostrativo; 7 test superati, nessuna scrittura operativa o pubblicazione.

## 07/12 — Ordini da controllare: come sistemarli
- [x] L'avviso sparisce da solo quando il cliente registra l'arrivo o l'ordine non è più aperto (prima restava per sempre); regola unica per elenco Ordini clienti e home.
- [x] Pulsante «Segna come controllato» per il fornitore, con conferma: toglie solo l'avviso, registra chi e quando; ordine, DDT e merce invariati.
- [x] Andrea ha deciso «Chiudi il resto» per gli articoli non ordinati. Anteprima con dati finti in /ordine-da-controllare-anteprima (abbinamento a mano + articolo in più), 4 test sulle regole.
- [ ] Collegare l'anteprima ai dati reali (tocca chiusura automatica e carico): solo dopo l'approvazione di Andrea.

## 07/12 — Home per ruolo e personalizzabile (in bozza, non pubblicata)
- [x] Regola unica dei blocchi nel database, andamento economico per periodo, più venduto per U.M. con primi 10, attività con dati reali, Attenzione urgente/informativa, Cassa «In arrivo», «Personalizza Home», confronto in /home-anteprima; controlli sui permessi e prove a schermo con i tre ruoli sui dati di esempio.
- [x] Rieseguiti home_blocks.sql e home_amounts.sql su 3 EMME l'08/12: esiti attesi e annullamento completo.
- [ ] Cassa (dato e permesso «vede la cassa») e consegne del singolo trasportatore: servono dati che oggi non esistono.
- [ ] Togliere la Home precedente (tenuta solo per il confronto) quando Andrea approva quella nuova.

## 12/12 — Prova tramogge: comando luce e suono
- [x] Pagina «Prova tramogge» (/tramogge-prova, pulsante dalla pagina Tramogge, solo amministratore con «Vendo»): un pulsante grande per tramoggia attiva, quantità (10) e unità modificabili, «Ultimo comando inviato: da chi, a che ora».
- [x] Migrazione 0174 (solo aggiunte): hopper_test_commands, invio con controllo amministratore nel database, scadenza 15 secondi, durata 5000 ms. Nessun effetto su ordini, Preparazione o Danea.
- [x] Porta GET /api/public/tramogge/comando: stessa chiave, sola lettura, contatore separato (60/min): 35 letture di fila senza 429, 401 senza chiave, null dopo la scadenza.
- [x] Provato nella bozza con dati di esempio: prova annullata (.lovable/sql/tests/hopper_test_commands.*), 4 test sulle regole, clic a schermo e lettura dalla porta.
- [ ] Da fare da Andrea dopo accettazione e pubblicazione: prova con la scheda vera su trevi srl; il programma Arduino deve ricordare l'ultimo id eseguito e scegliere luce/suono da codice_scheda.
- [ ] Rieseguire la prova annullata su trevi srl dopo l'accettazione (oggi la tabella esiste solo nella bozza).

## 03/12 — Postazioni e coda delle tramogge
- [x] Mockup con dati finti in /tramogge-postazioni (link dalla pagina Tramogge): postazioni, pulsante «Invia alle tramogge», coda, display e nuova risposta della porta; 10 test sulle regole. Nessuna tabella, funzione o porta reale toccata; non pubblicato.
- [x] Mockup aggiornato alle decisioni di Andrea: postazione scelta dal dispositivo (temporanea), ordine sulla scheda solo mentre è aperto, nessuna coda, «Libera postazione» dell'amministratore, segnale ogni 15 s e liberazione dopo 2 minuti, lampadina per tramoggia; 12 test.
- [x] 04/12 Versione reale approvata da Andrea: postazioni, presenza del preparatore, scelta della postazione in Preparazione, chiave e tramogge per postazione (chiave e T1–T4 di trevi srl su «Postazione 1»), nuova risposta della porta con soli campi aggiunti. Prova annullata con 16 gruppi di controlli attesi, 14 test sulle regole, compilazione OK. Non pubblicato.
- [ ] Aggiornare il programma Arduino (ordine null = tutto spento, ordine.assegnazione per il buzzer, righe[].da_preparare, tramogge[].accesa, ordine.consegna) e provare le altre tre lampadine: lato Andrea.
- [ ] Controllo a schermo di Tramogge e Preparazione e lettura con la chiave vera: serve un accesso da amministratore di trevi srl, non disponibile in questa sessione.
- [ ] La lampadina nelle righe di Hub resta per azienda (non per postazione): da rivedere solo quando ci sarà una seconda postazione.

## 02/12 — Note per prodotto (cliente e fornitore)
- [x] Nota della card copiata sulla riga d'ordine alla creazione (tre funzioni), preferenza per articolo con «Ricorda per i prossimi ordini», «Nota per i clienti» del fornitore in scheda prodotto e visibile al cliente collegato; limite 120 caratteri; scarico Danea accorciato con «…» e segnalato.
- [x] Prove annullate su 3 EMME: comportamento senza nota identico prima/dopo sulle tre funzioni; 21 controlli sulle nuove regole attesi; 9 + 24 test superati. Non pubblicato.
- [ ] Limite reale del campo Note di Danea: da verificare da Andrea con un import di prova.
- [ ] Controllo a schermo (card Lista, scheda prodotto, vetrina) con un accesso di 3 EMME: non disponibile in questa sessione.

## 01/12 — Chiusura automatica accesa per trevi srl
- [x] Su richiesta di Andrea attivazione alle 21:55: al primo controllo 25 ordini già consegnati chiusi retroattivamente senza carico (0 carichi, 0 movimenti, 0 lotti), nessun ordine «da controllare».
- [ ] 3 ordini telefonici rimasti per il limite di 25 a passaggio: attesi al controllo successivo.

## 01/12 — Importa da Danea da foglio (.ods/.xlsx/.csv)
- [x] Elenco Prodotti di Danea accettato accanto all'XML, anteprima nuovi/aggiornati/invariati/da togliere, rimozione degli assenti solo con scelta esplicita (spenta con file parziale), nota in Prodotti sugli invii vuoti. Prezzi e fornitori mai scritti dal foglio.
- [x] 15 test superati, prova con annullamento su 3 EMME (12 controlli attesi), build OK. Non pubblicato.
- [ ] Prova a schermo con il file .ods reale di Andrea: non disponibile in questa sessione; nessuna importazione eseguita su trevi srl.

## 30/11 — Codici cliente nel blocco DDT telefonico
- [x] Con phoneDoc nascoste le righe d'ordine duplicate e la sola nota automatica; codice cliente da purchase_order_items.product_code con abbinamento univoco sul codice fornitore DDT. Annulla ordine invariato.
- [x] Migrazione 0129 in sola lettura, 48 test superati e build OK; abbinamenti reali DDT 16848 verificati senza scritture sugli ordini.
- [ ] Verifica visiva con un account autorizzato su un ordine telefonico: la sessione 3 EMME disponibile non ha questi ordini.

## 30/11 — Prelievo DDT senza ordine da Trevi Incassi
- [x] Pulsante e sei periodi nel riquadro «DDT da abbinare», procedura di salvataggio condivisa con il push, soli clienti con relazione attiva e nessun aggiornamento dei documenti esistenti.
- [x] 80 test Vitest + 9 test Bun superati; eliminati i 71 DDT automatici non abbinati. Prelievo reale «Oggi»: 38 trovati, 3 nuovi, 35 clienti non collegati; seconda prova: 0 nuovi, 3 già presenti. ALDER 16840 presente.
- [ ] Controllo visivo del riquadro con un accesso dell'azienda fornitrice: la sessione disponibile appartiene solo a 3 EMME e non può aprire Ordini clienti.

## 29/11 — PDF e menu Documenti e fatture
- [x] PDF del singolo documento richiesto al click a Trevi Incassi dopo controllo del codice cliente e del documento non annullato; messaggi 404/429/503 e link firmato mai salvato o loggato. Estratto PDF ancora disattivato.
- [x] «Documenti e saldo» rimosso dalle voci Acquisti, rotta e codice conservati; 22 test superati, build OK e menu mobile verificato. Apertura PDF reale non eseguita senza un documento contabile di prova.

## 28/11 — Anteprima Documenti e saldo clienti
- [x] Correzione destinatario: mockup per il cliente con i propri documenti, saldo da pagare per fornitore e scaduti, senza registrazione incassi.
- [x] Voce spostata nel menu Acquisti, disponibile anche a chi non vende.
- [ ] Collegamento ai dati reali solo dopo l'approvazione del mockup.

## 28/11 — Eccedenza DDT kg approvata
- [x] Migrazione 0123 applicata, esito esplicito e validazione richiesta; nessun cambiamento a Danea, ponte Incassi o contestazioni.
- [x] 93 test vitest superati; 12 casi SQL in rollback su ordini temporanei di 3 EMME: peso 1,55 kg, prezzo 3,50 €/kg, residuo zero, nessuna contestazione, idempotenza e rifiuti verificati. Checksum invariati, nessun dato temporaneo residuo. Schermata verificata a 1280/392 px con DDT simulato, nessuna conferma reale; build OK.

## 27/11 — Chiusura riga all'estremo destro
- [x] Nella vista Righe degli Ordini fornitore i tre puntini passano prima e la freccia «Chiudi riga» resta l'ultimo pulsante a destra, così il tocco per richiudere non apre il menu azioni.
- [x] 43 test vitest + 10 node:test superati, build OK; su telefono (392 px) freccia a x=323 contro x=287 dei tre puntini, menu azioni ancora apribile e riga richiusa con un tocco, nessuna scrittura.

## 26/11 — Svuota quantità senza lista salvata
- [x] Rendere il comando disponibile anche prima del primo salvataggio; conferma obbligatoria, quantità locali vuote e U.M./fornitori invariati.
- [x] 40 test superati e build OK; su 3 EMME pulsante visibile su telefono/computer, conferma apribile/annullabile e bozza locale 5 svuotata con conferma senza salvare acquisti.

## 26/11 — Liste già scaricate in Danea
- [x] Escludere dalla Lista operativa le liste già scaricate, conservando residui, acquisti diretti da completare e storico; nessuna scrittura operativa.
- [x] 37 test superati e build OK; nessuna modifica a database, RPC, Danea, invii o ricezione.
- [ ] Controllo a schermo su 3 EMME: manca una sessione autorizzata dell'azienda di prova; lasciato ad Andrea, nessuna prova su ALDER o Trevi.

## 24/11 — U.M. configurate nella card fornitore
- [x] U.M. configurate prima del testo manuale; KG riassociato al suo ID solo con Salva esplicito, quantità e ordini esistenti invariati. 63 test superati; su 3 EMME la modifica propone «Chilogrammo (kg)», verificata senza salvare.

## 24/11 — Luogo e frasi negli ordini fornitore
- [x] Frasi e indirizzi liberi salvati separatamente per singolo fornitore, senza mostrarli negli ordini degli altri fornitori; 16 test superati, nessuna scrittura operativa o invio.
- [x] Nella matita del singolo ordine: indirizzi aziendali attivi, ritiro, testo libero e salvataggio facoltativo per gli ordini successivi; ordini inviati e impostazioni aziendali invariati. Il testo manuale non eredita il collegamento dell'indirizzo della Lista.
- [x] 15 test superati e verifica desktop/mobile su 3 EMME delle scelte locali, senza premere Salva, creare ordini o inviare comunicazioni.

## 23/11 — Ordini per fornitore dal Carrello
- [x] Mantenere la schermata approvata e ricollegare il salvataggio del Conferma, la generazione del singolo ordine, l'invio B2B/multiplo e la condivisione non B2B con note e consegna reali.
- [x] Verificare compilazione, 51 test e schermata reale desktop/mobile su 3 EMME senza creare ordini né inviare comunicazioni.
- [x] Orari della modifica consegna a passi di 30 minuti; ultimo orario del fornitore riproposto nel prossimo ordine, altrimenti preferenze aziendali. 10 test superati e selettore verificato desktop/mobile su copia grafica non inviata, senza scritture.
- [x] Nella finestra fornitori: prodotti omessi con motivo, errori di salvataggio, comando per correggere la card e chiarimento che Chiudi non invia né annulla. Verifica reale 3 EMME: AGLIO SPAGNA 5 kg senza assegnazione visibile; due fornitori pronti; Sistema/Chiudi e mobile verificati senza scritture o invii.
- [x] Card riaperta: la quantità già confermata resta assegnabile ai fornitori; Cartoleria Viva apre quantità/U.M./Salva anche con i 5 kg modificabili. 51 test e build OK; clic verificato con risposta simulata, nessuna scrittura reale.
- [ ] Collaudo operativo finale di Andrea su 3 EMME: il primo aeroplanino crea e invia davvero l'ordine; nessuna prova automatica dell'assistente.

## 21/11 — Assistenza e proposte degli utenti
- [x] Mockup: pulsante in ogni pagina aziendale per assistenza o miglioramento, schermata facoltativa e richieste locali dimostrative.
- [x] Mockup super admin: filtri, dettaglio, risposta e stato delle richieste nella pagina Assistenza; nessun invio o dato reale.
- [x] Quattro test superati; flusso utente desktop/mobile e gestione admin con permessi simulati verificati senza errori JavaScript.
- [ ] Collegamento reale, notifiche e conservazione delle richieste: fase successiva soggetta ad approvazione.

## 30/10 — Barra laterale comprimibile
- [x] Pulsante nella barra (schermi grandi): compressa a 72 px con sole icone e nomi al passaggio del mouse; preferenza locale del dispositivo (src/lib/sidebar-collapse.ts + app-shell.tsx). 7 test helper, build OK; anteprima autenticata Trevi: 240→72 px, sotto-voci della sezione in corso raggiungibili, preferenza conservata dopo ricaricamento e ritorno a 240 px. Corretto anche l'apertura automatica del gruppo quando una sezione è raggiunta dall'indirizzo (dipendenza dell'aggiornamento). Nessuna migrazione, nessuna pubblicazione.

## 30/10 — Tendina fornitori nelle card della Lista
- [x] Card con fornitore proposto (stella, nessuna quota) chiuse come quelle con quote: riga «NOME (proposto) ▾» (src/lib/supplier-brief.ts + shopping-list-card.tsx). 7 test helper e typecheck OK; anteprima autenticata Trevi in sola lettura: ALLORO IT A MAZZI compatto (338 px) con «GERMANO (proposto)», PEPERONI IT apre la sezione (525 px), AGLIO SPAGNA mostra «CATARINACCI 3 cs · GARBAGLIA 2 cs». Nessuna scrittura, nessuna pubblicazione.

## 30/10 — U.M. d’acquisto nella Lista
- [x] U.M. prodotto e preferita proposte sulle card senza scelta salvata; manuali riconoscono gli ID via lettura/RPC 0098. B2B, collegamenti, quote e documenti invariati; salvataggio configurazione invalida le letture Lista.
- [x] 53 test superati, build OK; verifica autenticata mobile su 3 EMME: apertura BASILICO e menu U.M. senza scritture/errori. Non pubblicato.
- [ ] Collaudo salvataggio/rilettura con U.M. proprie: Andrea su 3 EMME, che oggi non ha configurazioni product_purchase_units; l'assistente non modifica dati operativi. Il BASILICO 1847 di Trevi resta verificato solo in lettura (cassa preferita).

## 29/10 — Configurazioni operative facoltative
- [x] Inventario: migrazione 0097 rimuove blocchi per confezioni/U.M. magazzino mancanti; quantità/U.M. reali e snapshot versione 1, equivalenti NULL senza conversione. Chiusura anche con vuoti/non confrontabili; autorizzazioni e storico invariati. Lista già consente acquisti senza conversione tramite conferma quantità: nessun cambio al flusso ordini.
- [x] Configurazioni magazzino raccolte nei dettagli facoltativi, riferimento Danea rimosso dal conteggio. 55 test superati, compilazione OK; anteprima autenticata: 130 Conferma singole, riepilogo della bozza esistente 1,5 cassa da confermare con 0 bloccati, dettagli richiudibili; nessuna quantità scritta/confermata, nessuna pubblicazione.
- [ ] Conferma e chiusura effettive con rilettura: collaudo manuale di Andrea su 3 EMME; l'assistente non modifica dati operativi né conferma la bozza Trevi presente.

## 28/10 — Verifica mirata Conferma tutto / Chiudi inventario
- [x] Verifica read-only: vuoti non salvati a zero nel percorso attuale, conferma singola presente, RPC collettiva distinta dalla chiusura; riepilogo insufficiente e attesa fissa delle bozze da correggere.
- [x] Piano approvato alle 07:37 UTC e implementato solo nei sei file elencati: comandi separati, riepilogo preventivo tutte le card, top 10 in U.M. magazzino, rosso oltre 50%, note facoltative, attesa effettiva bozze e U.M. per card. Nessuna migrazione o pubblicazione.
- [x] 50 test superati (25 Vitest, 25 Bun); build OK. Anteprima autenticata: 130 conferme singole e due comandi distinti; riepilogo vuoto 115 prodotti/130 card e ritorno al conteggio verificati senza scritture. Riepilogo pieno verificato con dati inventati isolati a 1280/813/390 px, nessun errore React. Nessuna conferma/chiusura reale.
- [ ] Collaudo operativo affidato ad Andrea su 3 EMME: conferma, rilettura e chiusura con quantità di prova. L'assistente non modifica dati esistenti.

## 28/10 — Fase 2: scheda fornitore, conversioni e Inventario
- [x] Piano e conteggi approvati 28/10 06:05 UTC: 8 trasferimenti, 7 esclusioni diagnosticate, 14 preavvisi e 171 vuoti.
- [x] Diagnostica conversioni incoerenti/confezioni ambigue e filtro U.M. senza confezione. Controllo finale invariato: 7 legacy, 114 confezioni mancanti, 14 preavvisi e 171 vuoti; 37 conteggi e 68 eventi storici.
- [x] Migrazioni 0089–0095 e schede semplificate: patch, eredità U.M., conversioni verificate, preavviso fornitore, costo indicativo Danea e quantità magazzino fotografata. Danea/XML non modificati; nessuna pubblicazione.
- [x] 27 test Vitest + 72 regressioni + 15 calendario/condivisione passati; compilazione OK. Schermate e letture senza scritture; accesso a 3 EMME dalla sessione Trevi respinto correttamente.
- [ ] Collaudo salvataggio/rilettura e generazione 3 EMME: affidato ad Andrea come richiesto; non eseguibile dall'assistente senza autorizzazione a scritture di prova. Nessun invio reale.

## 27/10 — Inventario: azzeramento e scorrimento
- [x] Distinti svuotamento bozze e riapertura autorizzata; quantità locali ripulite e letture aggiornate dopo successo, rifiuto conserva i valori. Azzeramento reale lasciato ad Andrea: il vecchio ciclo 3 EMME ha un ordine inviato e non può essere riaperto.
- [x] Soglie separate e ancoraggio automatico escluso dall’area inventario; 18 test superati, verifica mobile autenticata di comandi e scorrimento senza azzeramenti operativi. Nessuna migrazione o pubblicazione.

## 22/10 — Lista: nuovi acquisti dopo generazione (solo anteprima)
- [ ] Nascondere intestazione e freccia su cellulare e computer; piano in preparazione.
- [ ] Separare quantità nuove immediatamente dopo generazione riuscita, senza attendere invio o consegna; fallimento conserva la vista. Ordini, residui e bozze conservati e recuperabili. Attendere approvazione delle modifiche strutturali. Nessuna migrazione, scrittura operativa o pubblicazione.

## 19/10 — Progettazione esecutiva collaboratori 2A
- [x] Preparare SQL integrale di protezioni, gestione e storico e inventario live di funzioni/policy che scrivono appartenenze e ruoli. Proposta completa: 1 writer diretto, 1 indiretto, 6 policy (4 di scrittura), verifica tecnica locale isolata; nessuna migrazione, assegnazione o scrittura operativa.
- [ ] Applicazione 2A bloccata: attende approvazione SQL completo ed eccezione SECURITY INVOKER per i trigger antifalsificazione. Assegnazione titolare, collaudi reali e pubblicazione richiedono autorizzazioni separate.
- Requisiti futuri: Magazziniere avvia/conteggia ma non chiude/riapre inventario generale; Compratore crea/modifica/conferma AD ma non annulla; Preparatore invariato.

## 18/10 — Ruoli aziendali e reparti
- [x] Fase 1 mockup: Azienda → Collaboratori (anteprima): invito, 6 profili combinabili, permessi per pagina/azione, prezzi, fornitori, eccezioni per fornitore, reparti, liste per reparto con cambio rapido e ordine consolidato. Solo dati inventati.
- [ ] Fase 2 (database e permessi reali): attende approvazione mockup e verifica dipendenze con Inventario, Lista, Ordini.


## 18/10 — Preparazione con dati reali
- [x] Fase 1 approvata: Preparazione reale e stampa; mantenere mockup e test originali.
- [x] Sviluppo Fase 1: Preparazione separata, conferme, storico, preparatore, versioni e firme sorgente, stampa singola/multipla; mockup e test originali conservati. Migrazioni 0074/0075 applicate; grant client sola lettura verificati. 22 test nuovi + 6 mockup + 17 Danea superati; build OK. Nessuna scrittura operativa: preparazioni/righe/eventi tutti a zero.
- [ ] Collaudo completo Fase 1 bloccato: 3 EMME solo acquisti, /operativo torna alla Panoramica e non esistono ordini ricevuti di prova. Lettura RPC con vero utente 3 EMME riuscita e membership estranea respinta; salvataggio/rilettura, concorrenza reale, dettaglio e stampa visiva richiedono un'azienda venditrice di prova autorizzata. Non modificare la configurazione aziendale senza nuovo via.
- File Fase 1: nuovi preparation-panel.tsx (737), preparation-print.ts (44), preparation.ts (133), preparation.functions.ts (36), preparation.test.ts (127), preparation.functions.test.ts (71); operativo.tsx (52), preparation-guide.ts (131), AGENTS.md, src/lib/AGENTS.md, roadmap.md. Migrazioni generate 0074 (103) e 0075 (3), tipi e metadati generati; piano aggiornato al punto di controllo. Nessun file di esportazione Danea modificato.
- [ ] Fase 2 bloccata: attende verifica della Fase 1 e nuova autorizzazione esplicita. Non modificare export Danea, non chiamare endpoint reali, non alterare scarichi/storici/numerazione. Voce AI esclusa, nessuna pubblicazione.

## 18/10 — Completare Preparazione
- [x] Analisi e piano del solo mockup Preparazione approvati.
- [x] Mockup /operativo: ordini inventati, filtri, preparatore, quantità e pesi separati, conferma/correzione righe, mancanti, riepilogo, pronto, dialogo simulato e guida. Sei test superati; build OK; percorso completo verificato in anteprima autenticata, immagini e layout 1280/390 px. Nessun collegamento ai dati operativi, nessuna pubblicazione.
- File: operativo.tsx (47 righe finali); nuovi preparation-demo-data.ts (120), preparation-demo-data.test.ts (64), preparation-mockup.tsx (542), preparation-guide.ts (74); AGENTS.md (+1 regola); roadmap.md (+6 righe rispetto all'inizio del lavoro).

## 17/10 — Rimanda ordine sulle card
- [x] Verifica read-only: mancava il collegamento al singolo ordine B2B in sola consultazione; link consegna inadatti. RLS venditore presente; apertura card operativa registra il visto. 00004/00005 B2B già visti e scaricati, nessuna modifica; adattamento approvato 17/10 06:41 UTC.
- [x] Pulsante sulle card inviate e riuso finestra non B2B; B2B nella pagina Ordini clienti, consultazione specifica separata dalla navigazione aziendale, ingresso auth con ordineB2b validato e ritorno alla destinazione; controllo is_order_supplier prima delle letture RLS, cache per utente, messaggio neutro assente/non autorizzato. 24 test pass; compilazione automatica OK. Anteprima autenticata 3 EMME: 3 pulsanti, copia link, sette canali, acquirente escluso, ordine inesistente, ingresso senza sessione conserva ID; 390 px senza overflow o errori. Zero scritture operative tentate; impronte ordine/righe/scarichi 00003/00004/00005 identiche prima/dopo. Nessuna pubblicazione, comunicazione o blocco SQL.
- [ ] Accesso riuscito e ritorno dopo login password con vero utente fornitore: richiede account/ordini di prova autorizzati, mai Trevi. Conferma effettiva reinvio e storico non B2B: collaudo manuale di Andrea su nuovi dati 3 EMME, nessuna azione dell'assistente.

## Condivisione ordini — anteprima, rilascio coordinato non autorizzato
- [x] Correzioni autorizzate 17/10: 0071 aggiunge solo copia_testo al vincolo; messaggio distinto per Lista chiusa dopo rifiuto RPC e letture RLS, nessuna modifica alle funzioni SQL. 17 test pertinenti superati; anteprima autenticata: selezione canale/chiusura senza conferma, nessun errore; app pubblicata /auth HTTP 200, flussi pubblicati non collaudati con scritture. Tutti e cinque gli ordini invariati per impronta completa prima/dopo. Nessun invio, link o ordine creato dall'assistente.
- [x] Analisi sola lettura e elenco incoerenze: ORD-2026-00003/00004/00005 di 3 EMME hanno status inviato e send_status da_inviare. Nessuna correzione operativa.
- [x] Migrazione additiva 0070: confirm_non_b2b_order_share, undo_non_b2b_order_send_confirmation, order_share_history; ruoli nel DB, audit, idempotenza sotto lock e protezione degli eventi audit da inserimenti client. manage_purchase_order invariata; nessun backfill.
- [x] Finestra unica Lista/Ordini con sette canali, destinatari, note, link solo espliciti, conferma manuale, reinvio e storico; avviso U.M. diversa e stato unico con incoerenza persistita visibile. 280 test pass; build OK. Browser autenticato: ordine 00003, anteprima/reinvio, selezione sette canali e chiusura senza scritture, link ancora zero e audit invariato.
- [ ] Collaudo manuale A/B: Andrea su nuovi dati di prova 3 EMME, primo invio/reinvio/rettifica/storico e chiusura Lista ancora da verificare prima di aprire l'app ad altri clienti. Attendere il suo via, nessuna azione al suo posto.
- [ ] Permessi admin/operatore: da verificare prima di aprire l'app ad altri clienti; servono sessioni reali di entrambi i ruoli su 3 EMME. Lettura anteprima autenticata non prova autorizzazione alle scritture.
- [ ] Isolamento aziende e autorizzazioni storico: da verificare prima di aprire l'app ad altri clienti; servono due utenti reali in aziende di prova e ordini di prova, mai Trevi o altre aziende reali.
- [ ] Esclusione B2B: da verificare prima di aprire l'app ad altri clienti; controlli DB/candidati letti, ma rifiuto RPC con JWT reale su fixture B2B di prova non eseguito.
- [ ] Idempotenza UUID e concorrenza: da verificare prima di aprire l'app ad altri clienti; client di test con JWT reale e stessa/differenti chiavi, chiamate simultanee su fixture 3 EMME autorizzate. Non usare client privilegiato. Test con JWT e rollback resta non disponibile negli strumenti attuali.
- [ ] Rilascio coordinato e blocco legacy: proposta .lovable/deferred/block_legacy_non_b2b_send.sql fuori dalle migrazioni automatiche, hash della funzione corrente e diff limitato al rifiuto non B2B. Blocco: autorizzazione rilascio e collaudo SQL. Nessuna pubblicazione, invio o ripristino reale.

## Lista della Spesa — card uniformi con Conferma
- [x] Controlli quantità condivisi in Lista, da valutare e non ancora inserite: Conferma/Invio espliciti, matita, tasti rapidi senza autoconferma e avviso prima di cambio lista/generazione. Funzioni e database invariati. 269 test pass; build automatica OK. Browser con sessione reale e scritture bloccate: inserimento/uscita senza scrittura, errore conserva quantità, generazione bloccata con modifica pendente; 1280/390 px senza overflow. Nessuna pubblicazione o scrittura operativa.
- [ ] Conferma riuscita e creazione delle tre modalità da verificare integralmente su ambiente/dati di prova autorizzati: non eseguite sul database operativo condiviso.

## Inventario — barra fissa di conferma
- [x] Spostare l'unico comando «Conferma inventario» in basso alla finestra, sopra la navigazione mobile; conservare bozza, comportamento e permessi. Verificati 1280/390 px, scorrimento, ultime card e finestra Storico sopra la barra; build automatica OK. Typecheck separato non disponibile nei segnali automatici. Solo anteprima, nessuna pubblicazione o modifica dati.
- [x] Aspetto della barra: banda blu notte (token sidebar) con scritta chiara centrata a tutta larghezza, «Bozza salvata» sopra in piccolo; verificato 1280/390 px, barra fissa dopo lo scorrimento e ultima card libera; build automatica OK, non pubblicata.
- [x] Stessa barra fissa per la Lista della Spesa: «Conferma lista» con il riepilogo dei prodotti sopra, comando in fondo all'elenco sostituito dalla barra, pulsante in alto lasciato com'è; verificati 1280/390 px con scorrimento fino in fondo e nessuna sovrapposizione alla navigazione; build OK, non pubblicata.

## Inventario — filtri, contatori e stampa
- [x] Parte 1: regola unica delle card (Preferiti = stella prodotto o card; stato, ricerca, zona, categoria, sottocategoria, fornitore combinati); riepilogo filtrato card/prodotti; «Trovato in» per ricerche escluse; Stampa vista attuale Rapida/Dettagliata + Stampa tutto l'inventario; avviso conferma con filtri. Solo anteprima.
- [ ] Parte 2: U.M. nella card Inventario — solo analisi consegnata, in attesa di decisioni.

## Fatto
- [x] Prodotto ↔ Fornitori: `product_supplier_links`, coda riconciliazione Danea, funzioni protette, sezione Fornitori nella scheda prodotto (nessuna regola automatica di priorità tra costo Danea e costo manuale)
- [x] Vista inversa Fornitore → Prodotti forniti: tab nel dettaglio fornitore, ricerca/filtri, modifica condizioni, attiva/disattiva, preferito, associazione multipla, apertura scheda prodotto (unica fonte `product_supplier_links`, scritture solo via RPC esistenti)
- [x] Mockup Inventario solo frontend: impostazioni zone una tantum, vista operativa e conteggio rapido responsive con dati fittizi e stato locale

## Prossimi passi
- [x] Controllo andamento prezzi: registro append-only `supplier_price_observations` + stato corrente `supplier_price_series` (chiave azienda monitorante + fornitore + referenza, product_id solo sulla serie), scritture solo via `record_price_observation` agganciata agli eventi sorgente (import Danea, modifica listino, cambio listino assegnato, costo manuale, carico confermato) e mai alla lettura del catalogo; `equal` senza tolleranza; backfill solo prima osservazione per serie reale; UI icona € in Catalogo e Inventario — verificato in app (catalogo e inventario, propagazione ai preferiti, nessun duplicato a prezzo ripetuto)
- [ ] Riorganizzare la navigazione in Panoramica → Acquisti/Vendite/B2B/Impostazioni, aggiungere selettore azienda e preferenze persistenti per utente e azienda su visibilità e ordine di menu e dashboard; migrazione approvata con regole basate sull'appartenenza esistente, includere i test incrociati menu/dashboard, persistenza, cambio azienda, ripristino e divieto Danea ai non amministratori
- [x] Mockup KDS Inventario solo frontend: tabellone generale fisso indipendente dai filtri, avanzamenti locali, navigazione visuale touch e completamento simulato
- [x] Compattare il mockup KDS su desktop e smartphone e mostrare foto prodotto esclusivamente dimostrative, senza nuova logica immagini
- [ ] Test reale con 2-3 fornitori e prodotti in combinazioni diverse
- [x] Formula del fabbisogno approvata: `max(0, necessario + scorta minima − disponibile)`, multiplo applicato solo dopo
- [x] FASE A: parametri magazzino del prodotto (`product_stock_settings`: scorta minima, multiplo di riordino, U.M. di riferimento, giorni di copertura) — solo valori manuali
- [x] FASE B: Inventario (zone configurabili + zona predefinita automatica, sessioni generali o per zona, conteggio per prodotto+zona, chiusura immutabile, rettifiche append-only, giacenza = ultimo conteggio valido + rettifiche)
- [x] FASE A/B: test superati (mai contato, contato a zero, due zone, sessione parziale, chiusura immutabile, rettifiche + e −, giacenza complessiva, parzialmente contato, scorta minima, multiplo) senza dati di test residui
- [ ] Notifiche: badge, avvisi contestuali, notifiche vere (per ultime)
- [ ] Futuro (non ora): motore di previsione del fabbisogno e suggerimento acquisti con spiegazione del calcolo; FASE A/B devono solo non bloccarlo
- [x] FASE C — Lista della Spesa + assegnazione fornitori: riga manuale e da Fabbisogno, suggerito vs deciso con snapshot, ripartizione senza redistribuzione automatica, residuo e stati, avviso (non blocco) sotto minimo fornitore con accettazione registrata, nessuna riga doppia, nessun arrotondamento automatico alle confezioni del fornitore (proposta da confermare), conferma bloccata se un'assegnazione non è traducibile nell'U.M. d'acquisto
- [ ] Test reale della Lista della Spesa con 2-3 fornitori e confezioni differenti
- [x] FASE D (piano): ordine fornitore con destinazione di ricezione, dichiarazione di consegna, confronto ordinato/consegnato, contestazioni per riga, carico merce come unico evento che aumenta la giacenza, lotti/provenienza interni + lotto produttore opzionale, registro movimenti append-only compatibile con Inventario
- [ ] Rinviato alla fase Vendite: finestra di 30 minuti dopo la conferma di scarico del trasportatore (conferma o contestazione del cliente, conformità per decorrenza, collegamento al pagamento)
- [x] FASE D — tre modalità fornitore (registrato B2B, link esterno tokenizzato senza account, completamente esterno compilato dall'operatore) con unico modello dati; catena ordinato → dichiarato → verificato → caricato; solo il carico verificato crea lotto e movimento; pagina pubblica del link eventualmente successiva
- [x] FASE D — riconciliazione conteggio fisico ↔ lotti: differenza = giacenza fisica − somma disponibilità teoriche dei lotti, non attribuita e visibile come anomalia; nessuna assegnazione automatica (no FIFO, no fornitore inventato); schermata di riconciliazione eventualmente successiva
- [x] FASE D — implementata e verificata (19 test superati, dati di prova annullati): ordini fornitore, consegne dichiarate, confronto, contestazioni, carico merce, lotti, movimenti append-only, riconciliazione visibile + 19 test
- [ ] FASE D — pagina pubblica del link fornitore: prova reale su smartphone con un fornitore non registrato
- [x] Inventario reale: UI KDS collegata alla logica esistente (snapshot sessione, preferiti aziendali condivisi, apertura/chiusura solo amministratore, conteggio agli operatori, un solo inventario generale con avanzamento per zona) — verificato con 15+ test e prova su desktop e smartphone
- [ ] Modello prodotto commerciale ↔ referenze fornitore: separare prodotto venduto al cliente, referenze d'acquisto (anche più dello stesso fornitore), priorità di approvvigionamento ordinabile e facoltativa, disponibilità commerciale indipendente dai fornitori; piano tecnico prima di qualsiasi migrazione
- [ ] Disponibilità commerciale del prodotto (disponibile / su ordinazione / temporaneamente non disponibile) manuale e indipendente da giacenza e fornitori; semantica di ordinabilità fissata ora, applicata dal futuro modulo ordini clienti
- [ ] Priorità di approvvigionamento `sourcing_priority` ripetibile e facoltativa; migrazione del vecchio `is_preferred` a priorità 1 senza sincronizzazione automatica; verificare tutti i punti di lettura di `is_preferred` prima di rimuoverlo

- [ ] U.M. e prezzi: distinguere U.M. base prodotto, U.M. acquisto referenza fornitore, U.M. ordinabili dal cliente, U.M. di riferimento del prezzo, conversioni indicative e quantità/peso effettivo della preparazione. Il prezzo resta riferito a una sola U.M. (es. €/kg); le conversioni non determinano il totale definitivo. Il futuro modulo ordini/preparazione dovrà distinguere quantità richiesta → preparata/pesata → fatturabile → importo definitivo (totale solo come stima prima della preparazione).
- [ ] Vincolo documentato: tutti i listini di un prodotto sono interpretati rispetto alla stessa U.M. prezzo (products.price_unit_id); product_prices non modificato. Conversione prodotto/U.M. esplicitamente esatta o indicativa, mai dedotta dall'U.M.
- [x] Più U.M. d'acquisto per la stessa referenza fornitore (KG · CASSA · SACCO), U.M. predefinita facoltativa (purchase_unit_id può restare NULL), conversioni opzionali e mai obbligatorie
- [x] Nessuna falsa equivalenza fabbisogno ↔ acquisto: senza conversione certa non calcolare equivalente, copertura, residuo o eccedenza; fabbisogno e decisione d'acquisto restano due dati separati
- [x] Acquisti → Prodotti come vista operativa dello stesso catalogo (nessuna seconda anagrafica): griglia riusata con colonne d'approvvigionamento e scheda prodotto unica a tab Prodotto | Vendita | Acquisto | Inventario, con tab iniziale dipendente dal contesto (Vendite → Vendita, Acquisti → Acquisto)
- [ ] Colonne aggregate della griglia prodotti (U.M. acquistabili, priorità, giacenza, fabbisogno): intervento successivo dedicato
- [ ] Inventario come griglia configurabile (stesse preferenze user_grid_preferences): stati Mai contato/Da controllare/Confermato/Da ricontare, riconta append-only con storico, segnalazione Non conforme senza impatto sulla giacenza, Da proporre per acquisto, preferito dalla scheda, barra filtri principale + filtri avanzati, colonne acquisto/fabbisogno in sola lettura
- [ ] Non conforme storicizzato nelle inventory_count_entries append-only (quantità segnalata facoltativa, coerente con U.M., non superiore alla quantità fisica, nessun impatto sulla giacenza) e Da proporre per acquisto come segnalazione persistente del prodotto leggibile dalla Lista della Spesa senza creare righe o ordini automatici
- [ ] Proposte d'acquisto: una sola proposta aperta per prodotto/azienda con storico delle segnalazioni successive (prima e successive date/autori e note), risoluzione automatica solo alla conferma della Lista della Spesa, risoluzione manuale con motivazione, nuova proposta dopo una risolta
- [x] Inventario: workspace unico prima/dopo il conteggio; stella riferita al prodotto controllato e non alla preferenza fornitore; adozione catalogo senza doppioni; verificati desktop/smartphone e separazione tra preferito prodotto e priorità fornitore; test PATATE BIANCHE multi-fornitore rinviato perché nei dati attuali ha una sola referenza

- [ ] Inventario: definire popolazione unica "prodotti gestiti" usata da Conteggio, Fabbisogno e Lista della Spesa (verifica adozione catalogo prima di modificare le query)
- [ ] Inventario: prezzo in sola lettura + link "Apri prodotto → Acquisto"; chiarire quale U.M. usare per la giacenza

## Rifiniture future (flusso Acquisti, da non toccare ora)
- [ ] Link fornitore: la sola riapertura dopo l'invio crea automaticamente una seconda consegna in bozza per il residuo; valutare creazione solo su azione esplicita
- [ ] Contestazione consegna: la finestra "Risolvi" propone "Rettifica la quantità" come default; valutare "Accetta come dichiarato" o nessun default
- [ ] Lista della Spesa: riconfermare una lista già confermata non cambia nulla ma scrive comunque una voce "shopping_list.confirm" nel registro attività

## Inventario — Passo 2 (in attesa di via)
- [ ] Schede ultimo inventario: stato bloccato con sfondo ocra e tutti i comandi operativi disabilitati; dopo “Sblocca quantità” riattivare solo i comandi compatibili con lo storico chiuso
  - [ ] Prima dell’implementazione verificare funzione e dati della rettifica esistente, compatibilità dei pulsanti quantità e portata globale/singola dello sblocco
- [ ] Storico conteggi della sessione (tutte le conferme e correzioni, sola lettura)
- [ ] Dopo la conferma: finestra "Conteggio completato" → Vai al Fabbisogno / Resta nel Conteggio (nessuna aggiunta automatica alla Lista)

## Inventario come sessione persistente (analisi, in attesa del via)
- [x] "Conferma inventario" al posto di "Conferma visibili invariati"; popup "Inventario incompleto" con 2 azioni (Riprendi e inserisci / Conferma inventario e vai alla Lista della Spesa); vuoti restano non contati
- [x] Fabbisogno facoltativo (aiuto), non obbligatorio per arrivare alla Lista della Spesa

## Lista della Spesa (piano a passi)
- [x] Passo 1: barra operativa, filtri, ordinamento, foto/categoria/B2B, Aggiungi prodotti multiplo, riepilogo
- [ ] Passo 2: prezzo e totale (in attesa del via)
- [ ] Passo 3: stampe Lista e ordine (in attesa del via)
- [ ] Passo 4: modifica ordini in bozza (richiede modifiche DB, in attesa del via)
- [ ] Passo 5: integrazione ordine inviato + filtri Ordini fornitori (in attesa del via)
- [ ] Da decidere: prodotto in lista senza quantità decisa (oggi il DB richiede > 0)
- [x] Inventario → Lista della Spesa: prodotti da valutare + "Termina valutazione" persistente
- [x] Semaforo Inventario (verde/giallo/rosso)
- [x] Correggi conteggio con semaforo rosso, anche da “Visualizza inventario” (rettifica con riferimento al conteggio) + campi bloccati con rosso
- [ ] Analisi separata dei 113 avvisi di sicurezza preesistenti (dopo test del ciclo)

- [x] Ripristino barra fissa ricerca/filtri (soglia = altezza reale riquadro sticky)
- [x] Compattare la parte superiore Inventario: stato nel riepilogo generale, stampa accanto ai filtri, barra principale e menu stati, descrizioni duplicate rimosse (in attesa di approvazione; «Sblocca quantità» resta dov'è)

- [ ] Lista della Spesa Step 1: card stile Inventario (in attesa decisione su quantità acquisto in U.M. fornitore)
- [x] Step 2 modello dati Lista/Ordini/Consegne (quantità + U.M. d'acquisto + fornitore)
- [ ] Step 2 aperto: righe senza equivalente non entrano nel Carico Merce (open_goods_receipt) — serve decisione dell'utente
- [ ] Step 2 aperto: stato ordine con equivalente valutato ancora in kg (2 cs su 3 con 30 pz caricati = consegnato) — da decidere
- [x] Lista della Spesa: apertura immediata su inventario (anteprima senza creare liste, creazione alla prima azione)
- [ ] Lista della Spesa: Step 1 card (in attesa del via)
- [ ] Lista della Spesa: analisi approvata prima dell’unificazione in una sola area prodotti e della gestione U.M. B2B/manuali; nessuna implementazione finché l’utente non dà il via

- [ ] Lista: Conferma atomica anche su «Da valutare» — fatto, prove dal vivo da fare
- [ ] Lista: U.M. fornitore solo nelle ripartizioni, «Altra U.M.» per non B2B (dopo A)

## Lista della Spesa — Preferiti e ordine Trevi (30/09)
- [x] Stella Lista = stesso Preferito dell'Inventario (lettura reale su tutte le card)
- [x] Stella nella finestra «Aggiungi prodotti» (il preferito alimenta i prossimi Inventari, non la Lista)
- [x] Verificare PATATE BN IT preferito sì/no nel database
- [x] Verificare percorso BASILICO A MAZZI → ripartizione Trevi → conferma Lista → ordine

- [ ] Ordini da inviare: riquadro, dettaglio, modifica consegna/note, preferenze consegna, precompilazione chiusura Lista (nessun invio reale)

- [x] Ciclo concluso: Inventario e Lista puliti, Storico inventari per sessione, pagina Ricezione ordini (verifica a ciclo verde/arancione reale ancora da fare)

- [ ] Inventario: definire sblocco card dopo invio ordini e aggiornamento con Carico merce (in attesa conferma utente)

- [ ] Inventario modificabile + Lista «Da controllare» + banner ordini inviati (piano in attesa di approvazione)
- [ ] Da decidere: Lista divisa per reparti/ruoli (es. ristorante: vino, carne, pesce)
- [ ] Da decidere: U.M. libera in inventario con resto (casse + bottiglie) per chi ordina

## Ordini cliente – modifica completa (in corso)
- [x] Modifica righe/quantità prima del lucchetto (RPC con controllo concorrenza), storico modifiche
- [x] «Chiedi modifica» dopo lucchetto, accetta/rifiuta lato fornitore
- [x] Badge «Modificato» + righe prima/ora lato fornitore
- [x] Pulsante «Chiama il fornitore» (telefono ordini nei dati aziendali), tel:/Copia, «Nuovo ordine»
- [x] Annullamento fornitore dopo export Danea: promemoria + storico motivo
- [x] Prove a schermo complete
- [x] U.M. di magazzino passo 1: fondamenta database (nessun cambiamento visibile)
- [x] U.M. di magazzino passo 2: scheda prodotto (U.M. magazzino, confezioni, conversioni in stock_conversion_factor, filtro da completare)
- [ ] U.M. di magazzino passo 3: Inventario usa solo stock_unit_id — piano approvato, non implementare prima del passo 2
- [ ] Passo futuro: migrare scorta minima/multiplo/Fabbisogno alla U.M. di magazzino (decidere il significato dei numeri)
- [ ] U.M. di magazzino passi 2–5: scheda prodotto, carico merce, inventario, Lista (in attesa di via)

## U.M. di magazzino — Passo 3 (completato)
- [x] Inventario legge solo products.stock_unit_id (descrittore, nessuna logica matematica); danea_um solo informativa; vecchio selettore U.M. eliminato; conteggio salvato in U.M. magazzino con fattore 1; giacenza NULL ("—"/Da verificare) senza baseline valida, mai zero implicito; prodotti senza stock_unit_id visibili come "U.M. da impostare", non confermabili, bloccanti alla chiusura; storico mai convertito; allows_decimals non letto dall'Inventario

## Fase 3 — Memoria fornitori abituali (in attesa del via)
- [ ] Memoria dei fornitori abituali tra Liste successive
- [ ] Memoria delle U.M. preferite per fornitore
- [ ] Memoria dell'acquisto diretto abituale
- [ ] Rispetto della deselezione volontaria del fornitore anche dopo sblocco e riconferma
- [ ] Assegnazione automatica della quota quando si spunta manualmente un fornitore con U.M. diversa ma conversione valida
- [ ] Non copiare le quantità delle Liste precedenti

## Modello 2 (card = prodotto + collegamento fornitore) — Tappa A in preparazione
- [ ] Regola aggiuntiva 0038: add_product_to_open_inventory inserisce in inventory_session_products tutte e sole le card visibili da inventory_cards_for, ciascuna con il suo product_supplier_link_id (stessa regola dell'avvio sessione) + prova dedicata rollbackata; idempotente (aggiunge solo card mancanti, mai doppioni sessione+prodotto+ubicazione+link); card già presenti mai rimosse/aggiornate fino alla chiusura; dettagli in /mnt/documents/Integrazione_TappaA_aggiunta_prodotto.md

## Rinviato
- [ ] Controllo delle confezioni intere nel database — oggi il vincolo è verificato solo dal frontend (il DB controlla U.M. e conversioni): una chiamata diretta alla funzione DB potrebbe proporre 2,5 casse. Quando esisterà un'impostazione «Confezione intera obbligatoria» per prodotto o fornitore, valutare il controllo nel DB. Non blocca la pubblicazione attuale.

## 12/10 — Lista della Spesa semplice (anteprima, NON pubblicare)
- [x] ★ automatica fornitore unico (trigger + allineamento dopo verifica numeri)
- [x] Spunta visiva senza quantità; deselezione prima della quantità salvata
- [x] Priorità deselezione > manuale > B2B > memoria (se non contrasta ★) > ★ > unico
- [x] Contatori sempre visibili + contatori Preferiti
- [x] U.M. B2B pubblicate nelle card «Non in lista»
- [x] 42 prove + test/typecheck/build + schermate; resoconto

## 12/10 — Ultime correzioni autorizzate (solo anteprima)
- [x] Filtri smartphone: ricerca dedicata e due righe scorrevoli in shopping-list-panel.tsx; menu provati, pagina senza overflow.
- [x] Spunta e quota con scelta coerente: chooseListDestinations condivisa, memoria valida (anche più fornitori), poi stella, poi unico; «Come l'ultima volta» già prima della quantità; deselezioni e conflitti conservati.
- [x] Diagnosticata lentezza: richieste per card e riletture duplicate, presenti anche nel bundle pubblicato. Raggruppate letture quota diretta/prezzo/preferenze; cache React Query 60s per evitare riletture immediate. A 390 px prima 16,11/9,76s, dopo stabilizzazione 8,64/9,87s; richieste REST 170–175 → 107–114. A 1280 px prima 3,68/5,48s, dopo 4,88/3,10s. Rimangono RPC per prodotto: non promettere tempi fissi, dipendono dalla rete; prova durante aggiornamento codice esclusa dalle misure finali.
- [x] Test automatici, segnali typecheck/build e schermate 390/1280; resoconto unico. Non pubblicato, nessuna migrazione, nessuna scrittura sui dati operativi nelle verifiche.

## 12/10 — Lettura unica card Lista (solo anteprima, non pubblicare senza via)
- [x] Funzione di sola lettura `shopping_list_cards_bundle` (0047/0048) e card collegate
- [x] Confronto identico su 41 righe 3 EMME; richieste misurate prima/dopo
- [ ] Pubblicazione: in attesa del via dell'utente

## 12/10 — U.M. di acquisto per fornitore (solo anteprima)
- [x] Card parte nell'U.M. predefinita del fornitore unico/★ se quella attuale non è sua
- [x] Quantità già salvate incompatibili: avviso e correzione con conferma esplicita
- [x] «Genera ordini»: «U.M. di acquisto da correggere — X vende in …»
- [ ] Pubblicazione: in attesa del via dell'utente

## 12/10 — Matita e annullo conferma in «Genera ordini» (solo anteprima)
- [x] Lettura 0049 (sola lettura): stato conferma e dati della quota nell'anteprima
- [x] Matita: quantità + U.M. del fornitore, salvataggio atomico esistente, avviso cambio U.M. senza conversione
- [x] «Annulla conferma» persistente con la funzione esistente
- [x] Spiegazione avviso Basilico a mazzi in cs
- [ ] Pubblicazione: in attesa del via dell'utente

## U.M. di magazzino — da valutare, nessun cambio autorizzato
- [ ] 0251 UOVA CONF. (trevi srl): magazzino cs, Danea nr. Nessuno storico da preservare: cambio futuro da valutare. In attesa di autorizzazione.
- [ ] 0288 ALLORO (trevi srl): magazzino mz, Danea nr. Da valutare dopo il prossimo inventario completato; i conteggi storici in mz restano invariati; nessuna conversione non documentata. In attesa di autorizzazione.

## 13/10
- [x] Parte A Inventario: riepilogo «Vista attuale» (card da contare/contate/mancanti/%)
- [x] Parte B Prodotti: viste Acquisti/Vendite (in anteprima, non pubblicata)

## 13/10 — Pagina Prodotti per attività dell'azienda (solo anteprima)
- [x] Fase 1: dettaglio prodotto — Vendita solo se vende, Acquisto solo se acquista, Inventario sempre; «Stato» solo se vende; scheda non disponibile → Prodotto.
- [x] Fase 2: colonne/filtri/azioni per capacità azienda, poi ruolo; azioni vetrina/U.M. vendita solo vista Vendite; preferenze con colonne non ammesse ignorate.
- [x] Fase 3: rimando /vendite/prodotti ↔ /acquisti/prodotti senza cicli.
- [ ] Futuro: «Importa da Danea» oggi richiede `company_sells` (controllo server in danea.functions.ts, l'import nasce come catalogo di vendita/listini). Valutare l'import del catalogo Danea anche per aziende solo Acquisti (es. 3 EMME). Regola non modificata.
- [ ] B2B 3 EMME: verificare a schermo Acquisti → Catalogo fornitori → Trevi (nessuna modifica). Correzioni «Cliente associato»/articoli in attesa di autorizzazione.

## 14/10 — Inventario: aggiunte al conteggio, stelle, filtri (solo anteprima)
- [x] Una sola barra filtri; zone abituali in menu a tendina
- [x] Nell'Inventario solo la stella del prodotto (stella della card nascosta, dati invariati)
- [x] «Tutti»: card fuori sessione con «Aggiungi al conteggio»; avvio «Inventario completo» (amministratore)
- [x] Ricerca nei cataloghi fornitori: «Aggiungi al conteggio» (admin+operatore, inventario aperto) / «Aggiungi ai miei prodotti» (solo admin)
- [ ] RIMANDATO: segnalazione prodotto mancante all'amministratore (nome, quantità, nota/foto), senza creare prodotti né bloccare la chiusura. In attesa di autorizzazione.
- [ ] Pubblicazione: in attesa del via dell'utente


## 14/10 — Ripristino filtri fissi Inventario (solo anteprima)
- [x] Ripristinati gli stessi filtri insieme alla ricerca rapida durante lo scorrimento; verificati Inventario reale 3 EMME, menu Filtri e passaggio a Tutti, schermi 390/718/1280 px senza overflow. 21 test superati, build automatica OK. Nessun conteggio o dato operativo scritto, nessuna pubblicazione.

## 14/10 — Card Inventario più strette (solo anteprima)
- [x] Griglia a larghezza automatica: card strette (250 px) quando sotto il nome non c'è nulla da leggere, più larghe (320 px) quando almeno metà delle card in vista ha scritte; tutte sempre della stessa misura. «Zona abituale: nessuna» sostituita da «+ zona»; nome a tutta larghezza con comandi a destra, immagine e scritte sotto, badge di stato su riga propria. Verificato 390/848/1480 px: 3 card per riga a 848 px (257×315 tutte uguali), campo quantità, «Conferma» e +1 +3 +5 +10 interi. 198 test, typecheck pulito, build OK. Nessun dato toccato, nessuna pubblicazione.

## 14/10 — Parte alta compatta e Card / Righe (solo anteprima)
- [x] Parte alta compatta durante lo scorrimento, senza duplicare ricerca e filtri; selettore Card/Righe sempre raggiungibile.
- [x] Righe a due fasce a 390/607 px, una riga a 1280 px; stessi comandi e protezioni delle card.
- [x] Vista ricordata localmente per utente, azienda e dispositivo, fallback Card; bozze, U.M., ricerca e filtri conservati cambiando vista.
- [x] 31 test pertinenti e build automatica OK; verificati 390/607/1280 px, entrambe le viste prima/dopo scroll, nessun overflow o errore a schermo. Typecheck separato non disponibile nei segnali automatici. Nessuna pubblicazione. Durante la prova una bozza temporanea è stata salvata dall'autosalvataggio esistente e poi rimossa; nessun conteggio confermato.

- [x] 14/10 — Inventario: «Tutti» mostra anche gli articoli dei fornitori collegati (Mostra altri), ricerca su tutte le card, «Togli i filtri» quando la vista è vuota (solo anteprima)

- [x] 14/10 — «Genera ordini»: menu Luogo con indirizzi aziendali attivi + «Altro indirizzo…», precompilazione Lista → ultimo ordine → Preferenze → indirizzo principale di consegna; update_draft_order accetta address_id (solo anteprima)
- [ ] Futuro (non approvato): Consegna/Ritiro sull'ordine; campo pickup_address_id separato per indirizzi del fornitore; creazione e modifica bozze per entrambe le modalità

## Acquisto diretto come documento (AD-AAAA-NNNNN)


- [x] Quota acquisto diretto: salvataggio automatico con ripartizione del residuo ai fornitori e avviso di quantità superiore (eccedenza ammessa, riga «da verificare») — anteprima, non pubblicato
- [x] Acquisto diretto come ordine normale (Fase 1): spunta in testa, «Chi acquista», data e luogo nella finestra Genera ordini; un solo pulsante «Genera ordini selezionati» che conta fornitori + diretto; campo buyer_label nel documento AD — anteprima, non pubblicato
- [ ] Acquisto diretto Fase 2: stampa e condivisione del documento AD
- [ ] Acquisto diretto Fase 3: pagina con link per inserire peso netto/lordo, prezzo e dati di carico (non B2B)
- [ ] Acquisto diretto Fase 4: pagina di conferma ricezione con spunta dei prodotti ritirati/consegnati
- [x] Fase 3: carico merce da acquisto diretto confermato (quantità, U.M., peso, prezzi effettivi)
- [x] Fase 4: storico, consultazione e stampa dei documenti
- [ ] Foto dello scontrino: sviluppo successivo
- [x] Fasi 1 e 2 acquisto diretto: documento AD, bozza, conferma e annullamento (anteprima, non pubblicato)
- [x] 15/10 — «Prima di generare gli ordini»: elenchi «Prodotti (N)» aperti per fornitori e acquisti diretti, eccedenza solo con U.M. uguali, rilettura all'apertura; ARANCE: quota diretta non salvata (solo anteprima, in attesa di controllo)
- [x] 15/10 — Finestra «Prima di generare gli ordini» adattata a 390/768/1280 px; eccedenza = «Assegnato» con avviso (stato riga nel DB); regola permanente sulle prove in AGENTS.md (solo anteprima, in attesa di controllo)

- [ ] Acquisto diretto come ordine normale: incluso in «Genera ordini selezionati» (conteggio 3), stessa spunta dei fornitori, destinatario facoltativo (collaboratore / fornitore senza anagrafica) — in attesa di approvazione piano
- [ ] AD: stampa e condividi (come ordini non B2B)
- [ ] AD: pagina esterna da link per il collaboratore/fornitore non B2B: peso netto, lordo, prezzo, dati utili al carico
- [ ] AD: pagina conferma ricezione con spunta prodotti ritirati/consegnati → carico merce e inventario
- [x] Fase A Genera e invia (anteprima, non pubblicato): B2B inviati subito, non B2B condivisione, AD creato, riepilogo esiti con riprova

- [x] Scarico ordini B2B in Danea: sviluppo completato in anteprima (non pubblicato, nessuna postazione ordini creata). In attesa: prova su archivio Danea di test.

## Prezzi variabili fino allo scarico Danea (autorizzato, solo anteprima)
- [x] Fase 1: ultimo aggiornamento reale del listino + orario abituale e testo per azienda
- [x] Fase 2: messaggio prezzi al cliente (Catalogo fornitore, ordine prima dell'invio)
- [x] Fase 3: prezzo del listino corrente allo scarico, storico righe esportate, coerenza con blocco
- [x] Fase 4: pagina Danea con ultimo aggiornamento, avvisi, prezzi da verificare
- [ ] Resoconto, schermate e istruzioni prova Danea (non pubblicare)

## Danea — dopo i prezzi variabili
- [ ] Invio prodotti Danea tutto-o-niente (oggi prodotti e U.M. si salvano prima dei prezzi).
- [ ] Stampa dell'ordine con messaggio prezzi indicativi.

## Pagina fornitore esterno (link consegna) — 17/10
- [x] Mockup pagina /consegna/{token} approvati (desktop tabella + mobile righe compatte con spunta)
- [x] Pagina fornitore esterno rifatta: intestazione cliente/data/indirizzo/note, righe compatte con spunta obbligatoria, dettagli espandibili (prezzo, tara, lordo, netto, lotto, descrizione alternativa, note), banner registrazione → /auth; colonne DB aggiunte (migrazione 0072) — anteprima, da collaudare con link reale

## Guida interattiva — 17/10
- [x] Fase 1: ⓘ + guida Lista della Spesa (9 passaggi)
- [ ] Fase 2: memoria per utente, Mostra le novità, proposta automatica all'ingresso (attende autorizzazione)
- [x] Conferma collettiva inventario: RPC confirm_all_inventory_drafts + pulsante «Conferma inventario» con riepilogo (0096, 2026-10-28). Da collaudare su 3 EMME.

## Assistente vocale Tom — 02/11
- [x] Fase 0: abilitazione per azienda (company_features), registro comandi 30 giorni, limiti frasi/sessioni; acceso solo 3 EMME
- [x] Fase 1: Inventario — pulsante microfono, sessione frase per frase, modalità guidata, conferma tutto a voce dopo riepilogo
- [ ] Collaudo di Andrea su 3 EMME in anteprima (serve un inventario aperto)
- [ ] Fase 2: Lista della Spesa (dopo collaudo)
- [ ] Fase 3: wake word «Hey Tom» (dopo collaudo)
- [ ] Accensione per Trevi srl (solo su richiesta di Andrea)

- [x] Archivi Danea su clienti, listini e catalogo (piano approvato 11/11)
- [x] Lista: conferma quantità veloce (ottimistico, ricarica in sottofondo, letture parallele)

## 21/11 — Statistiche di utilizzo area piattaforma
- [x] Mockup con filtri e grafici per pagine visitate e comandi cliccati, includendo sia le aree aziendali sia l’area piattaforma. Verificato come super admin su computer e telefono; 5 prove automatiche superate, nessuna raccolta dati.
- [x] Statistiche reali: raccolta anonima interna di aperture, tempi, errori e clic; filtri e grafici reali; tre consigli scritti con prova numerica e stato «Dati insufficienti» sotto soglia; accesso verificato solo per super admin. 18 test automatici superati, verifica desktop/mobile e permessi completata; eventi e ruolo temporaneo di collaudo eliminati. Nessun dato operativo modificato, nessuna pubblicazione.

## 22/11 — Bozza locale, Carrello e conferma finale
- [x] Lista e Inventario: quantità e U.M. solo locali fino all'unico Conferma; bozza per utente+azienda+lista/conteggio, ripresa offline e righe rifiutate conservate.
- [x] Carrello con modifica/rimozione e mancanti separati; chip «Da inserire», finestra mancanti non bloccante e scorrimento/evidenziazione della card.
- [x] Salvataggio finale a gruppi paralleli con avanzamento, riusando esclusivamente le RPC e le regole del ciclo esistenti; nessuna modifica database.
- [x] Card memorizzate e letture indipendenti in parallelo; 44 test superati. Lista verificata su 3 EMME con 10 inserimenti in 0,57 s, zero scritture durante la digitazione, ripristino dopo ricarica, offline, mancanti e rifiuti simulati.
- [ ] Collaudo browser dei campi Inventario su 3 EMME: bloccato dal ciclo acquisti rosso esistente; serve un inventario aperto autorizzato, senza cambiare le regole del ciclo.
- [x] Correzione mancanti: fuori Lista/sessione contare solo i preferiti; Carrello, chip e filtro allineati e verificati su 3 EMME (0/6 anche con Tutti; PATATE e ZENZERO esclusi), 22 test superati, senza modifiche DB.
- [x] Tocco su un mancante: «Da inserire» attivo, rimossi solo i filtri che nascondono la card e limite esteso solo fino al prodotto; stessa regola nell'Inventario. 52 test superati e verifica 3 EMME senza scritture: BASILICO visibile ed evidenziato, PATATE/ZENZERO esclusi, secondo tocco sul chip funzionante.
- [x] Controllo ultimi dati 3 EMME: Lista 22/11 aperta con 5 quantità salvate e BASILICO vuoto; zero ordini creati/inviati da questa Lista, ultimo ORD-2026-00013 del 17/11.
- [x] La bozza resta visibile con «Da inserire» attivo; dopo il salvataggio il Carrello si riapre con articoli confermati, fornitori e quantità modificabili prima degli ordini.
- [x] Il comando «Invia ordini per fornitore» apre il flusso esistente con una card per fornitore, senza creare/inviare alla sola apertura. Verifica 3 EMME: 5 prodotti · trevi srl, BASILICO 2 resta visibile, 35 test superati; nessuna scrittura o invio durante il controllo.
- [x] Passo 1 bozze dopo invio/chiusura: causa riprodotta su 3 EMME (bozza della lista chiusa ripristinata e catalogValues incluso in hasUnconfirmed); bozze di liste non modificabili eliminate, Carrello/Conferma nascosti, Nuova lista/Nuovo acquisto sbloccati e scarto esplicito con prosecuzione. Stessa protezione sull'Inventario chiuso/rosso. 35 test mirati e typecheck superati; verifica browser senza scritture, invii o modifiche DB/ciclo.
- [x] Passo 2 solo schermata: barra stato per nessuna lista/in lavorazione/inviata con ordini, visti e da aprire; menu Nuovo acquisto/Acquisti precedenti rimosso, Card/Righe fuori menu e pagina Tutte le liste con cinque filtri, annullate nascoste e apertura lista. Nuova lista e salvataggi invariati; Inventario escluso perché senza lo stesso menu. 11 test e typecheck superati; tre stati e Storico verificati su 3 EMME mobile/desktop senza scritture.
- [x] Apertura card mobile: scorrimento morbido basato sulla card e sull'altezza reale della barra, titolo sempre scoperto e nessun movimento se già interamente visibile; una sola card aperta. Verifica 3 EMME su BASILICO, MELE GOLDEN e UVA senza scritture; 13 test superati. Righe e Inventario invariati perché senza espansione analoga. Menu BASILICO verificato: «mazzo» visibile, da product_sale_units del venditore; «pz» separato da products.danea_um.
- [x] Filtro «Tutti» della Lista: il limite iniziale di 60 card lasciava nascosti altri 72 prodotti su 3 EMME; il pulsante ora estende il limite all'intero catalogo. Verifica mobile: 132 card visibili, nessun «Mostra altri», 30 test superati; nessuna scrittura o modifica al ciclo.
- [x] Chiarezza conferma Carrello: la finestra «Cosa confermi» mostra prodotti, quantità/U.M. e fornitori separati dai mancanti, con pulsante che indica il numero di prodotti; dopo il salvataggio attende l'aggiornamento e riapre il riepilogo, il comando diventa «SALVATO» disabilitato e gli ordini restano separati. Verifica 3 EMME senza scritture: prima BASILICO 5 mazzo · trevi srl; lista già salvata con 5 confermati e 4 mancanti. 6 test superati.
- [x] Verifica Project monitoring: comando ordini raggiungibile su telefono da Carrello → «Invia ordini per fornitore»; aperto «Genera ordini per fornitore» su 3 EMME senza creare o inviare ordini. Segnalazione non confermata, nessuna modifica app.
- [x] Verifica Project monitoring: con «Da inserire» attivo BASILICO resta visibile dopo «1», «12» e cancellazione; protezione `visibleWhenFilteringMissing` già presente, 30 test superati e controllo mobile senza salvataggi. Segnalazione superata, nessuna modifica app.
- [x] Finestra «Cosa confermi»: prodotti che restano senza quantità spostati sopra le quantità da salvare, con sfondo giallo ocra; verifica mobile 3 EMME con ALLORO/MELE sopra BASILICO 12 pz, ritorno all’inserimento senza salvataggi e build OK. Solo `entry-cart-dock.tsx` (sezioni riordinate e classi delle righe mancanti).
- [x] Finestra «Cosa confermi»: quantità da salvare divise per fornitore in sezioni aperte e richiudibili; una riga con più fornitori compare sotto ciascuno con la quantità totale. 7 test superati; verifica mobile 3 EMME con «Fornitore da assegnare»/BASILICO 3 pz e «trevi srl»/AGLIO 2 kg, chiusura e riapertura senza salvataggi. Build OK.

## 22/11 — Ripresa prova e condivisione ordini esterni
- [x] Lista 13:58 di 3 EMME recuperata in sola lettura: 6 quantità salvate e fornitore trevi srl, BASILICO A MAZZI e ANANAS vuoti, nessun ordine creato. Aperto soltanto il riepilogo «Genera ordini per fornitore»; nessuna generazione o invio.
- [x] Verificati canali esterni esistenti: link, copia testo, email, WhatsApp e SMS nella finestra di condivisione dopo la generazione; il PDF non è un canale della finestra ordine.
- [x] Andrea ha scelto di riutilizzare la Lista 13:58, senza duplicarla: apertura diretta verificata su telefono con 6 prodotti salvati e un fornitore nel Carrello, BASILICO A MAZZI e ANANAS ancora vuoti; nessuna scrittura, generazione o invio.

## 22/11 — «Fornitore da assegnare»: dove si imposta e perché è bloccato
- [x] Diagnosi verificata su 3 EMME: nella finestra «Cosa confermi» «Fornitore da assegnare» è solo un raggruppamento di lettura (riga con quantità ma nessun fornitore scelto) e non contiene comandi; il fornitore si imposta solo nella card, zona «SPUNTA = ACQUISTO IN QUESTA LISTA».
- [x] La spunta del fornitore proposto appare già messa e toccandola si scrive la deselezione («trevi srl tolto da questa Lista»): durante la verifica è stata tolta per sbaglio su BASILICO A MAZZI e la riga è stata rimossa, riportando la lista com'era (nessuna quantità, nessun ordine toccato).
- [x] Su BASILICO A MAZZI (00-005) il collegamento attivo trevi srl non offre unità d'acquisto: il menu U.M. resta vuoto, «Salva» non salva e nel database non è stata creata nessuna riga (verificato prima e dopo il tentativo). Stessa condizione su ANANAS ORSERO COSTARICA (00-022).
- [x] Strade percorribili indicate ad Andrea: «+ Aggiungi fornitore» (fornitore manuale con la sua U.M.) oppure «Acquisto diretto (compro io)».
- [ ] Decisione in corso con Andrea su cosa cambiare: mostrare il motivo del blocco con il tasto per la strada che funziona, oppure far diventare la spunta proposta una scelta vera, oppure lasciare così. Nessuna modifica finché non sceglie.

## 22/11 — Colore pastello per fornitore (approvato 16:04)
- [x] Campo supplier_records.display_color (p01–p12 o vuoto)
- [x] Tavolozza token + funzione pura colore automatico con test
- [x] Scelta colore nella scheda fornitore (solo amministratori)
- [x] Tinta/fascia/nome su card Lista (Card e Righe), Inventario, Carrello, «Cosa confermi», Ordini
- [x] Legenda fornitori con filtro a schermo
- [x] Verifica telefono chiaro/scuro su 3 EMME senza scritture
- Annullati: piano U.M. collegamenti B2B, piano card gialle B2B
- Non verificati a schermo: vista Righe, pagina Ordini, scelta colore nella scheda fornitore

## 22/11 — Fornitore deciso prima del Conferma
- [x] Carrello/«Cosa confermi» con fornitore proposto (chooseListDestinations), «Senza fornitore» solo se reale con motivo, card con motivo e tasti
- [x] Carrello: Mancanti sopra; dopo Conferma finestra «Ordini per fornitore» (visiva): riga espandibile, note, orario/luogo della Lista, matita solo orario, aeroplanino con scelte invio, verde «Inviato» e rinvio.

## 25/11 — Fornitori sulle card «Non in lista» (opzione A)
- [x] Spunte fornitori + «Acquisto diretto» in bozza, salvati solo al Conferma tramite autoAssignItem; Carrello mostra la destinazione

## 25/11 — Card «Non in lista»: scollega, quote divise, B2B salvato
- [x] Verifica ricollegamento B2B: risolto con riattivazione del collegamento spento (opzione 1)
- [x] X scollega (own: dialog esistente; cat: copia + scollega)
- [x] «Salva l'articolo nella pagina Prodotti» nel ⋮ delle card cat:
- [x] Più destinazioni con quote e controllo somma, bozza fino al Conferma

## 26/11 — Pagina Ordini fornitore unica
- [x] Filtri unici, card con prodotti e menu azioni; nessuna modifica operativa.
- [x] 12 test superati; filtri, menu e dettaglio verificati su 3 EMME in sola lettura, telefono senza overflow; build OK. Diagnosi: manage_purchase_order/send non aggiorna send_status, overview lo normalizza.

## 26/11 — Ricezione merce unica (approvata)
- [x] Schermata unica con esiti locali, dichiarato fornitore distinto e dettagli riga; verificata computer/telefono su 3 EMME senza salvare.
- [x] Conferma atomica autenticata con snapshot, controllo doppio clic e quantità separate; nessuna scrittura all’apertura.
- [x] 25 test superati; conferma completa e mista su ORD-00026 con rollback autenticato: 9 tabelle identiche prima/dopo, nessun carico o notifica persistente; comando temporaneo di test rimosso.
- [x] Corretto solo supplier_records.legal_name in _notify_delivery_declared (0118); prova autenticata ORD-00014 sul dichiarato fornitore: una contestazione qualità e carico completati nella transazione annullata, dichiarato invariato, nome nella notifica verificato; 15 tabelle identiche prima/dopo. Comando temporaneo di test rimosso (0120), nessun carico o notifica persistente.
- [ ] Collaudo con carico persistente riservato ad Andrea su 3 EMME.

## 26/11 — «Svuota quantità» vicino a Card e Righe
- [x] Pulsante spostato dal riquadro di stato alla barra con la scelta Card/Righe (computer e cellulare); stessa finestra di conferma, stesse regole (solo righe non ordinate e non escluse, nessun salvataggio prima del Carrello).
- [x] Verificato a schermo su ALDER con lista aperta: pulsante adiacente a Card/Righe su computer e telefono, finestra che si apre e si annulla senza scrivere nulla.

## 28/11 — Ordini telefonici da DDT Incassi senza ORD
- [x] Mockup riquadro «DDT da abbinare» in «Ordini clienti» (dati di esempio, nessuna scrittura)
- [x] Migrazione, esclusione Danea, riquadro con dati reali, etichetta «Ordine telefonico», test vitest e SQL in rollback

## 01/12 — Preparazione: numero Danea e arretrati
- [x] Card con «N. Danea» in evidenza e ORD in piccolo, ricerca su entrambi, filtro «Arretrati» con contatore; solo presentazione, 28 test superati, build OK. Verifica visiva non eseguita (ordini solo su trevi srl).

## 01/12 — Chiusura automatica dopo 1 ora (strada A) + Preparazione + indagini
- [x] «Conferma carico» congelata in rollback su 3 EMME: 3 scenari identici prima e dopo (.lovable/sql/tests/receive_freeze.*)
- [x] Migrazione 0130: attore «sistema» in 7 funzioni del carico, auto_close_delivered_orders, elenco «da controllare», attivazione per fornitore (spenta)
- [x] 14 scenari della chiusura automatica in rollback su 3 EMME (.lovable/sql/tests/auto_close_rollback.*)
- [x] Route protetta /api/public/jobs/auto-close-orders + chiamata programmata ogni 10 minuti (regola spenta: esce subito)
- [x] Preparazione: Arretrati = DDT collegato «consegnato» (non delivery_date)
- [x] Report: pagina Consegne (segnaposto) e campanella notifiche
- [ ] Attivazione della regola: la accende Andrea (delivery_auto_close_settings.activated_at); la route risponde sul sito solo dopo la pubblicazione
- [ ] Non verificato a schermo: elenco «da controllare» e Arretrati (dati solo su trevi srl)

## 01/12 — Riquadro «DDT da abbinare»
- [x] Ignora/Ripristina con «Mostra ignorati», avviso più chiaro, «Collega a ORD-…», riconoscimento codice nel catalogo fornitore (migrazione 0131)
- [x] «Crea prodotto da DDT» (migrazione 0132): stesso codice, nascosto ai clienti, etichetta e filtro in Prodotti; prova in rollback su 3 EMME (.lovable/sql/tests/product_from_ddt.*)
- [x] Articolo del cliente creato in automatico con «Crea ordine telefonico» (migrazioni 0133–0134); 7 scenari in rollback sul cliente 3 EMME (.lovable/sql/tests/phone_order_auto_article.*)
- [ ] Non verificato a schermo (DDT in attesa solo su trevi srl)
- [x] Articolo creato da ordine telefonico segnato tra i preferiti dell'azienda cliente (migrazione 0135), prova in rollback su 3 EMME

## 02/12 — Pagina «Analisi» della piattaforma (solo super admin)
- [x] Fase 1a: mockup con dati finti (schede Utilizzo, Vendite, Prezzi, Geografia, Salute; filtri; interruttore aziende di prova), voce «Analisi» nel menu; «Statistiche» resta
- [ ] In attesa dell'ok di Andrea sul mockup
- [ ] Fase 1b: tracciamento esteso anonimo (ruolo, compra/vende, tutte le pagine, data-track, invio a gruppi, 13 mesi) e scheda Utilizzo reale; poi rimuovere la voce «Statistiche»
- [ ] Fase 2: vendite e prezzi reali. Fase 3: geografia (geo_province) e idee extra

## 02/12 — Ruoli aziendali
- [x] Fase 1: pagina reale «Collaboratori» (Azienda → Collaboratori) con le funzioni esistenti; pagina /invito-collaboratore per accettare; nessun nuovo ruolo, nessuna modifica al database
- [ ] Non verificato a schermo con un accesso reale (da provare su 3 EMME)
- [x] trevi srl ha il titolare assegnato (17/12).
- [ ] Invio automatico dell'email di invito: non incluso (oggi il titolare copia il link)
- [ ] Fase 2 (nuovi ruoli, incluso Cassiere, un'area per volta): solo dopo l'ok di Andrea

## 03/12 — Tramogge (linea di preparazione con Arduino)
- [x] Fase 1: mockup con dati finti della pagina «Tramogge» (/tramogge) e voce di menu dopo «Gestionale / Danea» (Vendo + amministratore)
- [x] Fase 2 (migrazioni 0139–0140): tabelle, chiave reale (solo hash), pagina reale con ricerca sui prodotti veri, porta di sola lettura con limiti, lampadina in «Ordini clienti» e «Preparazione»; prova in rollback .lovable/sql/tests/hoppers_rules.*
- [ ] Non verificato a schermo (serve l'accesso di un amministratore di trevi srl); la porta con una chiave vera la prova Andrea
- [ ] La porta sul sito risponde solo dopo la pubblicazione; in anteprima c'è l'indirizzo di prova
- [ ] Rimandati: varianti di articolo, righe a numero, porta di scrittura per il peso erogato
- [ ] Piano «Vendo a pagamento con Stripe»: scritto il 02/12, non ancora mostrato né approvato

## 03/12 — Preparazione: tre passaggi (Da preparare / In lavorazione / Pronti)
- [x] Fase 1 (migrazione 0141): regola unica nel database, «Pronti» anche da DDT collegato, colori e filtri in Preparazione, badge in «Ordini clienti»
- [x] Fase 2 (migrazione 0142): entrando in un ordine lo si prende (presa atomica), rilascio da chi l'ha preso o dall'amministratore, righe e «Pronto» solo a chi l'ha preso; valido anche per ordini scaricati da Danea (righe e «Pronto» lì restano bloccati)
- [x] Tramogge: porta e lampadina accesa solo su ordini «In lavorazione» non scaricati da Danea; lampadina spenta su «Da preparare»; nulla su «Pronti»
- [x] Prove in rollback: .lovable/sql/tests/preparation_stage.* e preparation_take_release.*
- [ ] Non verificato a schermo (serve l'accesso di un membro di trevi srl)
- [ ] Non provato: rilascio rifiutato a un operatore non amministratore e due sessioni davvero contemporanee (trevi srl ha un solo membro)
- [ ] src/lib/preparation.functions.test.ts: 6 test falliscono per la simulazione del server (non toccata): da sistemare a parte

## App installabile e notifiche (bozza, non pubblicata)
- [ ] Icona e nome gestiti dalla piattaforma: collegamento reale dopo approvazione dell'anteprima /icona-app-anteprima.
- [x] 20/12: via di Andrea e Firebase collegato; invio pronto alla prima registrazione del telefono dopo la pubblicazione.
- [ ] Decidere se sostituire «Trevi Fruit» con «Suitefficio» nei titoli delle singole pagine.

## 09/12 — Lista della Spesa: una sola lista per Home e pagina (bozza, non pubblicata)
- [x] Regola unica sul server (migrazione 0160): Home e pagina leggono la stessa lista; card «Ordine inviato a …», «Lista di ieri da chiudere», descrizione sempre visibile
- [x] Righe: quantità e U.M. scelte sempre visibili, «In ordine» dalle righe d'ordine reali, «Compilati» = «Con quantità», nessun avviso di conversione sulle righe già in ordine
- [ ] Stato «Lista di ieri da chiudere» non provato a schermo (solo prove delle regole); collaudo di Andrea su 3 EMME
- [ ] Arretrati di Preparazione e Consegne nelle card Home: da decidere

## 15/12 sera — Carrello e foto: correzioni di Andrea (bozza, non pubblicata)
- [x] Finestra Carrello: «Preferiti senza quantità» per primi e aperti, poi «Da inviare»
- [x] Ordine nel carrello a scelta: di aggiunta o alfabetico (ricordato sul dispositivo)
- [x] Barra in basso sul cellulare: icone fisse, senza movimento (Andrea 15/12); il movimento resta solo nella barra superiore
- [x] Foto proposta dalla galleria sulle card di Lista della Spesa e Inventario: un tocco la salva sul prodotto (solo amministratori, regola esistente)
- [ ] Inventario: il tocco sulla foto non è stato provato a schermo (solo Lista della Spesa)
- [ ] Ordine «come in magazzino» in Lista della Spesa e Inventario: rimandato da Andrea («più avanti»); da decidere come nasce la posizione
- [ ] Scelta dell'ordine (alfabetico / di aggiunta) anche nell'elenco di Lista e Inventario: da fare insieme all'ordine di magazzino

## 15/12 — Movimento motivato nella barra superiore
- [x] Notifiche non lette e carrello con prodotti: stessa oscillazione leggera con pausa; vuoti fermi. Logo e Assistenza fermi, Dashboard e barra inferiore invariate.
- [x] Verifica in browser a 402 e 1280 px con conteggi simulati solo nella memoria della pagina: vuoto → attivo → vuoto, rispetto di «riduci movimento»; 5 test superati, nessuna scrittura sui dati.

## 16/12 — Area amministratore: Home, mercato, agenda, Incassi e marketing (bozza, solo anteprima con dati finti)
Piano approvato da Andrea il 16/12. Fase 1 una parte alla volta, ognuna da guardare prima della successiva.
- [x] Parte 1: Home a tre domande, menu ridotto con «Tutto», pagine di dettaglio con grafici (periodo 7/30/90 giorni e 12 mesi, confronto), soglia 5 aziende, consenso e informativa in bozza — /piattaforma-anteprima
- [x] Parti 2-5 e Fase 2: riorganizzate nei tre blocchi del 16/12 in cima a questo elenco (Blocco 1 completato in anteprima; blocchi 2 e 3 pianificati).
- [ ] Da Andrea: ragione sociale e contatto del titolare per l'informativa; revisione legale di consenso e informativa; conferma dei 13 mesi; Incassi di Trevi o di tutte le aziende; destinatari dei coupon
- [ ] Segnalato, non toccato: in Aziende «ultima attività» uguale per tutte; in Utenti il ruolo resta probabilmente vuoto

## Area amministratore: dati veri (16/12)
- [x] Letture reali in sola lettura per Home, Mercato, Ordini nuovi, Sincronizzazione e Registro del nuovo Pannello; soglia 5 aziende nel database; aziende di prova escluse con interruttore.
- [x] Consenso reale (fascia, casella alla registrazione, informativa), tracciamento solo con consenso, pulizia notturna a 13 mesi.
- [x] Prove: 38 test delle regole, letture come super amministratore e come utente normale (respinto), browser a 1280 e 390 px.
- [ ] Aspetta Andrea: accettare la bozza (porta nell'app le migrazioni 0176–0179), dati del titolare e revisione legale del testo.
- [ ] Aspetta Andrea: correggere i due errori noti di Aziende («ultima attività» uguale per tutte) e Utenti (ruolo vuoto).
- [ ] Non costruito: assistenza e avvisi (nessuna fonte), andamento del prezzo per articolo, Home tra le pagine contate.
- [x] Area amministratore compatta: Aziende a righe con gruppi Compro / Vendo / Compro e vendo, Registro in frasi italiane, Statistiche ridotte. Da vedere con l'account super amministratore.
- [x] Galleria immagini: elenco gestito di settori, categorie e sottocategorie con menu a tendina e aggiunta di nuove voci; «Parole chiave» rinominate «Tag» (16/12). Da provare con l'account super amministratore.
- [x] Galleria, caricamento massivo: anteprima «Carica più immagini» con sezione «Da sistemare» (/caricamento-immagini-anteprima), solo dimostrativa (16/12). 17/12: la categoria non conferma né sposta la riga da «Da completare»; se esistono sottocategorie, una è obbligatoria prima di «Pronta». Sette test e collaudo computer/telefono superati.
- [ ] Aspetta Andrea: approvare l'anteprima per collegare caricamento massivo, coda salvata e riconoscimento automatico delle foto.

## 16/12 — Locali (più destinazioni, stessa partita IVA)
- [x] Anteprima con una scheda per locale in Inventario e Lista della Spesa, riepilogo e ordini con indirizzo del locale (/acquisti/locali-anteprima), solo dimostrativa.
- [ ] Aspetta Andrea: approvare l'anteprima prima di collegare locali, conteggi, giacenze e liste ai dati veri.

## 17/12 — Locali e più aziende (piano approvato, Fase 1 solo anteprima)
- [x] Anteprima estesa in /acquisti/locali-anteprima: lavoro per azienda e locale, collaboratori con locali e interruttore prezzi, «Collega azienda», abbinamento locali–Danea con «Locale da abbinare». Dati finti, nessuna migrazione.
- [x] Pagina Clienti (solo fornitore, solo amministratore): «Associa aziende» con email del titolare, «Scollega aziende», «Collegato · N ▾» con scollega per singola azienda e stesse voci nel menu Azioni. Anteprima nello stato della pagina, nessuna scrittura; lato cliente rimandato.
- [x] Clienti, correzioni anteprima: «Associa aziende» solo con 2+ selezionati, «Scollega» nascosto senza collegati (anche nel menu Azioni), righe dello stesso gruppo con tinta pastello (8 colori automatici, scelta dal menu «Colore del gruppo», solo nella pagina).
- [x] Clienti, anteprima: «Colore di sfondo del gruppo» nella finestra Associa (prima tinta libera proposta, gruppo esistente invariato, anteprima della riga) e «Cambia colore del gruppo» nel menu Azioni; un solo selettore condiviso.
- [x] Clienti, anteprima: unire clienti già collegati con email diverse scegliendo una delle loro email (o «Un'altra email»), email di provenienza nel menu del gruppo; tre clienti di esempio (ALDER, RIPOSATI SAS, RIPOSATI SRL) nei dati della bozza.
- [x] Dati d'esempio ripuliti: P.IVA 00000000001–3 e codici EX001–EX003 per ALDER e i due RIPOSATI (dati della bozza, anteprima Locali, due test); restano valori veri solo nei piani archiviati.
- [x] Anteprima /conferma-aziende-anteprima: il cliente conferma o rifiuta ogni azienda con motivo, le aziende di un altro amministratore aspettano la sua approvazione, risposte nel campanello e nella colonna Collegamento di Clienti (In attesa / Confermata / Rifiutata, «Vedi risposta», «Correggi email e reinvia»). Stato in memoria, nessuna scrittura né email.
- [x] Anteprima transizione vecchie email: 10 giorni con avviso, ultimi 3 più evidente, poi accesso disattivato e riattivabile; riepilogo «Email in transizione» e voce nel campanello.
- [x] Anteprima «un cliente con più destinazioni»: ALBERGO TREVI S.R.L. (dati inventati) nei dati della bozza; in Clienti indicatore «4 destinazioni» e sezione «Destinazioni merce» con soprannomi modificabili; in Locali e Danea ordine per destinazione, un documento per destinazione, sede senza campi di consegna, «Locale da abbinare» che blocca. Tolti gli ultimi indirizzi e il codice cliente veri dall'anteprima.
- [x] Anteprima /amministratore-anteprima: panoramica di sola lettura dell'amministratore con filtro Tutti / azienda / locale (speso, da pagare, documenti, ordini aperti, grafici), «I tuoi locali» per azienda, spazio del singolo locale con barra fissa, «Cambia locale», menu e dati solo di quel locale; «Guarda come» amministratore o collaboratore con locali assegnati e prezzi per azienda. Dati inventati, nessuna scrittura.
- [x] /amministratore-anteprima, spazio del locale: Lista della Spesa e Inventario con le card come nelle pagine vere (foto, quantità, tasti rapidi, U.M., colore di stato, stella, cornice del fornitore, Preferiti attivo all'ingresso, conferma unica in basso), solo prodotti di quel locale, stato locale.
- [x] /amministratore-anteprima dal menu: «Panoramica» espandibile (badge «Anteprima») con «Tutte le aziende», aziende espandibili e locali; azienda = panoramica filtrata, locale = spazio del locale; persona, filtro e locale nell'indirizzo (come/azienda/locale/filtro), voce attiva evidenziata; collaboratore solo locali assegnati, nessun sottomenu con un solo locale; su telefono pannello laterale dall'icona in alto. Tolta la scheda in «Vai a».
- [x] Regola del sottomenu di Panoramica (overviewNav): solo con più aziende o con una azienda e più locali; una azienda → solo locali; «Guarda come: Una sola azienda» per verificarlo.
- [x] Spazio del locale: card di Lista e Inventario compatte (foto 40 px, badge di stato accanto al nome, informazioni su una riga, quantità + U.M. + tasti rapidi in fila, 3/2/1 colonne); stessa card su computer e telefono, tasti 40 px su telefono.
- [x] Il sottomenu aziende/locali è la vista del CLIENTE: compare solo dentro /amministratore-anteprima (sidebarOverviewNav); menu e Panoramica del fornitore tornati com'erano. Accesso dalla pagina Clienti con «Come lo vede il cliente (anteprima)», ritorno con «Torna a Clienti».
- [ ] Aspetta Andrea: «collega» per partire con i dati veri; chi approva «Collega azienda»; sì esplicito ai test su ALDER e Riposati; export Danea del cliente con più destinazioni e con una destinazione nuova; cliente di prova in Danea; fatture o solo DDT separati per locale.

## Spazio del locale: card vere, destinazioni e luoghi (approvato 17/12)
- [x] 1. Colonna facoltativa inventory_locations.destination_address_id → addresses.id (migrazione 0181). Nessuna colonna aggiunta alla lista: l'ordine ha già purchase_orders.destination_location_id.
- [x] 2. Dati d'esempio inventati per Trevi Fruit Srl (10 prodotti, 3 destinazioni, 6 luoghi, zone abituali)
- [x] 3. Densità «Compatta» in «Visualizza dati» (Lista) e «Colonne» (Inventario), salvata per utente; predefinita solo nello spazio del locale
- [x] 4. Card vere nello spazio del locale (ShoppingListPanel, InventoryCountPanel); eliminato site-cards-preview.tsx
- [x] 5. Inventario: filtro Destinazione e totale per destinazione nell'intestazione del prodotto
- [x] 6. Viste Amministratore (Tutto insieme / Per locale / Per luogo), Giulia = Bar, Marco = Ristorante, prezzi nascosti (solo a schermo)
- [x] 7. «Porta in: <luogo>» per documento, solo nell'anteprima Locali e Danea
- [x] 8. Test, screenshot computer e telefono, pagine vere Lista e Inventario verificate invariate
- Tolto dal piano: divisione quantità per luogo, tabella shopping_list_item_location_splits, riga «Va in», importazione luoghi da Danea
- [ ] Da decidere con Andrea (fase reale): schermata per assegnare un luogo a una destinazione; luogo di consegna facoltativo sulla lista (colonna verso inventory_locations) insieme alla modifica della creazione ordini; assegnazione dei collaboratori a destinazioni/luoghi applicata dal database; abbinamento fra indirizzo del cliente e destinazione Danea del fornitore (customer_destinations).
- [ ] Da decidere: nello spazio del locale i pannelli veri mostrano comandi dell'amministratore (Annulla lista, Invia ordini) anche in «Guarda come» collaboratore, perché l'accesso reale è quello di chi è entrato.

## Associa aziende reale (17/12)
- [x] Gruppo, email del titolare e colore salvati per l'azienda fornitrice (customer_link_groups); «Scollega» toglie solo dal gruppo.
- [ ] Collaudo di Andrea su 3 EMME ROMA: associa, ricarica, cambia colore, togli dal gruppo.
- [x] Email al cliente e accesso unico: percorso collegato alle richieste e agli inviti protetti; vecchi accessi invariati. Verifica reale di invio/accettazione ancora da fare con Andrea.

## Completamento associazioni clienti (17/12)
- [x] Richieste reali e decisioni per azienda, destinatario verificato; nuovo amministratore solo tramite titolare e inviti collaboratori.
- [x] Messaggio nella Dashboard e risposte salvate nella pagina Clienti; comandi di simulazione rimossi dalle pagine operative.
- [x] Una email per richiesta via invio esistente, stato esplicito; vecchie associazioni mai reinviate automaticamente.
- [x] 16 test di regole/template; lettura reale Dashboard e dinieghi autenticati; percorso UI su computer e telefono con tutte le decisioni intercettate, nessuna modifica ad Alder.
- [ ] Collaudo reale invio email → conferma/accesso con Andrea, usando soltanto dati di prova autorizzati; non eseguito dall’assistente.
- [ ] Pubblicazione: attende il comando esplicito di Andrea; per Alder occorre una nuova richiesta dopo la pubblicazione, quelle vecchie non vengono inviate.
- Vecchi accessi invariati: disattivazione/trasferimento proprietà fuori da questo intervento.

## Associa aziende: email del fornitore amministratore (17/12)
- [x] Decisione di Andrea: l’email scelta dal fornitore diventa amministratore delle aziende associate con la sola conferma dalla Dashboard; titolari e accessi esistenti invariati, notifica all’azienda e registro.
- [ ] ALDER deve premere «Conferma» sulle due Riposati (non eseguito dall’assistente); collaudo reale da fare e pubblicazione su comando di Andrea.

## Associa aziende: versione scelta (17/12)
- Andrea tiene la versione già nell’app (richiesta, riquadro Dashboard, email). Il «passo 1 · stati reali» della bozza è abbandonato e non è stato riportato dopo l’aggiornamento.
- [ ] Collaudo su 3 EMME ROMA fatto da Andrea; l’assistente legge solo i dati. Richiesta reale ad ALDER e Riposati: non toccare.
- [ ] Regola vecchia email (10 giorni) non costruita: decisione di Andrea.

## Amministratore di più aziende: aziende vere e Riepilogo (17/12)
- [x] Elenco delle aziende vere sotto Panoramica: il clic apre l'app vera dell'azienda. Tolti solo i due ingressi all'anteprima (comando in Clienti, albero finto nel menu); il resto dell'anteprima resta nel codice.
- [x] Pagina «Riepilogo aziende» in sola lettura per l'amministratore, filtri azienda e periodo, solo dati già salvati nell'Hub.
- [x] «Aggiornato alle HH:MM» e rotella in Riepilogo, Documenti e fatture e Dashboard, al massimo una richiesta ogni 5 minuti per azienda.
- [ ] Da fare in una bozza di Trevi Incassi (pubblicazione dopo le 15:00 con l'ok di Andrea): risposta «documenti di questo cliente più nuovi di…» o invio automatico; oggi il prelievo esistente restituisce solo i DDT senza ordine, fatture e DDT normali arrivano quando Incassi li invia.
- [x] Cambio immediato «Azienda attiva» e aziende sotto Panoramica: aggiornamento dell’identità osservata senza cancellare la cache; verificati cambi consecutivi desktop/mobile con risposte simulate, nessuna scrittura reale.
- [x] Nomi aziende spostati dalla barra mobile al menu «Dashboard amministratore»; campanella e carrello mantengono spazio.
- [x] Menu con le tre aziende e «Tutte le aziende» verificato a 320/392/1280 px; cambio immediato e ritorno dal riepilogo, campanella e carrello interamente visibili. Nessuna scrittura aziendale.
- [ ] Storico prezzi da supplier_price_observations non incluso nel Riepilogo (oggi prezzi dalle righe dei DDT).

## Vista unica «Tutte le aziende» (17/12)
- [x] Anteprima /tutte-le-aziende-anteprima con le quattro scelte di Andrea: Riepilogo, Ordini fornitore uniti, Documenti e saldo con totale, Avvisi di tutte le aziende; dati inventati, nessun salvataggio.
- [x] 17/12 Andrea: niente anteprime. Anteprima con dati inventati eliminata; il vecchio indirizzo porta a «Riepilogo aziende» (reale).
- [ ] Da rendere veri in «Riepilogo aziende»: elenco unico degli ordini fornitore e avvisi di tutte le aziende (oggi solo numero ordini, documenti e saldo).

## Dashboard amministratore: nuova bozza (17/12)
- [x] Pulsante «Dashboard amministratore» nella Panoramica per chi amministra più aziende.
- [x] Bozza isolata /dashboard-amministratore-anteprima: Riepilogo, Ordini, Saldo e Avvisi di tutte le aziende; sola lettura, dati inventati, nessuna scrittura.
- [ ] Attende il giudizio di Andrea; dati veri e navigazione operativa solo dopo approvazione. Il «Riepilogo aziende» reale resta invariato.

## Collaboratori di tutte le aziende (17/12)
- [x] Scheda Collaboratori: per chi amministra più aziende, filtro Tutte/azienda e un riquadro reale per azienda; permessi invariati (decide il database).
- [x] Tolte dalla pagina Azienda la scheda «Reparti (anteprima)» e i riquadri «In arrivo».
- [ ] Prova in browser con accesso reale non eseguita (sessione di prova non disponibile): da guardare con Andrea.
- [x] Invito collaboratore via email automatica (link per registrarsi e scegliere la password); il link resta copiabile se l'invio non riesce.
- [ ] Invio reale non provato dall'assistente: collaudo di Andrea su 3 EMME ROMA.

## Immagini prodotto da card e scheda (17/12)
- [x] Foto o segnaposto nelle card della Lista della Spesa e dei Prodotti e nella scheda aprono la stessa galleria per gli amministratori; ruoli non amministratori invariati.
- [x] Nella Lista la foto proposta non si salva più al tocco: apre la galleria; selezione condivisa con invalidazione di foto grande, miniature e dati prodotto, senza cambiare prezzi, quantità o altri campi.
- [ ] Collaudo di salvataggio reale lasciato ad Andrea su 3 EMME ROMA; l'assistente prova apertura e aggiornamento cache senza scrivere immagini reali.

## Dashboard amministratore — modello A (17/12, bozza «Dashboard amministratore multi-azienda»)
- [x] Passo 1: selettore di ambito unico, menu dell'amministratore, Panoramica riorganizzata (riquadri, grafico per azienda, schede «Apri azienda», movimenti recenti), Persone e ruoli con i collaboratori veri, «Torna a Tutte le aziende». Provato in browser su computer e telefono con l'account d'esempio.
- [x] 17/12, 20:31: Spese, Liste e Attività approvate e collegate ai dati reali, solo consultazione; filtri azienda e periodo, paginazione, menu mobile/desktop verificati senza scritture operative.
- [x] 17/12, 20:40: Movimenti collegato ai dati reali già disponibili (ultimi 15 DDT/fatture/ordini del periodo), sola lettura; menu, azienda, periodo e cronologia verificati a 392/1280 px con l’account delle tre aziende, 13 test superati.
- [ ] Passo 5 (da proporre): registrare chi chiude l'inventario e lo storico dei cambi di quantità; verificare se il cambio ruoli è già registrato.
- [ ] Regole nuove solo descritte: prezzi visibili per azienda/persona, limite ai luoghi. Vendite nel menu «Tutte» quando almeno un'azienda vende.
- [ ] La bozza /dashboard-amministratore-anteprima con numeri inventati resta nel codice senza pulsanti: decidere con Andrea se eliminarla.

## Correzioni al passo 1 della Dashboard amministratore (17/12)
- [x] «Personalizza»: mostra/nascondi e ordine dei riquadri, salvati per persona e tipo di dispositivo.
- [x] Persone e ruoli: azienda scelta nell'indirizzo, pillola scelta evidente, colori per azienda.
- [x] Dati d'esempio: gruppo@example.com titolare delle sue tre aziende; «Invita» visibile nei riquadri.
- [ ] Titolare assegnato alla creazione dell'azienda e alla conferma dell'associazione: in attesa dell'ok di Andrea prima di modificare il database.
- [ ] Contare le aziende reali senza titolare (da questa bozza non si vedono i dati dell'app).
- [x] Titolare automatico (migrazione 0190): chi crea l'azienda o la fa nascere confermando l'associazione ne diventa titolare; azienda esistente senza titolare solo se chi conferma è l'unico amministratore attivo. Provati i primi due casi con utenti di prova; il terzo non è stato provato nella bozza.
- [ ] Aziende reali già senza titolare: contarle dopo l'accettazione della bozza e decidere con Andrea.
- [x] Titolare delle aziende associate: l'email scelta dal fornitore diventa titolare alla conferma; applicato ad ALDER e alle due Riposati, le loro email restano amministratori.
- [ ] Sblocco dell'associazione da parte del fornitore quando il titolare non vuole più essere quell'email: da definire con Andrea.
- [x] Su risposta di Andrea, l'unico amministratore di trevi srl, AIELLO CESARE, ALI, CASALE DEL FARFA, S.ANDREA e ZIA BETTA è stato registrato come titolare.
- [x] Passo 1 «Cosa può fare»: riepilogo in sola lettura nelle schede collaboratore, nelle finestre Ruoli/Invita e in Account; Trasportatore proposto solo dove l'azienda vende (17/12).
- [ ] Trasportatore: oggi il database gli lascia liste, ordini, inventario e arrivo merce come a ogni membro; restringerlo richiede regole nel database, aspetta l'ok di Andrea.
- [ ] Trasportatore in aziende che non vendono: il rifiuto nel database richiede una migrazione, aspetta l'ok di Andrea.
- [ ] Persone e ruoli su telefono: la pagina scorre di lato per via dei filtri azienda in alto (già presente, non toccato nel passo 1): aspetta l'ok di Andrea.

## Destinazioni (bozza «Lista per luogo di consegna»)
- [x] Passo 0: dati d'esempio del gruppo alberghi nella bozza
- [x] Passo C1: selettore azienda → destinazione nel menu, solo vista su Lista e Inventario
- [x] Passo A: scarico Danea con un documento per destinazione (migrazione 0192). Abbinamento locale del cliente ↔ destinazione Danea e casella «Sede» nella scheda cliente; Delivery* copiati, niente per la sede; locale non abbinato esce con la sola nota e avviso «Locale da abbinare»; riscarico dallo storico. Provato con la postazione d'esempio su quattro ordini di Albergo Esempio.
- [ ] Passo A, da verificare con un'importazione vera in Danea: posizione e nomi dei campi Delivery* accettati da Easyfatt.
- In attesa dell'ok di Andrea: B (lista per destinazione), C2, D1, E, D2

## Prodotto a mano: unità di misura (bozza)
- [x] Passo 1: dati d'esempio con le 8 U.M. base per le aziende che non ne avevano.
- [x] Passo 2: riquadro «Unità di misura» in Azienda → Dati generali anche per chi compra soltanto; il pulsante del dialogo porta lì.
- [x] Passo 3: «Aggiungi unità…» nei menu «Unità di misura» e «U.M. del prezzo» del nuovo prodotto.
- [x] Passo 4: provato su computer e cellulare come Trattoria Da Lino.
- [ ] Attendere l'ok di Andrea per accettare.

## 20/12 — Invio reale notifiche autorizzato
- [x] Avviso «Ordine annullato» (0201): al fornitore quando il cliente annulla un ordine inviato, ad amministratore e operatore; 25 prove delle regole. Ricezione sul telefono da verificare con un annullamento di Andrea su 3 EMME.
- [x] Firebase collegato con web push e verifica senza consegna riuscita.
- [x] Registrazione Firebase, messaggio specifico per anteprima, guida iPhone/Android; «Attivo» solo con token vero.
- [x] Invio diretto su evento, nessuno storico; tre tentativi brevi per errori temporanei, altri tentativi pendenti ripresi all'arrivo del successivo avviso (nessun controllo periodico).
- [x] 29 test superati, schermata su 3 EMME e anteprima incorporata verificate senza scritture; chiamate errate/non autorizzate rifiutate, token non leggibili dagli utenti.
- [ ] Pubblicazione e prima registrazione reale: Andrea apre l'app dall'icona, accende l'interruttore per 3 EMME e usa «Invia notifica di prova» su iPhone e Android. Ricezione, suono e consegna da ordine reale non verificati: oggi nessun telefono ha un token Firebase.

## 20/12 — Ordine delle card (Inventario e Lista della Spesa)
- [x] Mockup a /acquisti/ordine-card-anteprima (dati di esempio, nessun salvataggio).
- [ ] In attesa di Andrea: approvazione del mockup e scelta di chi può modificare la sequenza aziendale.
- [ ] Dopo l'approvazione: collegare ai dati reali (stessa sequenza nelle due pagine, uguale per tutta l'azienda).

## Preparazione popup — richiesta attuale
- [x] Blocco 1: unità, esiti, nota, avviso Hub; prove a 375 px con dati inventati.
- [x] Correzioni al Blocco 1 (26/12): popup «Cosa dico al cliente?» con avviso riepilogativo e «Aggiungi articolo»; prove a 375 px con PREP-CARD-11/12.
- [ ] Articoli aggiunti nello scarico Danea: non costruito, serve un sì esplicito (passo 6).
- [x] Blocco 2 (26/12): tara, bilance, tramogge con lettura simulata solo in anteprima; pagine Impostazioni › Tare e Bilance; prove a 375 px con PREP-CARD-13.
- [ ] Collegamento reale di bilance e tramogge (peso): non esiste; finché manca i pulsanti non compaiono sul sito pubblicato.
- [ ] Blocco 3 (lotto e fornitore): in attesa di approvazione; non costruire.

## Codice di riferimento della provenienza (26/12)
- [x] Codice nostro quando manca il lotto: all'arrivo c'è già il codice del carico; in preparazione nasce R-GGMMAA-NNN
- [x] Codice nella stampa ordine (colonna «Da dove viene»)
- [ ] Scheda del codice (da chi/quando comprato, a chi/quando venduto), stampabile
- [ ] Etichetta per la merce (prodotto, codice, data)

## Etichette box (27/12)
- [x] Foglio «Etichette box» nell'ordine e dopo «Ordine pronto»: colli, misura in mm, cosa stampare; una pagina per etichetta; scelte ricordate sul dispositivo.
- [x] Pagina «Impostazioni → Etichette box» con le stesse scelte rapide del foglio; collegamento dal foglio e ritorno allo stesso ordine. Provato a 375 px con un ordine inventato.
- [ ] Da provare con l'etichettatrice vera di Andrea (misura e margini della carta).

## Esporta file Danea e riscarico (28/12)
- [x] Regola unica delle righe (preparate / ordinate / «Aggiunto», escluse «Non disponibile») per file e scarico automatico
- [x] Ordini scaricati modificabili in Preparazione; «Scaricato in Danea» e «Da riscaricare»; stesso numero Danea
- [x] Tab «Da inviare a Danea», selezione, pulsante unico «Esporta file Danea», riepilogo dal basso, file .DefXml
- [x] Timbro «DA COMPLETARE» su card, dettaglio e riepilogo
- [x] Dati d'esempio, prove a 375 px, file mostrato, scarico automatico provato con la postazione d'esempio, test
- [ ] Da provare da Andrea in Danea: importazione del file .DefXml e comportamento con un documento già presente

## Matita e X sulle card Preparazione
- [x] Consegna modificabile dal fornitore, indirizzo solo ordine, notifiche e Storico, stesso numero Danea.
- [x] Pulsanti da 44 px, foglio matita e conferma annullamento esistente; indirizzo su card/dettaglio/stampa/etichette.
- [x] Esempi inventati; 13 prove browser (375 px e desktop), stampa e file/automatico Danea, notifiche lette dal cliente; 14 test mirati verdi. Suite 1118 passati/33 falliti, confronto precedente 1111/33 (stessi errori).

## Bilance vere (28/12)
- [x] Porta POST /api/public/bilance/peso con chiave per bilancia, limiti e ultima lettura soltanto
- [x] Impostazioni › Bilance: Crea chiave, Rigenera, Revoca, stato, ultimo peso e ora
- [x] Popup: peso in diretta, «Usa peso», lordo/netto, mai bloccare; lettura simulata solo per le bilance di prova
- [x] Prove: porta (12 controlli), popup a 375 px (9 controlli) e computer; test delle regole
- [ ] Da fare da Andrea: creare la chiave vera dopo la pubblicazione e collaudare con la Bizerba iS20 e il suo programma

## Giorno di consegna e popup a un tocco (28/12)
- [x] Danea: <Date> = giorno di consegna (data di invio se manca), nota «Ordine ricevuto il …», filtro date sulla data di invio, riscarichi storici identici
- [x] Elenco Preparazione diviso per giorno in tutte le schede, riga «Oggi · Domani · Dopo», etichetta «Per domani», ordini futuri aperti senza prenderli e «Prepara adesso»
- [x] Popup: una riga di bilance a un tocco con peso in diretta, colonna tare accanto al tastierino, «Già tarata» con peso netto
- [x] Ordini, bilance e tare d'esempio; prove a 375 px (8 controlli giorni, 10 controlli popup); test delle regole
- [ ] Da provare da Andrea: importazione in Danea del documento con la data di consegna
