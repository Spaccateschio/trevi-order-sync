import { createFileRoute } from "@tanstack/react-router";

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * Porta di SOLA LETTURA del banco di prova: l'ultimo comando luce/suono non scaduto della postazione della chiave.
 * Stessa chiave di «prossimo-ordine», contatore di richieste separato. Non segna nulla come eseguito
 * e non legge né scrive ordini, Preparazione, giacenze o Danea.
 */
export const Route = createFileRoute("/api/public/tramogge/comando")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { authenticateHopperRequest } = await import("@/lib/hoppers.server");
          const auth = await authenticateHopperRequest(request, "comando");
          if (!auth.ok) return json({ errore: auth.message }, auth.status);

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { buildHopperCommandResponse } = await import("@/lib/hoppers");
          const { data, error } = await supabaseAdmin.rpc("hopper_test_command_for_key", { _key_id: auth.keyId });
          if (error) throw new Error(error.message);
          return json(buildHopperCommandResponse((data as Parameters<typeof buildHopperCommandResponse>[0]) ?? null), 200);
        } catch (error) {
          console.error("[Tramogge] lettura comando di prova:", error);
          return json({ errore: "Errore temporaneo: riprova" }, 500);
        }
      },
    },
  },
});
