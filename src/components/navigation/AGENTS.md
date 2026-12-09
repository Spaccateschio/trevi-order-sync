- Home summary: one read-only getHomeSummary (user session, RLS/DB functions decide visibility; euro amounts leave the server only for company admins; a failed read returns null → «—»); day buckets and rankings are pure Europe/Rome helpers in src/lib/home-summary.ts, so the Home never writes or invents numbers. Seller sections render only when the company sells.

- Home chart dialogs reuse the loaded summary only: chart enlargement and exact day/product rows are local presentation, with no extra requests or writes.

- Each Home activity is an independent `activity:<module>` key in layout.order/hidden; resolveHome keeps only authorized pages. Legacy `attivita`/`activities` preferences expand in place, and consecutive activity cards share only their visual grid, never position or visibility.

- Counted and uncounted Home activities share homeActivityTone to keep icon and surface colors coordinated through semantic tokens.
