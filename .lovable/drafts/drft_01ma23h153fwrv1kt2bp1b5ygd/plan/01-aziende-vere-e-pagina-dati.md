# Amministratore di più aziende: azienda vera al clic e pagina dati

Solo aggiunte. Nessun dato inventato nell'app, nessuno spazio separato, nessuna chiamata a Trevi Incassi, nessuna email.

## Cosa ho verificato oggi

Come l'amministratore è collegato alle sue aziende
- L'accesso vero sta in `company_members` (`company_id`, `user_id`, `status = 'attivo'`) più `company_member_roles` (`member_id`, `company_id`, `role = 'amministratore'`). Il titolare è in `company_ownerships` (`company_id`, `owner_member_id`).
- `customer_link_groups` (`seller_company_id`, `owner_email`, `color`) e `customer_link_group_members` (`group_id`, `customer_record_id`) ricordano solo la scelta del fornitore. Non danno accesso.
- Quando il cliente conferma (`customer_link_request_items.state = 'confermata'`, `buyer_company_id`), la funzione `decide_customer_link` crea la riga in `company_members` con ruolo amministratore. Da lì in poi vale solo quella.
- `supplier_customer_relations` (`seller_company_id`, `buyer_company_id`, `status`, `customer_record_id`) lega fornitore e azienda cliente, non la persona.

Come funziona oggi il cambio azienda
- L'app legge tutte le righe attive di `company_members` dell'utente. Se sono più di una compare il selettore «Azienda attiva» (menu laterale su computer, barra in alto su telefono).
- Alla scelta: l'azienda viene ricordata sul dispositivo (chiave `trevi-fruit-active-company:<utente>`), tutti i dati caricati vengono svuotati e si apre la Dashboard di quell'azienda. Da quel momento ogni pagina lavora sull'azienda scelta.
- Non esiste un campo «azienda attiva» nel database: ogni lettura passa l'azienda e il database controlla con `is_company_member` / `is_company_admin` e l'utente entrato.

Cosa succede oggi cliccando un'azienda nel sottomenu sotto Panoramica
- Quel sottomenu esiste solo dentro `/amministratore-anteprima`. Il clic non cambia l'azienda attiva: resta sulla stessa pagina e mostra aziende, locali e numeri d'esempio. Aprendo un locale si entra nello «spazio del locale», che lavora sull'azienda con cui si è entrati, qualunque nome si sia cliccato.

Dove sono oggi gli importi nell'Hub
- `supplier_delivery_documents`: DDT con `buyer_company_id`, `seller_company_id`, `doc_number`, `doc_date`, `lines` (codice, descrizione, quantità, U.M., prezzo, totale). L'azienda cliente oggi non li legge direttamente: passano da una lettura protetta dopo il controllo di appartenenza.
- `hub_contab_documenti`: documenti e fatture con `seller_company_id`, `customer_code`, `tipo`, `numero`, `data`, `totale`, `pagato`, `residuo`, `scadenza`, `fattura`, `destinazione`. Il cliente vede solo i propri tramite `my_contab_customer_codes()`.
- `purchase_orders` / `purchase_order_items`: ordini e quantità, senza importi affidabili.
- `goods_receipts` / `goods_receipt_items` (carichi con costo reale) e `supplier_price_observations` (storico prezzi) esistono ma nella bozza sono vuote.

Punto da confermare
- Entrambe le tabelle con importi sono state riempite da copie arrivate da Trevi Incassi (`source = 'trevi_incassi'`). Sono però già salvate nell'Hub. Propongo di leggere solo ciò che è già salvato, senza nessuna chiamata a Incassi: quindi niente saldo in tempo reale e niente PDF in questa pagina. Se invece vuoi escludere anche queste due tabelle, la pagina potrà mostrare solo ordini e quantità, senza euro. Dimmi quale delle due.

## 1. Clic sul nome = azienda vera

- Sotto «Panoramica», nel menu laterale e nel pannello su telefono, compare l'elenco delle aziende vere dell'utente (da `company_members`), solo se sono più di una. L'azienda attiva è evidenziata.
- Il clic usa lo stesso identico comando del selettore «Azienda attiva»: ricorda la scelta, svuota i dati caricati, apre la Dashboard di quell'azienda con i suoi dati, prezzi e collaboratori. Nessuna regola nuova, nessuna modifica al database.
- Il selettore «Azienda attiva» resta dov'è.
- Chi ha una sola azienda non vede nulla di diverso.

## 2. Pagina «Riepilogo aziende» (solo amministratore, sola lettura)

Accesso
- Voce «Tutte le aziende» in cima all'elenco sotto Panoramica. Visibile solo a chi è amministratore di almeno un'azienda. Gli altri ruoli non la vedono e l'indirizzo diretto mostra «pagina riservata».
- Contiene solo le aziende in cui l'utente ha `company_member_roles.role = 'amministratore'`. Un'azienda in cui è solo operatore resta fuori.

Filtri
- Azienda: «Tutte le aziende» oppure una sola.
- Periodo: da data a data, con scorciatoie mese per mese. Predefinito: mese in corso.
- I filtri stanno nell'indirizzo, così la pagina si può ricaricare e condividere.

Contenuto
- Totale acquisti in euro: somma dei `lines[].total` dei DDT in `supplier_delivery_documents` con `buyer_company_id` tra le aziende scelte e `doc_date` nel periodo. Numero di DDT accanto.
- Per azienda: una riga con totale e numero documenti, per confrontarle.
- Grafico mese per mese (o giorno per giorno se il periodo è corto) degli stessi totali.
- Prodotto più acquistato: dalle righe dei DDT, raggruppate per codice e U.M.; quantità di U.M. diverse non si sommano mai. Primi 10.
- Prodotto più venduto: solo per le aziende che vendono, dai DDT in cui l'azienda è `seller_company_id`. Se nessuna vende, il riquadro non compare.
- Prezzi: per i prodotti in elenco, ultimo prezzo e prezzo medio del periodo dalle righe dei DDT, con il fornitore. Dove esiste, anche lo storico di `supplier_price_observations`.
- Fatture e documenti: elenco da `hub_contab_documenti` (tipo, numero, data, totale, pagato, residuo, scadenza), con l'azienda a cui appartiene. Non si somma al totale acquisti, per non contare due volte la stessa merce.
- Ordini: solo conteggio degli ordini inviati nel periodo (`purchase_orders.sent_at`, esclusa la bozza). Mai euro dagli ordini.
- Dove un dato non c'è compare «—» o «Nessun documento nel periodo». Nessun numero stimato.

## 3. Anteprima `/amministratore-anteprima`: cosa propongo di non usare

Solo elenco. Non elimino nulla senza il tuo ok.

- La pagina `/amministratore-anteprima` e il comando «Come lo vede il cliente (anteprima)» nella pagina Clienti.
- La panoramica di gruppo con numeri d'esempio e il selettore «Guarda come».
- L'albero finto «aziende → locali» nel menu laterale e l'icona «Aziende e locali (anteprima)» su telefono: sostituito dall'elenco vero del punto 1.
- Lo «spazio del locale» (schede Lista della Spesa, Inventario, Acquisti, Documenti per un locale).
- I dati inventati dell'anteprima (aziende, locali, persone, documenti, ordini d'esempio).
- Nei dati d'esempio di questa bozza: le tre destinazioni e i luoghi creati per «Trevi Fruit Srl».

Proposta: in questo passo tolgo solo i due ingressi (comando nella pagina Clienti e albero finto nel menu) così non si confondono con le aziende vere; il resto resta nel codice, non raggiungibile dai menu, finché non decidi.

## 4. Cosa resta com'è

- Densità «Compatta», riga «Va in», «Dividi tra i luoghi», filtro «Destinazione» e totale per destinazione restano nelle pagine vere di Lista della Spesa e Inventario di ogni azienda.
- I luoghi di conservazione e il loro legame con prodotti e destinazioni restano invariati.
- Selettore «Azienda attiva», conferma aziende in Dashboard, Documenti e fatture: invariati.
- Trevi Incassi: non toccato.

## Prove nella bozza

- Aggiungo ai dati d'esempio di questa bozza una persona inventata amministratore di tre aziende inventate, con DDT, documenti e ordini inventati (P.IVA, codici e indirizzi di fantasia) e una quarta azienda in cui è solo operatore, per verificare che resti fuori.
- Controlli: clic su ogni azienda apre la sua Dashboard; il riepilogo somma solo le aziende amministrate; i filtri azienda e periodo cambiano totali, grafico e documenti; un operatore non entra nella pagina.
- Nessuna email, nessun invio ai clienti, nessun dato reale.

## Dettagli tecnici

- Punto 1: solo interfaccia. `app-shell.tsx` mostra `identity.memberships` sotto Panoramica e chiama `handleCompanyChange` (`selectActiveCompany` + svuotamento query + `/dashboard`). `useOverviewNavPreview` non viene più montato nel menu.
- Punto 2: una funzione di sola lettura nel database, `admin_companies_summary(_from date, _to date, _company_ids uuid[] default null)`, `SECURITY DEFINER`, `search_path = public`, eseguibile solo da utenti entrati. Dentro restringe sempre a `has_company_role(company_id, 'amministratore')` con `auth.uid()`; un'azienda chiesta ma non amministrata viene ignorata. Restituisce aziende, totali, serie per mese, prodotti, prezzi, documenti, conteggio ordini. Nessuna tabella nuova, nessuna colonna cambiata, nessuna scrittura.
- I documenti di `hub_contab_documenti` si attribuiscono all'azienda con la stessa regola di `my_contab_customer_codes()` (codice cliente univoco per fornitore), limitata alle aziende amministrate.
- Server function `getAdminCompaniesSummary` con `requireSupabaseAuth` e `context.supabase`, mai client privilegiato. Raggruppamenti per mese e classifiche in helper puri (`src/lib/admin-companies-summary.ts`) con test: U.M. diverse non sommate, periodo, filtro azienda, azienda non amministrata esclusa.
- Rotta `/_authenticated/riepilogo-aziende` con filtri in search params; grafici con i componenti già usati nella Home.
- Accettando la bozza arriva nell'app solo la nuova funzione di lettura; i dati d'esempio della bozza non si spostano mai.
