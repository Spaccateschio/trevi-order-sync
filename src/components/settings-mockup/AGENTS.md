# Settings mockups

- Push notifications mockup (/impostazioni/notifiche-anteprima): role→type rules, device status and message texts live only in settings-mockup/push-notification-rules.ts (pure, no DB/Firebase) until Andrea approves the real phase; messages never carry amounts or the customer's change-request note.
- The real section is settings/push-notifications-settings.tsx (Impostazioni): it reuses only the labels, help texts and pushStatus from push-notification-rules.ts; who receives what is decided by the database, so the mockup rules must never be used to authorize or route real notifications.
