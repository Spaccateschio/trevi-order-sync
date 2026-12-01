import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/**
 * Chiamata programmata (ogni 10 minuti): chiude gli ordini consegnati da più di un'ora.
 * Accesso solo con il segreto della programmazione; con la regola spenta la funzione DB esce subito.
 */
export const Route = createFileRoute("/api/public/jobs/auto-close-orders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.rpc("auto_close_delivered_orders", {});
        if (error) {
          console.error("auto-close-orders:", error.message);
          return Response.json({ ok: false }, { status: 500, headers: { "cache-control": "no-store" } });
        }
        return Response.json({ ok: true, result: data }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});
