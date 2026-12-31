- Home summary: one read-only getHomeSummary (user session, RLS/DB functions decide visibility; euro amounts leave the server only for company admins; a failed read returns null → «—»); day buckets and rankings are pure Europe/Rome helpers in src/lib/home-summary.ts, so the Home never writes or invents numbers. Seller sections render only when the company sells.

- Home chart dialogs reuse the loaded summary only: chart enlargement and exact day/product rows are local presentation, with no extra requests or writes.

- Each Home activity is an independent `activity:<module>` key in layout.order/hidden; resolveHome keeps only authorized pages. Legacy `attivita`/`activities` preferences expand in place, and consecutive activity cards share only their visual grid, never position or visibility.

- Counted and uncounted Home activities use HomeActivityCard with identical grid tracks and homeActivityTone; a null stat leaves the number empty, so layout and semantic colors never diverge.

- Home activity cards always show a description under the title (ActivityStat.description, falling back to the page description); the Lista della Spesa card reads shopping_current_list inside home_secondary and renders it through shoppingCardText (src/lib/shopping-current.ts), the same rule the page uses to pick its list.

- Header cart (HeaderCart) is read-only: count = shopping_current_list.toOrder of the list the page would open + device drafts (draftProductCount in src/lib/header-cart.ts, saved rows never counted twice); it opens an anchored read-only popover with product names and quantities, never navigates or writes; it is hidden without access to Lista della Spesa. Detail reads use the caller session and current list, and device drafts are scoped to user/company/list.
- Header attention uses headerAttentionClass for unread notifications and cart products only; both share subtle header-bell-motion so empty indicators stay still. Home animation is independent.
