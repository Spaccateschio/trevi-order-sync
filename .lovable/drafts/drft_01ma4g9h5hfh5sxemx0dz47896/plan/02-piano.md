## Piano a passi piccoli

### Passo 1 — Dati d'esempio completi
- **Cosa ottieni:** nella bozza Trattoria Da Lino e le altre nove aziende d'esempio hanno le stesse 8 U.M. base delle aziende vere; il menu «Unità di misura» non è più vuoto.
- **Come:** righe aggiunte ai dati d'esempio della bozza (`db/seed.sql`), stesse sigle e descrizioni del trigger, solo per le aziende che non ne hanno.
- **Migrazione:** no. **Nuove regole di accesso:** no.
- **Rischio:** nessuno per l'app: i dati della bozza non arrivano mai all'app.

### Passo 2 — La gestione U.M. visibile anche a chi compra soltanto
- **Cosa ottieni:** in Azienda → Dati generali il riquadro «Unità di misura» compare per ogni azienda, e il pulsante accanto al menu del dialogo porta direttamente a quel riquadro.
- **Come:** in `src/routes/_authenticated/amministrazione.tsx` tolgo la condizione `sells` attorno a `UnitCatalogue` e aggiungo un ancoraggio; in `internal-product-dialog.tsx` il collegamento punta a quell'ancoraggio.
- **Migrazione:** no. **Nuove regole di accesso:** no (stesso comando, stesso controllo amministratore).
- **Rischio:** basso. Chi compra soltanto vede un riquadro in più; verifico che il conteggio «usata da N prodotti» si legga bene anche senza U.M. di vendita.

### Passo 3 — «Aggiungi unità…» dentro i due menu
- **Cosa ottieni:** in «Unità di misura» e in «U.M. del prezzo» l'ultima voce è «Aggiungi unità…»: chiede sigla e descrizione, crea la U.M. e la seleziona nel campo da cui l'hai aperta, senza chiudere il dialogo.
- **Come:** solo `internal-product-dialog.tsx`, riusando `manageUnitOfMeasure` e la stessa cache `company-units` di Impostazioni; uso `entrambi`, sigla duplicata rifiutata con il messaggio già esistente.
- **Migrazione:** no. **Nuove regole di accesso:** no.
- **Rischio:** basso. Nota: nella scheda prodotto la regola salvata è «nessuna associazione automatica dopo la creazione»; qui la U.M. viene solo proposta nel modulo e il prodotto si salva comunque con «Crea prodotto». Quella regola resta invariata per la scheda.

### Passo 4 — Verifica
- Provo nella bozza, come amministratore di Trattoria Da Lino: menu pieno, creazione di una U.M. al volo, creazione di un prodotto a mano, apertura del riquadro in Azienda.
- Controllo che un'azienda con U.M. Danea non cambi di una riga.
- Nessun invio, nessuna email, nessun dato reale.

## Cosa non faccio
- Nessuna migrazione: il set base alla registrazione esiste già e nell'app vera nessuna azienda è senza U.M.
- Nessuna cancellazione o rinomina di U.M., nessuna modifica a `manage_unit_of_measure`, `register_company`, `ensure_danea_sale_unit` o alle regole RLS.

## Idee facoltative (solo se le chiedi)
- Aggiungere «Confezione» al set base delle nuove aziende: richiede una migrazione e la scelta di una sigla (`conf`?) per non duplicare «confezione (da Danea)».
- Permettere anche all'operatore di creare prodotti a mano e U.M.: richiede nuove regole di accesso nel database, oggi riservate all'amministratore.
- Rete di sicurezza una tantum per aziende senza U.M.: oggi interesserebbe zero aziende reali.
