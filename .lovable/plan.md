# Portare Trevi Incassi dentro l'Hub

Nessuna modifica fatta: ho letto il codice dell'Hub, il suo database e una copia in sola lettura di Trevi Incassi.

## 1. L'Hub oggi
- Stack: React 19, TanStack Start 1.168.60 + Router 1.170.41, React Query 5, Tailwind 4, shadcn/ui (47 componenti), Vite 8, Lovable Cloud con `@supabase/supabase-js` 2.116. Migrazioni: 139.
- Incassi usa lo stesso identico stack (stesse versioni di Start, Router, Tailwind, Vite; supabase-js 2.118; 164 migrazioni). Il codice è quindi trasportabile senza riscritture di base.
- Aziende: `companies` (`can_buy`, `can_sell`, `status`), `company_members` (`user_id`, `status`), `company_member_roles` (`role`: `amministratore`, `operatore`, `trasportatore`), `company_ownerships` (titolare). Team interno: `platform_team_members` (`is_super`, `perm_*`).
- Azienda che vende: `register_company` → `request_company_sell` → `decide_company_sell_request` (super admin) accende `can_sell`.
- Ruolo a un utente: `create_collaborator_invitation` → `accept_collaborator_invitation`; modifica con `manage_company_collaborator` (`set_roles`). La pagina «Collaboratori» è ancora mockup.
- Oggi `trevi srl` nell'Hub ha 1 solo membro attivo; l'Hub ha 12 utenti in tutto.

## 2. Dove vivrebbe Incassi
- Dimensione reale: 65 tabelle, circa 296 funzioni, 4 archivi file (`documenti-pdf`, `note-foto`, `scontrini`, `assistenza`), 34 pagine, uso offline e notifiche push.
- Proposta: schema separato `incassi`, senza `company_id` sulle 65 tabelle. Motivi: nessuna riscrittura di tabelle e funzioni, nessun rischio di nomi doppi con l'Hub (oggi non ce ne sono, verificato), un solo punto di aggancio: una riga di impostazione che lega lo schema a `trevi srl`.
- Avvertenza: lo schema `incassi` va esposto all'app e tutte le chiamate di Incassi vanno puntate lì; le funzioni hanno `search_path` da adeguare. È il lavoro più grosso e più rischioso.
- Ruoli: Incassi ha `dipendenti` + `dipendente_ruoli` (`admin`, `cassiere`, `trasportatore`, `acquirente`) letti da `ha_ruolo()` in tutte le regole. Proposta: in una prima fase restano così, con `dipendenti` legato al `company_members` di `trevi srl`. Solo dopo, i ruoli Incassi diventano i ruoli aziendali nuovi dell'Hub (`cassiere` da aggiungere all'elenco già proposto; `trasportatore` esiste; `admin` = `amministratore`; `acquirente` = Acquisti), con `ha_ruolo()` che li legge da `company_member_roles`.
- Accesso: Incassi entra con lista «Chi sei?» + PIN, password, Google e passkey; l'Hub solo email+password verificata. Sono due modelli diversi: il PIN dei trasportatori va conservato, altrimenti alle 5 di mattina non entrano.
- Menu: nuovo gruppo «Incassi» in `NAV_ITEMS`, visibile solo a `trevi srl` (tramite `company_features`), con le voci di `src/lib/ruoli.ts`. Chi ha solo ruoli Incassi apre direttamente la sua pagina («Oggi»).
- Tema: Incassi adotta i colori dell'Hub (ocra + blu notte); le sue schermate da smartphone, la coda offline e le notifiche push vanno portate identiche e provate su telefono vero.

## 3. Il ponte attuale
Oggi (verificato):
- Incassi → Hub: `hub_documenti`, `hub_sync_queue`, `hub_doc_pagamento`, `hub_pagamenti`, `hub_saldi` e i lavori `/api/public/jobs/hub-documenti` e `hub-contabilita` inviano con `X-Incassi-Key` a `/api/public/integrations/trevi-incassi/documents`.
- Hub: `supplier_delivery_documents` (33 righe), `hub_contab_documenti` (1.889), `hub_contab_pagamenti` (610), `hub_contab_saldi` (248), più `hub_contab_versioni`, `hub_contab_doc_notified`, `hub_contab_doc_requests`.
- Hub → Incassi: `/api/public/hub/conto-cliente`, `/hub/pdf`, `/hub/ddt-senza-ordine`, `/hub/sollecito-letto`.

Con un solo database:
- Si elimina: chiavi, code, copie, invii, riconciliazioni, ritardi, limite di 31 giorni, PDF chiesti via rete.
- Il documento diventa lo stesso record: `incassi.documenti` è l'originale.
- Diventerebbero viste sull'originale: `hub_contab_documenti`, `hub_contab_pagamenti`, `hub_contab_saldi`.
- `supplier_delivery_documents` no, non subito: ha dati propri dell'Hub (`purchase_order_id`, `buyer_company_id`, `link_status`, `link_reason`) ed è referenziata da `purchase_orders.source_document_id` e `supplier_delivery_document_ignores`. Resta tabella, alimentata da un trigger interno al posto della chiamata di rete.
- Si rompe se fatto male: ricezione merci, chiusura automatica dopo un'ora, ordini telefonici, «DDT da abbinare» e «Documenti e fatture» leggono tutti queste tabelle. Vanno cambiati per ultimi, uno alla volta.

## 4. Strategie

**A. Tutto in un progetto, schema `incassi`, passaggio di domenica**
- Tempi realistici: 6–10 settimane di lavoro e prove, poi una domenica.
- Rischi: alti. Copia di dati e file tra due database diversi; gli accessi (PIN, password, passkey) probabilmente non si copiano e andrebbero reimpostati per tutti; 296 funzioni da adeguare; offline e push da riprovare.
- Rollback: Incassi vecchio resta intatto e si riaccende lunedì, ma solo se la domenica non si è scritto nulla di nuovo nell'Hub.
- Da verificare prima di promettere: se è possibile esportare l'intero database e gli utenti di Incassi. Non l'ho potuto confermare da qui.

**B. Guscio unico, Incassi ancora separato**
- Cosa è davvero possibile: voce «Incassi» nel menu dell'Hub che apre Incassi su `incassi.suitefficio.com`, stessa grafica. Nessun dato spostato, ponte invariato.
- Limite da dire chiaro: finché i database sono due, il login unico vero non c'è. Si entra due volte (una per app). Non si può nemmeno avere `suitefficio.com/incassi` servito da un altro progetto.
- Tempi: 2–5 giorni. Rischi: minimi. Rollback: togliere la voce di menu.

**C. Consigliata: fusione a passi, Incassi sempre acceso**
1. B subito (menu e sottodominio).
2. Nell'Hub: nuovi ruoli aziendali e pagina «Collaboratori» (lavoro già richiesto), con `cassiere`.
3. Nell'Hub: schema `incassi` vuoto e codice di Incassi portato dentro, spento per tutti, provato con dati copiati.
4. Prove di copia ripetute di domenica, senza passare: si misura durata e si confrontano i totali (documenti, pagamenti, saldi, cassa).
5. Domenica di passaggio; il lunedì Incassi vecchio resta in sola lettura una settimana.
6. Solo dopo: ponte sostituito da viste e trigger, un pezzo alla volta.
- Tempi: 8–12 settimane, ma ogni passo è reversibile e nessuno ferma il lavoro 5–15.

**«Domani» in sicurezza**: sottodominio `incassi.suitefficio.com`, voce di menu nell'Hub, elenco di utenti e ruoli Incassi confrontato con `company_members` di `trevi srl`, verifica dell'esportabilità di dati e accessi.

## 5. Dominio e pubblicazione
- `suitefficio.com` è collegato a questo progetto; un dominio serve un solo progetto.
- Con due progetti: sottodominio `incassi.suitefficio.com` collegato al progetto Incassi (Impostazioni progetto → Domini). `trevi-incassi.lovable.app` continua a funzionare.
- Con un solo progetto (dopo la fusione): `suitefficio.com/incassi/...` come pagine dell'Hub. L'app installata sui telefoni e le notifiche push sono legate all'indirizzo: cambiando indirizzo vanno reinstallate e riattivate da ogni trasportatore.
- Attenzione: i cambi al database dell'Hub sono subito in produzione, anche senza pubblicare. Dopo la fusione, ogni modifica all'Hub tocca anche Incassi.

## 6. Cosa NON fare
- Non toccare il progetto Incassi né il suo database durante i preparativi; nessuna migrazione lì per «preparare» la fusione.
- Non spegnere né cambiare il ponte (`X-Incassi-Key`, `hub_sync_queue`, i lavori programmati) prima che il sostituto sia provato.
- Non trasformare in viste `supplier_delivery_documents` e le `hub_contab_*` prima del passaggio.
- Non cambiare PIN, accesso o indirizzo ai trasportatori senza averli avvisati e senza una domenica di prova.
- Non fare prove su `trevi srl`: solo 3 EMME ROMA SRL e dati copiati.
- Non passare in un giorno lavorativo, né tra le 5 e le 15.
- Non riscrivere ruoli e regole di Incassi nello stesso passo in cui si spostano i dati.
- Non cancellare Incassi vecchio dopo il passaggio.

## Raccomandazione
Strategia C: partire da B questa settimana, fare prima i ruoli aziendali, e decidere la fusione dei dati solo dopo aver verificato che dati e accessi di Incassi si possono esportare e dopo una prova di copia riuscita.

## Decisioni per Andrea
1. Va bene C, con B come primo passo?
2. Accetti che nella fase B si entri due volte (Hub e Incassi)?
3. Sottodominio: `incassi.suitefficio.com` va bene?
4. Dopo la fusione i trasportatori mantengono «Chi sei?» + PIN, o passano a email+password come l'Hub?
5. È accettabile far reimpostare PIN/password e reinstallare l'app a tutti in una domenica?
6. Incassi resterà solo di Trevi, o in futuro lo vuoi offrire ad altre aziende? (Se sì, conviene `company_id` invece dello schema separato: lavoro molto maggiore.)
7. Chi prova su telefono la domenica di passaggio?

## Dettagli tecnici
- Schema `incassi` esposto all'API; funzioni SECURITY DEFINER con `search_path = incassi, public`.
- Aggancio a `trevi srl`: una riga di configurazione + `company_features` per il menu; `dipendenti.user_id` legato a `company_members`.
- Fine ponte: trigger da `incassi.documenti` verso `supplier_delivery_documents` tramite la stessa procedura `saveIncassiDocument`; viste per `hub_contab_*` con le stesse colonne.
