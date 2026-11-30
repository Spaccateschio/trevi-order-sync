import { createFileRoute } from "@tanstack/react-router";

const json = (body: unknown, status: number) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

export const Route = createFileRoute("/api/public/integrations/trevi-incassi/documents")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["TREVI_INCASSI_KEY"];
        const seller = process.env["TREVI_INCASSI_SELLER_COMPANY_ID"];
        if (process.env["TREVI_INCASSI_ENABLED"] !== "true" || !key || !seller) return json({ error: "collegamento_non_attivo" }, 503);
        if (!(await safeEqual(request.headers.get("x-incassi-key") ?? "", key))) return json({ error: "chiave_non_valida" }, 401);

        let raw: unknown;
        try { raw = await request.json(); } catch { return json({ error: "dati_non_validi", details: ["JSON non leggibile"] }, 400); }
        // Evento contabile (ramo aggiuntivo): copia in sola lettura, il ramo DDT sotto resta invariato.
        const { isContabilitaEvent, parseContabilita } = await import("@/lib/incassi/contabilita-schema");
        if (isContabilitaEvent(raw)) {
          const ev = parseContabilita(raw);
          if (!ev.ok) return json({ error: "dati_non_validi", details: ev.details }, 400);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: outcome, error } = await supabaseAdmin.rpc("hub_contab_apply", { _seller: seller, _payload: ev.data as never });
          if (error) { console.error("hub_contab_apply", error.message); return json({ error: "dati_non_validi", details: ["dati non applicabili"] }, 400); }
          return json({ status: outcome }, 200);
        }

        // Stessa procedura condivisa con il prelievo manuale: comportamento del push invariato.
        const { saveIncassiDocument } = await import("@/lib/incassi/documents.server");
        const result = await saveIncassiDocument(seller, raw);
        if (result.status === "dati_non_validi") return json({ error: "dati_non_validi", details: result.details }, 400);
        if (result.status === "errore_interno") return json({ error: "errore_interno" }, 500);
        if (result.status === "collegato") return json({ status: "collegato", order_number: result.orderNumber }, 200);
        if (result.status === "da_controllare") return json({ status: "da_controllare", reason: result.reason }, 202);
        return json({ error: "errore_interno" }, 500);
      },
    },
  },
});
