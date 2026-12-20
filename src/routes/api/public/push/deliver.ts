import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const input = z.object({ deliveryId: z.string().uuid(), token: z.string().regex(/^[0-9a-f]{64}$/) }).strict();
const claimed = z.object({ status: z.literal("claimed"), deliveryId: z.string().uuid(), token: z.string().min(1), title: z.string(), body: z.string(), path: z.string() });

export const Route = createFileRoute("/api/public/push/deliver")({
  server: { handlers: { POST: async ({ request }) => {
    const headers = { "cache-control": "no-store" };
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ ok: false }, { status: 400, headers });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("claim_push_dispatch", { _id: parsed.data.deliveryId, _token: parsed.data.token });
    if (error) return Response.json({ ok: false }, { status: 500, headers });
    if (data && typeof data === "object" && "status" in data && data["status"] === "unauthorized") return Response.json({ ok: false }, { status: 401, headers });
    const work = claimed.safeParse(data);
    if (!work.success) return Response.json({ ok: true }, { headers });
    const { sendPhonePush } = await import("@/lib/push-send.server");
    try {
      const result = await sendPhonePush(work.data);
      const finished = await supabaseAdmin.rpc("complete_push_dispatch", { _id: work.data.deliveryId, _ok: result.ok, _code: result.code, _invalid: result.invalid, _retry: result.retry });
      if (finished.error) throw new Error("PUSH_FINISH_FAILED");
      return Response.json({ ok: result.ok }, { status: result.ok ? 200 : 502, headers });
    } catch {
      console.error("Phone push delivery did not complete");
      return Response.json({ ok: false }, { status: 503, headers });
    }
  } } },
});