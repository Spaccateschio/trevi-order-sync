import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { COLLABORATOR_ROLES, ROLE_INFO, collaboratorInviteUrl } from "./collaborators";

// Il link dell'email usa sempre l'indirizzo pubblico: quello dell'anteprima non è raggiungibile da chi la riceve.
const PUBLIC_ORIGIN = "https://suitefficio.com";
const HEX = /^[0-9a-f]{64}$/;
const schema = z.object({ sendId: z.string().uuid(), sendToken: z.string().regex(HEX), token: z.string().regex(HEX) });

async function sha256Hex(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Email di invito al collaboratore. Dal browser arrivano solo le ricevute nate con l'invito (create/resend_collaborator_invitation):
 * destinatario, azienda e ruoli sono letti dal database dopo aver verificato che l'invio appartiene a chi chiama.
 */
export const sendCollaboratorInviteEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [sendHash, tokenHash] = await Promise.all([sha256Hex(data.sendToken), sha256Hex(data.token)]);
    const send = await supabaseAdmin
      .from("collaborator_invitation_sends")
      .select("id, invitation_id, company_id, email_status, requested_by, send_token_hash")
      .eq("id", data.sendId)
      .maybeSingle();
    if (send.error || !send.data || send.data.requested_by !== context.userId || send.data.send_token_hash !== sendHash || send.data.email_status !== "in_invio") {
      return { sent: false as const };
    }
    const [secret, invitation, company] = await Promise.all([
      supabaseAdmin.from("collaborator_invitation_secrets").select("token_hash").eq("invitation_id", send.data.invitation_id).maybeSingle(),
      supabaseAdmin.from("collaborator_invitations").select("email, first_name, roles, expires_at, status").eq("id", send.data.invitation_id).maybeSingle(),
      supabaseAdmin.from("companies").select("legal_name").eq("id", send.data.company_id).maybeSingle(),
    ]);
    if (secret.data?.token_hash !== tokenHash || !invitation.data || invitation.data.status !== "in_attesa") return { sent: false as const };

    const invitedRoles: readonly string[] = invitation.data.roles;
    let outcome: "inviato" | "fallito" | "destinatario_bloccato" = "fallito";
    try {
      const { sendTemplateEmail } = await import("./email-templates/send-email");
      const result = await sendTemplateEmail("invito-collaboratore", invitation.data.email, {
        templateData: {
          firstName: invitation.data.first_name,
          companyName: company.data?.legal_name ?? "la tua azienda",
          roles: COLLABORATOR_ROLES.filter((role) => invitedRoles.includes(role)).map((role) => ROLE_INFO[role].label),
          inviteLink: collaboratorInviteUrl(PUBLIC_ORIGIN, data.token),
          expiresAt: new Date(invitation.data.expires_at).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }),
        },
        idempotencyKey: `invito-collaboratore-${send.data.id}`,
      });
      outcome = result.sent ? "inviato" : "destinatario_bloccato";
    } catch (error) {
      console.error("[invito collaboratore] invio non riuscito", error instanceof Error ? error.message : "errore");
    }
    const recorded = await supabaseAdmin.rpc("record_collaborator_invitation_send", { _send_id: send.data.id, _send_token: data.sendToken, _outcome: outcome });
    if (recorded.error) console.error("[invito collaboratore] esito non registrato", recorded.error.message);
    return { sent: outcome === "inviato" };
  });
