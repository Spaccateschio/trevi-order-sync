import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { customerLinkAccessUrl, customerLinkDashboardUrl } from "@/lib/customer-link-access";

const requestSchema = z.object({ recordIds: z.array(z.string().uuid()).min(1).max(100), email: z.string().trim().email().max(254), color: z.enum(["p01", "p06", "p03", "p08", "p05", "p07", "p10", "p12"]) });
export const requestCustomerLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => requestSchema.parse(data))
  .handler(async ({ data, context }) => {
    const created = await context.supabase.rpc("request_customer_link", { _record_ids: data.recordIds, _owner_email: data.email, _color: data.color });
    if (created.error) throw new Error(created.error.message);
    const requestId = created.data;
    const reserved = await context.supabase.rpc("reserve_customer_link_email", { _request_id: requestId });
    if (reserved.error) return { requestId, emailState: "non_inviata" as const };
    // Il token arriva una sola volta dalla prenotazione: finisce solo nel link dell'email.
    const envelope = z.object({ recipient: z.string().email(), sellerName: z.string(), companies: z.array(z.string()), accessToken: z.string().min(32) }).parse(reserved.data);
    let emailState: "inviata" | "fallita" | "sconosciuta" = "sconosciuta";
    try {
      const { sendTemplateEmail } = await import("./email-templates/send-email");
      const result = await sendTemplateEmail("associazione-aziende", envelope.recipient, {
        templateData: {
          sellerName: envelope.sellerName,
          companies: envelope.companies,
          dashboardLink: customerLinkDashboardUrl(),
          accessLink: customerLinkAccessUrl(requestId, envelope.accessToken),
        },
        idempotencyKey: `customer-link-${requestId}`,
      });
      emailState = result.sent ? "inviata" : "fallita";
    } catch {
      // Uncertain delivery is never retried automatically. The saved Dashboard request remains available.
      emailState = "sconosciuta";
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const finished = await supabaseAdmin.rpc("finish_customer_link_email", { _request_id: requestId, _state: emailState });
    return { requestId, emailState: finished.error ? "sconosciuta" as const : emailState };
  });
