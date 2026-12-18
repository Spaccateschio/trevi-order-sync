import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailChangeInputProblem, isEmailChangeLink, normalizeEmail, parsePendingEmailChange } from "./account-email-change";
import { confirmEmailChangeLink, readEmailChangeLink, rejectEmailChangeLink, startEmailChange } from "./account-email-change.server";
import { verifyOwnPassword } from "./password-check.server";

const requestInput = z.object({ newEmail: z.string().trim().min(3).max(254), password: z.string().min(1).max(200) });

/** La persona è sempre quella dell'accesso; la risposta è uguale in ogni caso riuscito. */
export const requestEmailChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => requestInput.parse(input))
  .handler(async ({ data, context }) => {
    const currentEmail = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    if (!currentEmail) throw new Error("La sessione non è più valida: accedi di nuovo e riprova");
    const problem = emailChangeInputProblem({ currentEmail, newEmail: data.newEmail, password: data.password });
    if (problem) throw new Error(problem);
    if (!(await verifyOwnPassword(context.userId, currentEmail, data.password))) {
      throw new Error("Password non corretta. Nessuna modifica eseguita.");
    }
    await startEmailChange(context.userId, normalizeEmail(data.newEmail));
    return { ok: true as const };
  });

export const getMyEmailChange = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("my_account_email_change", { _user_id: context.userId });
    if (result.error) throw new Error("Lettura della richiesta non riuscita");
    return parsePendingEmailChange(result.data);
  });

export const cancelEmailChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("cancel_account_email_change", { _user_id: context.userId });
    if (result.error) throw new Error(result.error.message);
    return { cancelled: result.data === true };
  });

// Pagine aperte dai link nelle email: non c'è un accesso, decide il codice del link.
const linkInput = z
  .object({ requestId: z.string().max(60), token: z.string().max(200) })
  .refine((value) => isEmailChangeLink(value.requestId, value.token), "Link non valido");

export const previewEmailChangeLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => linkInput.parse(input))
  .handler(async ({ data }) => readEmailChangeLink(data.requestId, data.token));

export const confirmEmailChange = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => linkInput.parse(input))
  .handler(async ({ data }) => confirmEmailChangeLink(data.requestId, data.token));

export const rejectEmailChange = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => linkInput.parse(input))
  .handler(async ({ data }) => rejectEmailChangeLink(data.requestId, data.token));
