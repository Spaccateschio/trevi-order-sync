import { createFileRoute } from "@tanstack/react-router";
import { APP_VERSION } from "@/lib/app-version";

/** Solo il numero di versione pubblicato: nessun dato privato, mai conservato in cache. */
export const Route = createFileRoute("/api/public/versione")({
  server: {
    handlers: {
      GET: async () =>
        new Response(JSON.stringify({ versione: APP_VERSION }), {
          status: 200,
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, max-age=0" },
        }),
    },
  },
});
