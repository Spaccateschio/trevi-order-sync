import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { newScaleKeyMaterial } from "./scales.server";

const input = z.object({ scaleId: z.string().uuid() });

/**
 * Crea o rigenera la chiave di una bilancia: la precedente smette subito di funzionare.
 * La chiave è restituita una sola volta; in tabella restano solo prefisso, hash e sale.
 * Il database decide chi è amministratore (auth.uid()), nessun client privilegiato.
 */
export const createScaleKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data, context }) => {
    const material = await newScaleKeyMaterial();
    const { error } = await context.supabase.rpc("manage_company_scale_key", {
      _scale_id: data.scaleId,
      _action: "rotate",
      _prefix: material.prefix,
      _hash: material.hash,
      _salt: material.salt,
    });
    if (error) throw new Error(error.message);
    return { key: material.key };
  });

export const revokeScaleKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("manage_company_scale_key", { _scale_id: data.scaleId, _action: "revoke" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
