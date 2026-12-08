import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { STATION_BOARD_ONLINE_SECONDS } from "@/lib/hoppers";
import { dailyCounts, dailyDeliveries, issueLabel, lastRomeDays, parseDocLines, romeDay, topProducts, type HomeDeliveredDoc, type HomeSummary } from "@/lib/home-summary";

const PAGE = 1000;
const MAX_PAGES = 10;

/**
 * Riepilogo della Home: sola lettura, sempre con la sessione dell'utente (RLS e funzioni del database decidono cosa si vede).
 * Ogni dato è indipendente: se una lettura fallisce o non è permessa al ruolo torna null e la Home mostra «—».
 * Gli importi in euro escono dal server solo per gli amministratori dell'azienda.
 */
export const getHomeSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<HomeSummary> => {
    const db = context.supabase;
    const companyId = data.companyId;
    const { data: member, error: memberError } = await db.rpc("is_company_member", { _company_id: companyId });
    if (memberError || !member) throw new Error("Riepilogo riservato all'azienda");
    const { data: admin } = await db.rpc("is_company_admin", { _company_id: companyId });
    const isAdmin = admin === true;

    const now = new Date();
    const days = lastRomeDays(now, 7);
    const since = new Date(now.getTime() - 8 * 86_400_000).toISOString();

    const stages = async () => {
      // Stesso perimetro della pagina Preparazione; il passaggio lo calcola il database.
      const { data: orders, error } = await db
        .from("purchase_orders")
        .select("id, supplier_customer_relations!inner(seller_company_id, status, seller_enabled, buyer_enabled)")
        .eq("supplier_customer_relations.seller_company_id", companyId)
        .eq("supplier_customer_relations.status", "attivo")
        .eq("supplier_customer_relations.seller_enabled", true)
        .eq("supplier_customer_relations.buyer_enabled", true)
        .not("sent_at", "is", null)
        .in("status", ["inviato", "parzialmente_consegnato"]);
      if (error) return null;
      const ids = (orders ?? []).map((o) => o.id);
      if (!ids.length) return { toPrepare: 0, inProgress: 0 };
      const { data: rows, error: stageError } = await db.rpc("order_preparation_stage", { _order_ids: ids });
      if (stageError) return null;
      return {
        toPrepare: (rows ?? []).filter((r) => r.stage === "da_preparare").length,
        inProgress: (rows ?? []).filter((r) => r.stage === "in_lavorazione").length,
      };
    };

    const shoppingRows = async () => {
      const { data: lists, error } = await db.from("shopping_lists").select("id").eq("company_id", companyId).eq("status", "aperta");
      if (error) return null;
      const ids = (lists ?? []).map((l) => l.id);
      if (!ids.length) return 0;
      const { count, error: itemsError } = await db
        .from("shopping_list_items")
        .select("id", { count: "exact", head: true })
        .in("list_id", ids)
        .gt("decided_quantity", 0);
      return itemsError ? null : (count ?? 0);
    };

    const inTransit = async () => {
      const { count, error } = await db
        .from("supplier_delivery_documents")
        .select("id", { count: "exact", head: true })
        .eq("seller_company_id", companyId)
        .eq("doc_type", "ddt")
        .not("in_carico_at", "is", null)
        .is("consegna_stato", null);
      return error ? null : (count ?? 0);
    };

    const hopperOnline = async () => {
      if (!isAdmin) return null;
      const { data: overview, error } = await db.rpc("hopper_stations_overview", { _company_id: companyId });
      if (error || !overview || typeof overview !== "object" || Array.isArray(overview)) return null;
      const stations = (overview as { stations?: unknown }).stations;
      if (!Array.isArray(stations)) return null;
      return stations.some((raw) => {
        const s = raw as { keyStatus?: unknown; lastReadAt?: unknown };
        return s.keyStatus === "attivo" && typeof s.lastReadAt === "string" && now.getTime() - new Date(s.lastReadAt).getTime() <= STATION_BOARD_ONLINE_SECONDS * 1000;
      });
    };

    const issues = async () => {
      const { data: rows, error } = await db.rpc("seller_auto_close_issues");
      if (error || !rows?.length) return [];
      const ids = rows.map((r) => r.order_id);
      const { data: docs } = await db
        .from("supplier_delivery_documents")
        .select("purchase_order_id, doc_number")
        .eq("seller_company_id", companyId)
        .eq("doc_type", "ddt")
        .in("purchase_order_id", ids);
      const numbers = new Map((docs ?? []).flatMap((d) => (d.purchase_order_id && d.doc_number ? [[d.purchase_order_id, d.doc_number] as const] : [])));
      return rows.map((r) => ({ orderId: r.order_id, label: issueLabel(r), docNumber: numbers.get(r.order_id) ?? null }));
    };

    const delivered = async (): Promise<HomeDeliveredDoc[] | null> => {
      const all: HomeDeliveredDoc[] = [];
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const { data: rows, error } = await db
          .from("supplier_delivery_documents")
          .select("id, consegna_at, lines")
          .eq("seller_company_id", companyId)
          .eq("doc_type", "ddt")
          .eq("consegna_stato", "consegnato")
          .gte("consegna_at", since)
          .order("consegna_at", { ascending: true })
          .order("id", { ascending: true })
          .range(page * PAGE, page * PAGE + PAGE - 1);
        if (error) return null;
        for (const r of rows ?? []) if (r.consegna_at) all.push({ consegnaAt: r.consegna_at, lines: parseDocLines(r.lines) });
        if ((rows ?? []).length < PAGE) break;
      }
      return all;
    };

    const ready = async () => {
      const { data: rows, error } = await db
        .from("order_preparations")
        .select("ready_at")
        .eq("company_id", companyId)
        .gte("ready_at", since)
        .limit(5000);
      if (error) return null;
      return dailyCounts((rows ?? []).flatMap((r) => (r.ready_at ? [r.ready_at] : [])), days);
    };

    const safe = async <T,>(read: () => Promise<T>, fallback: T) => {
      try { return await read(); } catch { return fallback; }
    };
    const [stage, shopping, transit, online, issueRows, docs, readyOrders] = await Promise.all([
      safe(stages, null), safe(shoppingRows, null), safe(inTransit, null), safe(hopperOnline, null), safe(issues, []), safe(delivered, null), safe(ready, null),
    ]);

    const today = days[days.length - 1]!;
    return {
      isAdmin,
      toPrepare: stage?.toPrepare ?? null,
      inProgress: stage?.inProgress ?? null,
      shoppingRows: shopping,
      deliveriesInTransit: transit,
      hopperOnline: online,
      issues: issueRows,
      deliveries: docs ? dailyDeliveries(docs, days).map((d) => ({ day: d.day, count: d.count, amount: isAdmin ? d.amount : null })) : null,
      topProducts: docs ? topProducts(docs.filter((d) => romeDay(d.consegnaAt) === today), 5) : null,
      readyOrders,
    };
  });
