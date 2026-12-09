# Abbonamento fornitori con Stripe

Nessuna modifica fatta. Nessuna pubblicazione. Solo aggiunte: niente colonne tolte o rinominate, ordini e DDT esistenti non toccati.

## 1. Cosa c'è già (letto oggi, sola lettura)

| Cosa | Dove | Note |
|---|---|---|
| Capacità Vendo | `companies.can_sell` (boolean), accanto a `can_buy` | Oggi solo `trevi srl` ce l'ha; le altre aziende, 3 EMME compresa, hanno solo Compro |
| Protezione | trigger `_company_sell_guard` su `companies` | `can_sell` si accende solo da un'approvazione della piattaforma |
| Lettura | `company_sells(company_id)` | La usano 12 funzioni; altre 11 leggono `can_sell` direttamente |
| Richieste Vendo | `company_sell_requests`: `company_id` → `companies`, `requested_by`, `status` (in_attesa / approvata / rifiutata / annullata), `origin` (azienda / registrazione), `decision_reason`, `decided_by`, `decided_at`, date di notifica | Funzioni: `request_company_sell`, `cancel_company_sell_request`, `decide_company_sell_request`, `platform_sell_requests`. 3 EMME ha due richieste chiuse (annullata, rifiutata) |
| Team piattaforma | `platform_team_members`: `user_id` → utente (unico), `is_super`, `status` (attivo / disattivato), permessi `perm_aziende`, `perm_utenti`, `perm_registro`, `perm_assistenza`, `perm_impostazioni` (nessuno / vedi / modifica) | `platform_permission(sezione)`, `is_platform_admin()`, `manage_platform_team_member` |
| Storico piattaforma | `platform_audit_log`: `actor_user_id`, `section`, `action`, `details` | Da riusare per le azioni manuali sugli abbonamenti |

## Il piano del 2/12 (riassunto fedele; non era mai stato mostrato né approvato)

- Stripe integrato di Lovable, Checkout e Customer Portal, nessuna carta nell'app.
- Dati fiscali obbligatori prima del pagamento (`company_billing_profiles`: ragione sociale, partita IVA, codice fiscale, indirizzo, SDI o PEC) e accettazione dei testi con versione e data (`company_terms_acceptances`).
- Il pagamento accendeva Vendo da solo, al posto dell'approvazione; il super admin poteva sempre sospendere o revocare.
- Nessuna prova gratuita, nessuna tolleranza nostra (blocco di Vendo solo a tentativi Stripe esauriti; ordini già inviati completati comunque), prezzi fissi 19,99 €/mese annuale e 26 €/mese mensile IVA inclusa.

Quattro punti di quel piano sono diversi da ciò che chiedi oggi: vedi «Domande».

## 2. Stripe di Lovable

- È disponibile: è la soluzione integrata, gestita da Lovable. Non servono un tuo account Stripe né chiavi per iniziare.
- Non posso attivarla io, né da qui né da una bozza: va chiesta nella chat principale del progetto, dove compare un modulo da compilare. È il tuo unico passo manuale iniziale.
- Costi per te: nessun canone in più. Serve il piano Lovable Pro, che hai già. In prova non paghi nulla. Con i pagamenti reali Stripe trattiene la sua commissione su ogni incasso (stripe.com/pricing); Lovable non aggiunge commissioni.
- Si parte in ambiente di prova, con carte finte. Il passaggio ai pagamenti reali è un passo separato che decidi tu.
- Da verificare dopo l'attivazione, non lo do per certo: prova gratuita gestita da Stripe, cambio di importo dalla pagina amministrativa (su Stripe un prezzo non si modifica, se ne crea uno nuovo), fattura elettronica (a chi spetta).
