import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CardOrderMode } from "./card-order";

export type CompanyCardOrder = { mode: CardOrderMode; productIds: string[]; version: number };
const input = z.object({ memberId: z.string().uuid(), mode: z.enum(["personalizzata", "alfabetico", "categoria", "settore", "fornitore"]).nullable(), productIds: z.array(z.string().uuid()).max(20000), version: z.number().int().nonnegative() });
export const companyCardOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => input.parse(value))
  .handler(async ({ data, context }): Promise<CompanyCardOrder> => {
    const { data: result, error } = await context.supabase.rpc("manage_company_card_order", { _member_id: data.memberId, ...(data.mode === null ? {} : { _mode: data.mode }), _product_ids: data.productIds, _version: data.version });
    if (error) throw new Error(error.message);
    return result as unknown as CompanyCardOrder;
  });
