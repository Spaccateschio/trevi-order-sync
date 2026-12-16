# Area amministratore: Home, mercato, agenda, Incassi e marketing

Nessuna modifica, migrazione, pubblicazione o invio finché non approvi. Tutto additivo: il Pannello attuale resta com'è. Fase 1 solo anteprima con dati finti.

## 1. Stato attuale (verificato nel codice e nella struttura dati)

Reali:
- Pannello: `getPlatformStats` conta `companies` (`status='attivo'`), `profiles`, `purchase_orders.created_at`; attività da `platform_audit_log` (`actor_user_id`, `section`, `action`, `details`, `created_at`).
- Aziende: `companies` (`legal_name`, `city`, `status`, `can_buy`, `can_sell`), `company_members`, `purchase_orders.company_id`.
- Utenti: `profiles` (`first_name`, `last_name`, `status`), `company_member_roles.role`, email e ultimo accesso dagli account.
- Richieste Vendo: funzione `platform_sell_requests` su `company_sell_requests`. Registro: `platform_audit_log`. Team: `platform_team_members`. Libreria immagini: `shared_product_images`.
- Statistiche: funzione `platform_usage_snapshot` su `platform_usage_events` (`occurred_at`, `event_type`, `page_key`, `element_key`, `area`, `device`, `visit_id`, `metric_value`).

Finte (dati di esempio nel codice, nulla salvato): Analisi, Abbonamenti, pannello-anteprima, registro-anteprima, ordini-anteprima, /piattaforma-anteprima, Icone dell'app, Assistenza, Impostazioni. Oggi sono nascoste dal menu.

Non torna nelle pagine reali (non lo tocco senza il tuo ok): in Aziende «ultima attività» è la stessa data per tutte; in Utenti il ruolo con ogni probabilità resta vuoto.

## 2. Dati d'uso e di mercato

Già presenti: pagine aperte, clic, tempo ed errori senza utente né azienda (6 pagine aziendali, 5 della piattaforma); ordini e righe (`purchase_orders`, `purchase_order_items`: `product_name`, `ordered_quantity`, `unit_code`, `unit_cost`); consegnato (`supplier_delivery_documents`); zone (`companies.city`, `province`, `delivery_province`, `addresses`); Danea (`danea_sync_runs`, `danea_sync_issues`, `danea_auth_failures`); nuovi utenti (`profiles.created_at`).

Mancano: ruolo e tipo azienda negli eventi d'uso; storico degli accessi (c'è solo l'ultimo); le altre pagine dell'app; tabelle per assistenza, avvisi, post-it, calendario, coupon e campagne; scadenza dei dati d'uso. Non esiste oggi alcuna accettazione di termini o privacy: il messaggio di consenso riguarderà tutti.

Non posso confermare da qui i numeri dell'app vera: questa bozza ha dati propri. Non ho letto Trevi Incassi: in Fase 1 ne riprendo lo stile dopo averlo guardato in sola lettura.
