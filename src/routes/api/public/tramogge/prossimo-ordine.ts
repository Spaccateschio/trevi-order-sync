import { createFileRoute } from "@tanstack/react-router";

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Porta di SOLA LETTURA per le tramogge: l'ordine aperto sullo schermo di chi tiene la postazione della chiave.
 * Postazione e azienda si ricavano dalla chiave. Nessuna scrittura su ordini, Preparazione, giacenze o Danea:
 * in Hub resta solo il conteggio degli accessi. Il vecchio parametro «dopo» è accettato e ignorato.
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
          const { buildStationPortResponse } = await import("@/lib/hoppers");
          // La chiave appartiene a una postazione: si legge solo l'ordine aperto da chi la tiene.
          // In parallelo la situazione di attesa (conteggi, ultimo ordine ricevuto, ora): sola lettura anche questa.
          const [{ data, error }, overview] = await Promise.all([
            supabaseAdmin.rpc("hopper_station_order", { _key_id: auth.keyId }),
            supabaseAdmin.rpc("hopper_station_overview", { _key_id: auth.keyId }),
          ]);
          if (error) throw new Error(error.message);
          // Se la situazione non si legge, l'ordine e le lampadine arrivano comunque: «situazione» resta null.
          if (overview.error) console.error("[Tramogge] situazione di attesa:", overview.error.message);
          return json(
            buildStationPortResponse(
              (data as Parameters<typeof buildStationPortResponse>[0]) ?? null,
              overview.error ? null : ((overview.data as Parameters<typeof buildStationPortResponse>[1]) ?? null),
            ),
            200,
          );
        } catch (error) {
          console.error("[Tramogge] lettura ordine:", error);
          return json({ errore: "Errore temporaneo: riprova" }, 500);
        }
      },
    },
  },
});
