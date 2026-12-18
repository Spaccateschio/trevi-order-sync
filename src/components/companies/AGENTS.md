# Companies
- Closed network: new links only via invite; company search/requests require companies.is_discoverable (super admin only).

- Associa aziende: group colour is presentation; requests and per-record responses use request_customer_link / decide_customer_link, and unlink_customer_link cancels pending requests without removing existing access. Dashboard inbox uses verified recipient email or existing-company administrator checks in SQL; the supplier-chosen verified recipient becomes administrator and owner on their own confirmation, the previous owner staying admin (owner-attributed collaborator invitation created and accepted inside decide_customer_link, no owner approval); only an existing non-admin member still needs the owner. Operational pages never read simulated responses.

- Admin dashboard customisation is presentation only: block order/visibility come from the pure rules in src/lib/admin-dashboard-layout.ts and are saved per user and device class in user_grid_preferences (grid_key 'admin-dashboard'), never per company, because the «Tutte» scope has no company; it adds no reads and never changes what the summary returns.

- Admin dashboard header stays three controls in one row (company, single period button from periodPresets/periodLabel, Personalizza); page explanations live in the AppShell «i» (descriptionInInfo) and every block except the chart is a small tile opening a read-only detail dialog that reuses the already loaded summary, so the page never shows month and dates together or long lists inline.
