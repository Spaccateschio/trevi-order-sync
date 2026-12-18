# Carica più immagini con bozze salvate, e cestino nella Galleria

## Parte 1 · Bozze salvate: cosa cambia per te

1. **Bozza salvata subito.** Appena una foto è pronta ed entra in «Da sistemare», viene messa al sicuro sul server insieme a nome, tag, settore, categoria e sottocategoria. Ogni correzione aggiorna la bozza da sola, dopo una breve pausa mentre scrivi. Anche «Conferma» e «Rimetti da sistemare» vengono ricordati.
2. **Rientro da qualsiasi dispositivo.** Riaprendo la pagina, da computer o cellulare, ritrovi «Da sistemare» e «Confermate, da salvare» com'erano. Ogni super amministratore vede solo le proprie bozze.
3. **«Salva».** Porta in galleria le confermate con lo stesso comando di oggi, registro attività compreso. La bozza sparisce solo dopo che la foto è entrata in galleria. Se una foto non si salva, torna in «Da sistemare» con il motivo, la sua bozza resta e le altre proseguono.
4. **«Scarta».** Elimina solo la bozza e il suo file. Nessuna immagine della galleria viene toccata.
5. **Bozze ferme da più di 30 giorni.** Compare un avviso in alto e un'etichetta sulla foto. Nessuna cancellazione automatica.
6. **«Aggiungi…» nei menu.** In Settore, Categoria e Sottocategoria c'è la voce «Aggiungi…», come in «Aggiungi immagine» della Galleria. La voce nuova entra subito nell'elenco ed è già scelta su quella foto; le altre bozze restano dove sono.
7. **Limiti.** Massimo 20 foto per ogni caricamento, come oggi. Massimo 100 bozze in totale: oltre, un avviso chiede di salvare o scartare, e le foto in più non entrano.
8. **Se la bozza non si salva** (connessione assente): la foto resta sullo schermo con l'avviso «Bozza non salvata» e il comando «Riprova».

L'anteprima `/caricamento-immagini-anteprima` resta com'è.

## Migrazione: sì, una sola per entrambe le parti, solo aggiunte

Serve una migrazione, la stessa per bozze e cestino. Non cancella nulla di esistente.

- **Nuova tabella delle bozze**: proprietario, nome del file, nome, tag, settore, categoria, sottocategoria, stato (da sistemare / confermata), impronta, posizione del file, peso, data di creazione e data dell'ultima modifica.
- **Chi legge**: solo il proprietario, e solo se è super amministratore attivo.
- **Chi scrive**: nessuno direttamente. Creazione, modifica e scarto passano da un comando protetto che controlla super amministratore, proprietà della bozza e limite di 100.
- **File**: nella cartella separata `bozze/` del deposito privato già usato dalla galleria. Le regole attuali mostrano agli utenti solo i file delle immagini di galleria, quindi le bozze restano invisibili a tutti gli altri senza cambiare nessuna regola.
- **Archiviazione delle immagini di galleria**: due campi nuovi sull'immagine, data di archiviazione e utente che l'ha archiviata, vuoti per tutte le immagini di oggi. Un comando protetto nuovo per archiviare e ripristinare, solo super amministratore, con riga nel registro.

La migrazione agisce subito solo su questa bozza. Arriva alla tua app solo quando accetti la bozza; i dati di prova non si spostano mai.

## Parte 2 · Cestino accanto alla matita (archiviazione, non cancellazione)

1. **Cestino su ogni immagine della Galleria**, accanto alla matita. Apre la conferma: «Togliere questa immagine dalla galleria? Non viene cancellata: puoi ripristinarla quando vuoi.» con «Annulla» e «Togli dalla galleria».
2. **Archiviata, non cancellata.** L'immagine sparisce dalla Galleria, dalla galleria che gli amministratori aprono dai prodotti e dalle proposte automatiche per nome. Il file e la riga restano.
3. **Prodotti già collegati.** Continuano a mostrarla, anche nel catalogo visto dai clienti. Un'immagine archiviata non può essere scelta per nuovi prodotti finché non viene ripristinata.
4. **«Archiviate (n)»** in fondo alla Galleria, visibile solo se ce n'è almeno una: apre l'elenco con «Ripristina», che rimette l'immagine in galleria com'era.
5. **Solo super amministratore**, con una riga nel registro attività per ogni archiviazione e per ogni ripristino.
6. **Doppioni.** Ho verificato che la protezione «stessa foto» della galleria guarda tutte le righe: resta valida anche per le archiviate. In «Aggiungi immagine» e in «Carica più immagini» una foto identica a una archiviata resta segnalata come «Stessa foto», con il testo «È identica a «…», archiviata: ripristinala dalla Galleria». L'avviso «Forse già in galleria» per nome simile, invece, non considera le archiviate.

## Due scelte che ti segnalo

- **Regola «ogni tabella per azienda»**: questa tabella non appartiene a un'azienda ma alla piattaforma, come la galleria. La protezione è quindi «solo il proprietario super amministratore», non «la mia azienda».
- **Registro attività**: resta una riga per ogni foto salvata in galleria, come oggi. Bozze create, corrette e scartate non vengono scritte nel registro, per non riempirlo di righe a ogni lettera corretta. Se vuoi anche lo scarto nel registro, dimmelo.

## Prove nella bozza, con immagini inventate

Su computer (1280 px) e cellulare (392 px):

- carico foto, correggo, confermo alcune, esco, rientro: elenchi identici;
- stessa prova da una seconda sessione separata, come un altro dispositivo;
- un secondo super amministratore di prova non vede le bozze del primo;
- «Salva»: le confermate entrano in galleria e le loro bozze spariscono; con un errore simulato su una foto, quella resta con la sua bozza e le altre vengono salvate;
- «Scarta»: sparisce la bozza, la galleria ha lo stesso numero di immagini di prima;
- «Aggiungi…» su tutti e tre i livelli, senza perdere le bozze;
- 22 file insieme: ne entrano 20; con 100 bozze presenti: avviso e nessuna nuova foto;
- bozza con data vecchia di 31 giorni: avviso, nessuna cancellazione;
- conteggio delle immagini di galleria prima e dopo ogni prova: cambia solo con «Salva»;
- cestino: «Annulla» non cambia nulla; «Togli dalla galleria» fa sparire l'immagine e compare «Archiviate (1)»; il file e la riga esistono ancora;
- un prodotto di prova collegato all'immagine archiviata la mostra ancora; l'immagine non compare più tra le proposte per nome;
- «Ripristina» la rimette in galleria e «Archiviate» sparisce quando è vuoto;
- foto identica a una archiviata, caricata da «Carica più immagini» e da «Aggiungi immagine»: segnalata, con il suggerimento di ripristinarla;
- due righe nel registro: archiviazione e ripristino; un utente non super amministratore non vede il cestino e il comando lo rifiuta.

Nessun dato reale. I salvataggi veri partono solo dopo il tuo ok ad accettare la bozza.

## Dettagli tecnici

Migrazione `shared_image_drafts`:

- `public.shared_image_drafts`: `id`, `owner_user_id`, `file_name`, `name`, `tags`, `sector`, `category`, `subcategory`, `status` (`da_sistemare` | `confermata`, CHECK), `checksum_sha256`, `image_path` (UNIQUE), `byte_size`, `created_at`, `updated_at`; indice su `(owner_user_id, created_at, id)`. Nessun vincolo unico sull'impronta: un doppione resta in «Da sistemare» con l'avviso.
- RLS attiva; sola policy SELECT: `owner_user_id = auth.uid() AND _is_active_platform_super()`. Nessun INSERT/UPDATE/DELETE per `authenticated`.
- `manage_shared_image_draft(_action, _id, …)` SECURITY DEFINER, `search_path = public`: verifica super amministratore attivo e proprietà; in creazione prende `pg_advisory_xact_lock` per utente e rifiuta oltre 100; il percorso deve iniziare con `bozze/<utente>/`. Ogni controllo avviene prima della prima scrittura.
- Nessuna policy nuova su `storage.objects`: caricamento, lettura firmata e rimozione dei file `bozze/` avvengono lato server dopo il controllo super amministratore, come il caricamento attuale.
- `shared_product_images`: `archived_at timestamptz NULL`, `archived_by uuid NULL`. L'indice unico sull'impronta resta su tutte le righe, archiviate comprese.
- `archive_shared_product_image(_id, _archive boolean)` SECURITY DEFINER, `search_path = public`: solo super amministratore attivo; scrive i due campi e una riga in `platform_audit_log` (`galleria_immagine_archiviata` / `galleria_immagine_ripristinata`).
- `select_product_library_image`: rifiuta un nuovo collegamento a un'immagine archiviata; i collegamenti esistenti non vengono toccati. `manage_shared_product_image` resta invariata.
- La policy di lettura dei file resta com'è: i prodotti collegati continuano ad aprire il file.

Codice:

- `src/lib/shared-image-drafts.functions.ts` (nuovo): `listSharedImageDrafts` (righe proprie + link firmati), `createSharedImageDraft` (stessi controlli WebP 512×512 e 2 MB del salvataggio), `updateSharedImageDraft`, `discardSharedImageDraft`, `saveSharedImageDraft`.
- `src/lib/shared-images.server.ts` (nuovo): la parte di `saveSharedImage` che carica il file e chiama `manage_shared_product_image` diventa un aiuto condiviso; `saveSharedImage` lo richiama senza cambiare comportamento. `saveSharedImageDraft` legge il file della bozza, usa lo stesso aiuto con `id` nullo, e solo dopo il successo elimina riga e file della bozza. Se l'eliminazione fallisse, la bozza ricompare come «Stessa foto» già in galleria e si scarta.
- `bulk-image-review.ts`: `BULK_MAX_DRAFTS = 100`, `takeBatch` con i due limiti, `isStaleDraft` (30 giorni).
- `bulk-image-upload-preview.tsx`: `BulkLive` esteso (bozze iniziali, crea, aggiorna, scarta, salva per bozza, aggiungi voce); voce «Aggiungi…» nei tre menu solo con `live`; avvisi 30 giorni e 100 bozze.
- `bulk-image-upload.tsx`: collega le nuove funzioni e `addSharedImageCategory`, ricaricando l'elenco categorie.
- Test: regole pure e funzioni server; `src/components/platform/AGENTS.md` e memoria della galleria aggiornati.
- `shared-images.functions.ts`: `listSharedImages` e le proposte per nome in `product-images.functions.ts` escludono le archiviate; le letture per id dei prodotti collegati restano invariate. Nuove `listArchivedSharedImages` e `archiveSharedImage`. Il controllo doppione di `saveSharedImage` e `findSharedImageMatches` dicono anche se l'immagine identica è archiviata; il confronto per nome simile esclude le archiviate.
- Galleria (`platform-image-library.tsx`, `image-library-shared.tsx`): cestino con `AlertDialog`, sezione «Archiviate (n)» con «Ripristina». `platform-audit-labels.ts`: due frasi nuove.
