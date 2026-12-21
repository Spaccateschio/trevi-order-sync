import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { todayInRome, shiftDay } from "@/lib/deliveries-list";
import { matchIncassiLines } from "@/lib/incassi/incassi-receive";

export type CustomerRequestRow = {
  id: string; name: string; ordered: number | null; unit: string | null;
  state: string | null; requested: number | null; prepared: number | null; preparedUnit: string | null;
  /** Only after delivery: what the delivery document says for this row; qty null = to be verified. */
  delivered: { qty: number | null; unit: string | null } | null;
};
export type CustomerRequest = {
  orderId: string; number: string; supplierName: string; status: string; deliveryDate: string | null;
  readyAt: string | null; preparedAt: string | null; inCaricoAt: string | null; consegnaStato: string | null; consegnaAt: string | null;
  hasDeliveredLines: boolean; rows: CustomerRequestRow[];
};

const nullableNumber = z.preprocess((v) => (v == null ? null : Number(v)), z.number().finite().nullable());
const Progress = z.array(z.object({
  order_id: z.string(), ready_at: z.string().nullable(), prepared_at: z.string().nullable(), in_carico_at: z.string().nullable(),
  consegna_stato: z.string().nullable(), consegna_at: z.string().nullable(),
  lines: z.array(z.object({ item_id: z.string(), requested_quantity: nullableNumber, prepared_quantity: nullableNumber, unit_code: z.string().nullable(), state: z.string() })),
  delivered_lines: z.array(z.object({ code: z.string().nullable(), qty: nullableNumber, um: z.string().nullable() })).nullable(),
}));

const MAX_ORDERS = 300;
const CHUNK = 60;

/** Read-only: the caller's session decides every row (RLS + customer_order_progress); no privileged client. */
export const getCustomerRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ today: string; requests: CustomerRequest[] }> => {
    const today = todayInRome();
    const from = shiftDay(today, -30);
    const { data: overview, error } = await context.supabase.rpc("purchase_order_overview", { _company_id: data.companyId });
    if (error) throw new Error(error.message);
    const orders = (overview ?? [])
      .filter((o) => o.status !== "bozza" && o.status !== "annullato" && (o.delivery_date === null || o.delivery_date >= from))
      .sort((a, b) => (b.delivery_date ?? "9999-12-31").localeCompare(a.delivery_date ?? "9999-12-31"))
      .slice(0, MAX_ORDERS);
    if (!orders.length) return { today, requests: [] };
    const ids = orders.map((o) => o.order_id);

    const { data: rawProgress, error: progressError } = await context.supabase.rpc("customer_order_progress", { _order_ids: ids });
    if (progressError) throw new Error(progressError.message);
    const progress = new Map(Progress.parse(rawProgress ?? []).map((p) => [p.order_id, p]));

    type Item = { id: string; order_id: string; product_name: string | null; supplier_product_code: string | null; purchase_quantity: number | null; purchase_unit_code: string | null; ordered_quantity: number | null; unit_code: string | null };
    const items: Item[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const { data: page, error: itemsError } = await context.supabase.from("purchase_order_items")
        .select("id, order_id, product_name, supplier_product_code, purchase_quantity, purchase_unit_code, ordered_quantity, unit_code")
        .in("order_id", ids.slice(i, i + CHUNK)).order("created_at").order("id").limit(1000);
      if (itemsError) throw new Error(itemsError.message);
      items.push(...(page ?? []));
    }
    const itemsByOrder = new Map<string, Item[]>();
    for (const item of items) itemsByOrder.set(item.order_id, [...(itemsByOrder.get(item.order_id) ?? []), item]);

    const requests = orders.map((o): CustomerRequest => {
      const p = progress.get(o.order_id);
      const prep = new Map((p?.lines ?? []).map((l) => [l.item_id, l]));
      const own = (itemsByOrder.get(o.order_id) ?? []).map((item) => {
        const usePurchase = item.purchase_quantity != null;
        return { item, ordered: usePurchase ? item.purchase_quantity : item.ordered_quantity, unit: usePurchase ? (item.purchase_unit_code ?? item.unit_code) : item.unit_code };
      });
      const deliveredLines = p?.delivered_lines ?? null;
      // Same comparison as the receiving baseline: no new matching rule here. Document number, prices and descriptions never leave the database.
      const match = deliveredLines
        ? matchIncassiLines(
            own.map(({ item, ordered, unit }) => ({ key: item.id, supplierCode: item.supplier_product_code, ordered, orderedUnitCode: unit })),
            [{ id: o.order_id, docNumber: null, docDate: null, consegnaStato: "consegnato", lines: deliveredLines.map((l) => ({ code: l.code, description: null, qty: l.qty, um: l.um, price: null })) }],
          )
        : null;
      return {
        orderId: o.order_id, number: o.number, supplierName: o.supplier_name, status: o.status, deliveryDate: o.delivery_date,
        readyAt: p?.ready_at ?? null, preparedAt: p?.prepared_at ?? null, inCaricoAt: p?.in_carico_at ?? null,
        consegnaStato: p?.consegna_stato ?? null, consegnaAt: p?.consegna_at ?? null,
        hasDeliveredLines: Boolean(deliveredLines),
        rows: own.map(({ item, ordered, unit }) => {
          const l = prep.get(item.id);
          const hit = match?.byKey[item.id];
          return {
            id: item.id, name: item.product_name ?? "Prodotto", ordered, unit,
            state: l?.state ?? null, requested: l?.requested_quantity ?? null, prepared: l?.prepared_quantity ?? null, preparedUnit: l?.unit_code ?? null,
            delivered: match ? { qty: hit?.qty ?? null, unit: hit?.unit ?? null } : null,
          };
        }),
      };
    });
    return { today, requests };
  });
