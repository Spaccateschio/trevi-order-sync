import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Letture dell'area amministratore: solo aggregati, solo super amministratore (controllo nel database), sessione dell'utente.
 * La soglia delle 5 aziende è applicata nel database: un valore sotto soglia arriva qui come null, mai come numero. */
const periodInput = z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]), includeTest: z.boolean() });
const testInput = z.object({ includeTest: z.boolean() });
const count = z.coerce.number();
const guarded = z.coerce.number().nullable();

const todoSchema = z.object({
  sell_pending: count, sell_oldest_at: z.string().nullable(),
  danea_failed_24h: count, danea_issues_24h: count, danea_auth_failures_24h: count,
});
const todaySchema = z.object({
  companies_active: count, working_today: count, working_yesterday: count, orders_today: count, orders_yesterday: count,
  users_today: count, users_yesterday: count, visits_today: count, visits_yesterday: count,
  danea_last_ok_at: z.string().nullable(), danea_failed_24h: count,
});
const activitySchema = z.object({
  days: count, ok: z.boolean(), previous_ok: z.boolean(), sellers_ok: z.boolean(), previous_sellers_ok: z.boolean(),
  series: z.array(z.object({ day: z.string(), orders: guarded, companies: guarded, sellers: guarded, users: count, visits: count })),
});
const productsSchema = z.object({
  rows: z.array(z.object({ name: z.string(), unit: z.string(), lines: count, quantity: count, companies: count, previous_lines: guarded })),
  hidden: count,
});
const pricesSchema = z.object({
  rows: z.array(z.object({ name: z.string(), unit: z.string(), price: count, previous: guarded, companies: count, few_sellers: z.boolean(), ordered: guarded })),
  hidden: count,
});
const zonesSchema = z.object({
  rows: z.array(z.object({ zone: z.string(), orders: count, companies: count, previous_orders: guarded })),
  hidden: count,
});
const sellersSchema = z.object({ total: guarded, bands: z.array(z.object({ label: z.string(), sellers: count })) });
const usageSchema = z.object({
  visits: count, previous_visits: count,
  pages: z.array(z.object({ page_key: z.string(), views: count, seconds: count, exit_percent: count })),
  roles: z.array(z.object({ role: z.string(), visits: count })),
  kinds: z.array(z.object({ kind: z.string(), visits: count })),
  collection_started_at: z.string().nullable(),
});
const recentOrdersSchema = z.array(z.object({ sent_at: z.string(), buyer: z.string(), seller: z.string().nullable() }));

export const getPlatformHomeTodo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("platform_home_todo");
    if (error) throw new Error(error.message);
    return todoSchema.parse(data);
  });

export const getPlatformHomeToday = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => testInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_home_today", { _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return todaySchema.parse(result.data);
  });

export const getPlatformActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_activity_series", { _days: data.days, _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return activitySchema.parse(result.data);
  });

export const getPlatformMarketProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_market_products", { _days: data.days, _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return productsSchema.parse(result.data);
  });

export const getPlatformMarketPrices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_market_prices", { _days: data.days, _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return pricesSchema.parse(result.data);
  });

export const getPlatformMarketZones = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_market_zones", { _days: data.days, _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return zonesSchema.parse(result.data);
  });

export const getPlatformMarketSellers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_market_sellers", { _days: data.days, _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return sellersSchema.parse(result.data);
  });

export const getPlatformMarketUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => periodInput.pick({ days: true }).parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_market_usage", { _days: data.days });
    if (result.error) throw new Error(result.error.message);
    return usageSchema.parse(result.data);
  });

/** Ordini nuovi: solo ora, acquirente e fornitore. Nessun importo, nessuna riga. */
export const getPlatformRecentOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => testInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("platform_recent_orders", { _limit: 100, _include_test: data.includeTest });
    if (result.error) throw new Error(result.error.message);
    return recentOrdersSchema.parse(result.data);
  });

/** Ogni apertura delle analisi finisce nel registro della piattaforma. */
export const logPlatformAnalysisView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ section: z.enum(["pannello", "ordini", "aziende", "articoli", "prezzi", "zone", "fornitori", "uso", "ordini-nuovi"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("log_platform_analysis_view", { _section: data.section });
    if (error) throw new Error(error.message);
    return { logged: true };
  });
