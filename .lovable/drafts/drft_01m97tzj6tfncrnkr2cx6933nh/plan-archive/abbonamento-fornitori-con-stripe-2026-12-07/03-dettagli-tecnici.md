## Dettagli tecnici

### Tabelle nuove
- `subscription_settings` (una riga): `trial_days`, `grace_days`, `home_notice_days`, `expiry_behaviour`, `mode` (test/reale), `enforcement_enabled`.
- `subscription_plans`: `name`, `amount_cents`, `currency`, `interval` (mensile/annuale), `vat_rate`, `vat_included`, `active`, ID prezzo Stripe per ambiente.
- `company_subscriptions` (una per azienda): `company_id`, `plan_id`, `status`, `trial_started_at`, `trial_ends_at`, `current_period_end`, `cancel_at`, `exempt`, `exempt_reason`, `suspended_at`, `suspended_reason`, `environment`, ID cliente e abbonamento Stripe.
- `subscription_payments`: azienda, ID fattura Stripe, importo, valuta, esito, data, link alla fattura.
- `subscription_events`: ID evento Stripe univoco, tipo, ambiente, esito.
- `subscription_message_templates`: chiave, oggetto, testo.

### Funzioni (SECURITY DEFINER, `search_path = public`)
- Lettura: `company_sell_access`, `my_subscription`, `platform_subscriptions`.
- Scrittura piattaforma: `manage_subscription_settings`, `manage_subscription_plan`, `manage_company_subscription` (proroga, esenta, sospendi, riattiva), `manage_subscription_template`; tutte con controllo del ruolo e riga in `platform_audit_log`.
- Solo server: `apply_subscription_event` (chiamata dal webhook).

### File
- Nuovi: `src/routes/piattaforma.abbonamenti.tsx`, `src/routes/_authenticated/abbonamento.tsx`, `src/components/subscription/*`, `src/lib/subscription.ts` + test, `src/lib/subscription.functions.ts`, rotta webhook sul server, test SQL in `.lovable/sql/tests/`.

### Rischi
- Questa bozza ha dati propri: le tabelle arrivano nell'app solo se accetti la bozza, e con loro la riga di esenzione per le aziende già venditrici.
- Stripe non si può collegare dalla bozza: attivazione, piani, prezzi e webhook passano dalla chat principale. IVA e fattura elettronica da confermare con il commercialista.
