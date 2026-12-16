# Home piattaforma e analisi di mercato

Solo piano: nessuna modifica al codice, nessuna migrazione e nessuna pubblicazione finché non approvi. Tutto additivo: il Pannello attuale e le altre pagine restano come sono.

## 1. Stato attuale, pagina per pagina (verificato nel codice e nella struttura dati)

Reali:
- /piattaforma (Pannello): `getPlatformStats` conta `companies` (`status='attivo'`), `profiles`, `purchase_orders.created_at` (mese e oggi); attività da `platform_audit_log` (`actor_user_id`, `section`, `action`, `details`, `created_at`).
- Aziende e scheda: `companies` (`legal_name`, `city`, `status`, `can_buy`, `can_sell`, `created_at`), `company_members.company_id`, `purchase_orders.company_id`.
- Utenti: `profiles` (`user_id`, `first_name`, `last_name`, `status`), `company_members`, `company_member_roles.role`, email e ultimo accesso dagli account.
- Richieste Vendo: funzione `platform_sell_requests` su `company_sell_requests`.
- Registro: `platform_audit_log`. Team: `platform_team_members`. Libreria immagini: `shared_product_images`.
- Statistiche: funzione `platform_usage_snapshot` su `platform_usage_events` (`occurred_at`, `event_type`, `page_key`, `element_key`, `area`, `device`, `visit_id`, `metric_value`).

Finte (solo dati di esempio nel codice, nulla salvato):
- Analisi (`platform-analytics-demo-data.ts`), Abbonamenti (`subscription-demo-data.ts`), pannello-anteprima, registro-anteprima e ordini-anteprima (`platform-control-demo-data.ts`), /piattaforma-anteprima (`platform-home-demo-data.ts`), Icone dell'app, Assistenza e Impostazioni (`platform-mock-data.ts`; non esiste una tabella di assistenza).

Le pagine finte sono oggi nascoste dal menu (`platform-demo-visibility.ts`).

Due cose che non tornano nelle pagine reali (non le tocco senza il tuo ok):
- Aziende: «ultima attività» è calcolata una volta sola per tutte, quindi ogni azienda mostra la stessa data.
- Utenti: il ruolo è cercato con una chiave diversa da quella con cui è salvato, quindi con ogni probabilità resta vuoto.

## 2. Dati d'uso: cosa c'è e cosa manca

Già raccolti:
- Pagine aperte, clic, tempo sulla pagina, errori: `platform_usage_events`, senza utente né azienda, solo per 6 pagine aziendali (Lista della Spesa, Ordini clienti, Inventario, Prodotti, Preparazione, Catalogo) e 5 della piattaforma.
- Ordini e righe: `purchase_orders` (`created_at`, `sent_at`, `status`, `origin`, `company_id`, `relation_id`) e `purchase_order_items` (`product_name`, `product_code`, `ordered_quantity`, `unit_code`, `unit_cost`, `price_unit_code`).
- Consegnato: `supplier_delivery_documents` (`doc_date`, `seller_company_id`, `buyer_company_id`, `lines`).
- Zone: `companies` (`city`, `province`, `postal_code`, `delivery_city`, `delivery_province`) e `addresses` (`city`, `province`).
- Danea: `danea_sync_runs` (`outcome`, `finished_at`, `error_message`), `danea_sync_issues`, `danea_auth_failures`.
- Nuovi utenti: `profiles.created_at`.

Mancano:
- Ruolo e tipo azienda (compra/vende) negli eventi d'uso: deciso il 2/12, non ancora presente nella tabella.
- Storico degli accessi: esiste solo l'ultimo accesso di ogni utente, non quanti accessi al giorno.
- Le altre pagine dell'app (Home, Ordini fornitore, Consegne, Impostazioni e così via) non sono tracciate.
- Assistenza e avvisi della piattaforma: nessuna tabella.
- Consenso e informativa: nel codice non esiste oggi alcuna accettazione di termini o privacy, né una pagina informativa. Quindi nessuno «ha già accettato»: il messaggio riguarderà tutti gli utenti.
- Scadenza dei dati d'uso: oggi non vengono mai cancellati.

Non posso confermare da qui quanti eventi d'uso e quante righe di registro ci sono nell'app vera: questa bozza ha dati propri.
