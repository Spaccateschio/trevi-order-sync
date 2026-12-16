import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CONSENT_VERSION } from "./platform-consent";

/** Solo l'accettazione dell'utente collegato, per la versione corrente del testo (RLS: user_id = auth.uid()). */
export const getMyPlatformConsent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("platform_consents")
      .select("accepted_at, source")
      .eq("user_id", context.userId)
      .eq("text_version", CONSENT_VERSION)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { version: CONSENT_VERSION, acceptedAt: data?.accepted_at ?? null, source: data?.source ?? null };
  });

export const acceptPlatformConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ source: z.enum(["primo_accesso", "registrazione"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: acceptedAt, error } = await context.supabase.rpc("accept_platform_consent", { _text_version: CONSENT_VERSION, _source: data.source });
    if (error) throw new Error(error.message);
    return { version: CONSENT_VERSION, acceptedAt };
  });
