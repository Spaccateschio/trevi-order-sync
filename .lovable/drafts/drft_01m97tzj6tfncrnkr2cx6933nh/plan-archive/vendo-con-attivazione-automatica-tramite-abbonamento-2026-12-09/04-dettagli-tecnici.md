## Dettagli tecnici

Stato attuale (letto oggi):
- `_company_sell_guard` (trigger su `companies.can_sell`): consente il passaggio a true solo se `current_user = 'postgres'` e `app.sell_approval = 'approved'`, impostato unicamente da `decide_company_sell_request` (controllo `_is_active_platform_super()`).
- `company_sell_requests`: `status` in (in_attesa, approvata, rifiutata, annullata), `origin` in (azienda, registrazione), `decided_by`, `decided_at`, `decision_reason`, indice unico su una sola riga in_attesa per azienda; lettura solo `is_company_admin`.
- `register_company`: partita IVA facoltativa, rifiuta una partita IVA già registrata (`companies_vat_normalized_unique`), forza `can_sell = false` e crea la richiesta con origine registrazione.
- Rete chiusa: `available_suppliers`, `search_companies`, `request_supplier_relation` richiedono `companies.is_discoverable`, modificabile solo dal super amministratore (`_companies_discoverable_guard`); lettura di `companies` solo a membri o aziende con una relazione.

Fase reale, solo aggiunte:
- Nuova funzione `activate_company_sell_from_subscription(...)` SECURITY DEFINER, `search_path = public`, EXECUTE solo `service_role`; imposta lo stesso flag `app.sell_approval` dentro la transazione dopo i propri controlli. `_company_sell_guard` non viene modificato.
- `company_sell_requests`: nuove colonne facoltative (modalità di attivazione, riferimento abbonamento, evento Stripe) e ampliamento dei valori ammessi di `status`/`origin`; nessuna colonna rimossa o rinominata.
- Tabelle nuove con RLS: abbonamenti per azienda, eventi Stripe ricevuti (chiave unica sull'evento per i duplicati), pagamenti e rimborsi, prove usate per partita IVA, accettazioni dei testi, regole. Ogni azienda legge solo le proprie righe; la piattaforma tutto tramite funzioni riservate al super amministratore.
- Webhook su percorso pubblico con verifica della firma sul corpo grezzo prima di qualsiasi scrittura.
- Rimborso e apertura della pagina di pagamento: funzioni server con utente autenticato; l'azienda è ricavata dall'appartenenza e il ruolo controllato nel database.
- Riepilogo giornaliero: lavoro programmato che usa l'invio email già presente per le richieste Vendo.
- Stripe si attiva solo dalla chat principale del progetto, in modalità di prova.
