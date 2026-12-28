import { createFileRoute } from "@tanstack/react-router";

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * Porta delle bilance: il programma del magazzino invia l'ultimo peso letto dalla bilancia.
 * Azienda e bilancia si ricavano dalla chiave. Si salva solo l'ultima lettura della bilancia, con l'ora del server:
 * nessuna scrittura su ordini, Preparazione, giacenze o Danea. Separata dalle porte delle tramogge.
 */
export const Route = createFileRoute("/api/public/bilance/peso")({
  server: {
    handlers: {
      // Solo invio: qui non si legge nulla.
      GET: async () => json({ errore: "Questa porta accetta solo POST" }, 405),
      POST: async ({ request }) => {
        try {
          const { authenticateScaleRequest } = await import("@/lib/scales.server");
          const auth = await authenticateScaleRequest(request);
          if (!auth.ok) return json({ errore: auth.message }, auth.status);

          const { parseScaleBody } = await import("@/lib/scales");
          const text = (await request.text()).slice(0, 2000);
          let raw: unknown = null;
          try {
            raw = JSON.parse(text);
          } catch {
            return json({ errore: "Dati non validi: serve un testo JSON" }, 400);
          }
          const body = parseScaleBody(raw);
          if (!body.ok) return json({ errore: body.message }, 400);

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("scale_reading_put", {
            _key_id: auth.keyId,
            _status: body.value.status,
            // Con stati diversi da «ok» il peso non viene salvato.
            _weight_kg: body.value.weightKg ?? 0,
            _kind: body.value.kind,
            _stable: body.value.stable,
          });
          if (error) throw new Error(error.message);
          // Bilancia disattivata nelle Impostazioni: la chiave resta, ma la porta non accetta letture.
          if (!data) return json({ errore: "Chiave mancante, errata o revocata" }, 401);
          return json({ ok: true, ricevuto_alle: data }, 200);
        } catch (error) {
          console.error("[Bilance] invio peso:", error);
          return json({ errore: "Errore temporaneo: riprova" }, 500);
        }
      },
    },
  },
});
