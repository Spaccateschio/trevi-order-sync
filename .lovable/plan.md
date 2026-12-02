# Ruoli aziendali e accesso a pagamento

## RUOLI

### 1. Cosa esiste oggi (verificato su codice e database)
- Tabelle: `company_members` (`company_id`, `user_id`, `status` attivo/disattivato/revocato, `invited_by`), `company_member_roles` (`member_id`, `company_id`, `role`), `company_ownerships` (`company_id`, `owner_member_id`: il titolare).
- Ruoli previsti (tipo `app_role`): `amministratore`, `operatore`, `trasportatore` (`piattaforma` non è un ruolo aziendale).
- Uso reale: 10 righe, tutte `amministratore`. Nessun `operatore` o `trasportatore`. 9 aziende, una sola con 2 membri.
- Dove si controllano:
  - Database: `is_company_member(_company_id)`, `is_company_admin(_company_id)`, `has_company_role(_company_id, _role)`, `is_company_owner(_company_id)`. Su 159 regole di accesso, 87 chiedono solo «membro attivo», 43 «amministratore», nessuna un ruolo specifico. Nelle funzioni: 118 «membro», 80 «amministratore», 10 con ruolo specifico.
  - Menu: `src/lib/navigation.ts` (`NAV_ITEMS`, campi `roles` e `capability`). Solo amministratore: Azienda, Magazzino/Zone, Danea. Amministratore o operatore: Preparazione. Amministratore o trasportatore: Consegne. Tutto il resto è aperto a ogni membro.
- In pratica oggi esistono due livelli: amministratore (configura) e «qualsiasi membro» (fa quasi tutto il lavoro operativo, prezzi compresi).
- Invito: `create_collaborator_invitation` (solo titolare; nome, email, ruoli) → tabella `collaborator_invitations` → l'invitato accetta con `accept_collaborator_invitation`. Reinvio e revoca: `resend_collaborator_invitation`, `revoke_collaborator_invitation`.
- Cambio ruolo: `manage_company_collaborator` (azioni `set_roles`, `deactivate`, `reactivate`). Il titolare non si può declassare né disattivare; solo lui gestisce altri amministratori.
- La schermata «Collaboratori» è ancora un mockup (`src/components/team-mockup`): le funzioni ci sono, la pagina reale no.

### 2. Proposta di ruoli
Decisioni già prese da Andrea (in memoria): ruoli sommabili, un ruolo nuovo non toglie diritti a uno vecchio, niente motore generale dei permessi, controlli anche nel database, prezzi nascosti rinviati. La proposta le rispetta; «Vendite», «Contabilità» e «Sola lettura» sono nuovi rispetto a quelle decisioni.

| Ruolo | Pagine | Azioni | Prezzi |
|---|---|---|---|
| Titolare / Amministratore | Tutte | Tutte, collaboratori, impostazioni, Danea | Sì |
| Acquisti (compratore) | Lista, Inventario, Fabbisogno, Ordini fornitore, Fornitori, Catalogo, Prodotti | Crea e invia ordini, acquisti diretti (non li annulla) | Sì |
| Magazzino / ricezione | Ricezione, Ordini fornitore (lettura), Inventario | Conferma carico, contestazioni, conteggio (non chiude né riapre l'inventario generale) | No |
| Preparatore | Preparazione | Prepara righe, segna pronto, stampa | No |
| Vendite | Ordini clienti, Clienti, Prodotti e listini, DDT da abbinare | Gestisce ordini clienti, ordini telefonici, scarico Danea | Sì |
| Contabilità | Documenti e fatture, Prodotti (lettura) | Solo lettura e richiesta documenti | Sì, lettura |
| Trasportatore | Consegne | Stati di consegna | No |
| Sola lettura | Le pagine del proprio profilo | Nessuna scrittura | Da decidere |

Come applicarlo senza rompere nulla:
- Aggiungere i nuovi valori a `app_role`; nessuna riga esistente cambia. I 10 amministratori attuali (Trevi compresa) restano identici.
- `operatore` resta com'è oggi («membro che fa tutto l'operativo»), così chi lo usasse in futuro non perde nulla. I ruoli nuovi sono ristretti: chi ha solo ruoli nuovi vede solo le loro pagine.
- Menu: aggiungere i ruoli nuovi nel campo `roles` di `NAV_ITEMS`.
- Database: una sola funzione nuova `company_member_can(_company_id, _area)` che traduce ruolo → area (acquisti, ricezione, preparazione, vendite, contabilità). Le funzioni di scrittura di ogni area aggiungono questo controllo accanto a `is_company_member`. Si procede un'area per volta, con prova di congelamento per l'amministratore prima e dopo.
- Prezzi nascosti: è la parte più delicata, perché oggi ogni membro legge prezzi e costi direttamente. Va fatta come passo separato, dopo i ruoli.
- Prima cosa da costruire: la pagina reale «Collaboratori» (invito, ruoli, disattiva) al posto del mockup.

## ACCESSO A PAGAMENTO

### 3. Come si attiva oggi un'azienda
- Registrazione: `register_company(...)` crea `companies` con `can_buy` e `status='attivo'`; «Vendo» non nasce mai attivo.
- «Vendo»: l'amministratore chiama `request_company_sell` → riga in `company_sell_requests` (`status` in_attesa/approvata/rifiutata/annullata) → il super admin decide con `decide_company_sell_request`, che è l'unico punto che accende `companies.can_sell`. Il trigger `_company_sell_guard` impedisce a chiunque altro di accenderlo.
- Controlli d'uso: `company_buys`, `company_sells` nel database; `capability` nel menu.
- Funzioni extra per azienda: `company_features` (`feature_key`, `enabled`), oggi solo `assistente_vocale`.
- Stato reale: 9 aziende attive, 1 sola con «Vendo»; 2 richieste passate (1 rifiutata, 1 annullata). Le email delle richieste sono spente nel codice (`SELL_REQUEST_EMAILS_ENABLED = false`).
- Non esiste nulla su piani, abbonamenti o pagamenti.

### 4. Pagamenti disponibili in Lovable
Due soluzioni integrate, senza chiavi da inserire: Paddle e Stripe.

| | Paddle | Stripe |
|---|---|---|
| Abbonamenti mensili/annuali, prova gratuita, codici sconto | Sì | Sì |
| Portale cliente (disdetta, carta, fatture) | Sì | Sì |
| Aggiornamento automatico dello stato nell'app | Sì | Sì |
| Chi vende al cliente e gestisce IVA e ricevute | Paddle (rivenditore) | Stripe solo con «Managed Payments» dove ammesso; altrimenti l'IVA resta a carico tuo |
| Costo | 5% + 0,50 $ a transazione | Tariffe standard Stripe |

- Ambiente di prova in anteprima (carte finte, nessun addebito); reale solo sul sito pubblicato dopo la verifica del fornitore di pagamento.
- Serve: piano Lovable Pro o superiore; compilare il modulo di attivazione (nome, email, ragione sociale, paese); poi la verifica per andare in produzione.
- L'attivazione non si può fare da questa sessione: va richiesta dalla chat dell'editor di Lovable, dove compare il modulo. Nessuna chiave va scritta in chat.
- Attenzione specifica di questo progetto: anteprima e sito pubblicato usano lo stesso database. Un pagamento di prova non deve mai attivare un'azienda reale: i pagamenti di prova varranno solo per 3 EMME ROMA SRL.

### 5. Modello proposto
- Piani (da confermare): «Compro» gratuito; «Vendo» a pagamento mensile o annuale, con prezzo base e scaglioni per numero di clienti collegati oppure di collaboratori.
- Prova gratuita di «Vendo» (es. 30 giorni) gestita dal fornitore di pagamento.
- Nuova tabella `company_subscriptions` (azienda, piano, stato: in_prova / attivo / scaduto / sospeso / disdetto, fine periodo, ambiente prova/reale), scritta solo dalle notifiche del fornitore di pagamento, mai dal browser.
- «Vendo» attivo = approvazione del super admin E abbonamento valido. Si aggiunge il controllo dell'abbonamento dentro `company_sells`; `can_sell` e il suo trigger non cambiano.
- Conciliazione con la regola attuale (consigliata): approvazione solo alla prima attivazione. L'azienda chiede «Vendo», il super admin approva, poi parte prova/pagamento. Rinnovi, sospensioni per mancato pagamento e riattivazioni dopo il pagamento sono automatici. Sospensione e revoca decise dal super admin restano sopra a tutto: pagare non le aggira.
- Mancato pagamento: periodo di tolleranza (es. 7 giorni con avviso), poi «Vendo» nascosto senza cancellare nulla. Come già deciso: gli ordini inviati prima si possono completare, niente ordini nuovi; «Compro» resta utilizzabile.
- Cambio piano e fatture: dal portale del fornitore di pagamento, con pulsante «Gestisci abbonamento» in Impostazioni → Azienda (solo titolare).
- Aziende già attive (Trevi): esenti con un contrassegno esplicito, finché Andrea non decide diversamente.

### 6. Aggiunte alla pagina «Analisi»
Scheda «Abbonamenti»: ricavo ricorrente mensile e annuale, aziende in prova / attive / in tolleranza / sospese / disdette, passaggi da prova a pagamento, abbandoni e loro motivo, ricavo medio per azienda, pagamenti falliti, richieste «Vendo» in attesa. Prima come mockup.

### 7. Da far verificare a commercialista e legale (nessun parere mio)
- Chi è il venditore verso il cliente: con Paddle (e Stripe «Managed Payments») è il fornitore di pagamento. Come si registra questo in contabilità e quali fatture emette Andrea.
- Fatturazione elettronica italiana (SdI) verso clienti italiani con partita IVA: se la ricevuta del fornitore di pagamento basta o serve altro.
- IVA: aliquota, inversione contabile, clienti esteri (es. Francia).
- Condizioni d'uso e contratto di abbonamento: rinnovo automatico, disdetta, sospensione, conservazione ed esportazione dei dati dopo la disdetta.
- Informativa privacy e nomina a responsabile del trattamento (l'app tratta dati commerciali delle aziende clienti); ruolo del fornitore di pagamento.
- Recesso e rimborsi; requisiti del fornitore di pagamento per essere approvati (pagina prezzi, condizioni, rimborsi pubblici).

## Fasi consigliate
1. Ruoli A: pagina reale «Collaboratori» (inviti e ruoli attuali), mockup prima.
2. Ruoli B: nuovi ruoli nel menu e nel database, un'area per volta, con prova che l'amministratore resta identico.
3. Ruoli C: prezzi nascosti per Magazzino, Preparatore, Trasportatore.
4. Pagamenti A: mockup di piani, pagina prezzi e scheda «Abbonamenti».
5. Pagamenti B: attivazione dei pagamenti in modalità prova, solo su 3 EMME; abbonamento → stato → «Vendo».
6. Pagamenti C: produzione, dopo le verifiche fiscali e legali.

## Domande per Andrea
1. Ruoli: confermi l'elenco? «Sola lettura» vede i prezzi? «Contabilità» serve subito?
2. Chi può invitare collaboratori: solo il titolare (come oggi) o anche gli amministratori?
3. Piani: cosa si paga (solo «Vendo»?), prezzo, mensile/annuale, scaglioni per clienti collegati o per collaboratori, durata della prova.
4. Approvazione «Vendo»: va bene «solo alla prima attivazione, poi automatico»?
5. Trevi e le aziende già attive: esenti?
6. Paddle (IVA e ricevute gestite da loro, 5% + 0,50 $) o Stripe? Meglio deciderlo dopo aver sentito il commercialista.
7. Giorni di tolleranza prima della sospensione.

## Dettagli tecnici
- Nuovi valori di `app_role` aggiunti con migrazione separata dall'uso; `company_member_can` SECURITY DEFINER con `search_path = public`.
- `company_subscriptions` con RLS: lettura per l'amministratore dell'azienda e il super admin; scrittura solo `service_role` dalle notifiche di pagamento, con colonna d'ambiente (prova/reale) e rifiuto delle notifiche di prova per aziende non di prova.
- Nessuna modifica a ordini, Danea, Incassi, ricezione.
