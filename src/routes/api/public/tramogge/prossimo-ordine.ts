import { createFileRoute } from "@tanstack/react-router";

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Porta di SOLA LETTURA per le tramogge: un ordine alla volta, il più vecchio da preparare.
 * L'azienda si ricava dalla chiave. Nessuna scrittura su ordini, Preparazione, giacenze o Danea:
 * in Hub resta solo il conteggio degli accessi. Parametro facoltativo «dopo» = id dell'ordine già servito.
 */
export const Route = createFileRoute("/api/public/tramogge/prossimo-ordine")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { authenticateHopperRequest } = await import("@/lib/hoppers.server");
          const auth = await authenticateHopperRequest(request);
          if (!auth.ok) return json({ errore: auth.message }, auth.status);

          const after = new URL(request.url).searchParams.get("dopo");
          if (after !== null && !UUID.test(after)) return json({ errore: "Parametro «dopo» non valido" }, 400);

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { buildHopperResponse } = await import("@/lib/hoppers");
          const { data, error } = await supabaseAdmin.rpc("hopper_next_order", {
            _company_id: auth.companyId,
            ...(after ? { _after: after } : {}),
          });
          if (error) throw new Error(error.message);
          return json(buildHopperResponse((data as Parameters<typeof buildHopperResponse>[0]) ?? null), 200);
        } catch (error) {
          console.error("[Tramogge] lettura ordine:", error);
          return json({ errore: "Errore temporaneo: riprova" }, 500);
        }
      },
    },
  },
});
