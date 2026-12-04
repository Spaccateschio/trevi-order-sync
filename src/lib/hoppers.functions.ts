import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { newHopperKeyMaterial } from "./hoppers.server";

const input = z.object({ companyId: z.string().uuid(), stationId: z.string().uuid() });

/** Controllo con la sessione dell'utente: il database decide chi è amministratore. */
async function assertAdmin(
  supabase: { rpc: (fn: "is_company_admin", args: { _company_id: string }) => PromiseLike<{ data: unknown }> },
  companyId: string,
) {
  const { data } = await supabase.rpc("is_company_admin", { _company_id: companyId });
  if (data !== true) throw new Error("Operazione riservata agli amministratori dell'azienda");
}

/**
 * Crea o rigenera la chiave di lettura della postazione: la precedente smette subito di funzionare.
 * La chiave è restituita una sola volta; in tabella restano solo prefisso, hash e sale.
 */
export const createHopperReadKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, data.companyId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const material = await newHopperKeyMaterial();
    const { error } = await supabaseAdmin.rpc("hopper_key_rotate", {
      _company_id: data.companyId,
      _actor: context.userId,
      _prefix: material.prefix,
      _hash: material.hash,
      _salt: material.salt,
      _station_id: data.stationId,
    });
    if (error) throw new Error(error.message);
    return { key: material.key, prefix: material.prefix };
  });

export const revokeHopperReadKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, data.companyId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("hopper_key_revoke", { _company_id: data.companyId, _actor: context.userId, _station_id: data.stationId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
