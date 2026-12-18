import { z } from "zod";

import {
  ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED,
  EMAIL_CHANGE_LINK_DAYS,
  emailChangeConfirmUrl,
  emailChangeRejectUrl,
  maskEmail,
  parseEmailChangeLink,
  type EmailChangeLinkView,
} from "./account-email-change";

const issued = z.object({
  requestId: z.string().uuid(),
  oldEmail: z.string().email(),
  newEmail: z.string().email(),
  deliverable: z.boolean(),
  oldYesToken: z.string().min(32),
  oldNoToken: z.string().min(32),
  newToken: z.string().min(32),
});

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/**
 * Registra la richiesta ed emette i link. I token arrivano una sola volta dal database e
 * finiscono solo nei messaggi: mai nei log, mai nella risposta al browser.
 */
export async function startEmailChange(userId: string, newEmail: string): Promise<void> {
  const supabaseAdmin = await admin();
  const created = await supabaseAdmin.rpc("request_account_email_change", { _user_id: userId, _new_email: newEmail });
  if (created.error) throw new Error(created.error.message);
  const envelope = issued.parse(created.data);
  if (!ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED) return;
  const { sendTemplateEmail } = await import("./email-templates/send-email");
  const shared = { oldEmail: maskEmail(envelope.oldEmail), newEmail: envelope.newEmail, days: EMAIL_CHANGE_LINK_DAYS };
  try {
    // La vecchia email riceve sempre il messaggio: è l'indirizzo di chi ha chiesto il cambio.
    await sendTemplateEmail("cambio-email-vecchia", envelope.oldEmail, {
      templateData: {
        ...shared,
        yesLink: emailChangeConfirmUrl(envelope.requestId, envelope.oldYesToken),
        noLink: emailChangeRejectUrl(envelope.requestId, envelope.oldNoToken),
      },
      idempotencyKey: `email-change-${envelope.requestId}-old`,
    });
    // Alla nuova email si scrive solo se l'indirizzo è libero: nessuna risposta lo rivela.
    if (envelope.deliverable) {
      await sendTemplateEmail("cambio-email-nuova", envelope.newEmail, {
        templateData: { ...shared, confirmLink: emailChangeConfirmUrl(envelope.requestId, envelope.newToken) },
        idempotencyKey: `email-change-${envelope.requestId}-new`,
      });
    }
  } catch {
    // Consegna incerta: non si ritenta da soli e non si scrivono indirizzi o link nei log.
    console.error(`Invio del cambio email non riuscito per la richiesta ${envelope.requestId}`);
  }
}

export async function readEmailChangeLink(requestId: string, token: string): Promise<EmailChangeLinkView> {
  const supabaseAdmin = await admin();
  const preview = await supabaseAdmin.rpc("account_email_change_preview", { _request_id: requestId, _token: token });
  if (preview.error) throw new Error("Controllo del link non riuscito");
  return parseEmailChangeLink(preview.data);
}

const ready = z.object({ userId: z.string().uuid(), newEmail: z.string().email() });

/**
 * «Sono io» o conferma dalla nuova. Solo con entrambe il sistema di accesso sostituisce
 * l'indirizzo: password e dispositivi collegati non vengono toccati.
 */
export async function confirmEmailChangeLink(requestId: string, token: string): Promise<EmailChangeLinkView> {
  const supabaseAdmin = await admin();
  const confirmed = await supabaseAdmin.rpc("confirm_account_email_change", { _request_id: requestId, _token: token });
  if (confirmed.error) throw new Error("Conferma non riuscita: riprova");
  const view = parseEmailChangeLink(confirmed.data);
  const raw = confirmed.data && typeof confirmed.data === "object" && !Array.isArray(confirmed.data) ? confirmed.data : {};
  if (view.status !== "aperta" || raw["ready"] !== true) return view;
  const target = ready.parse(raw);
  const replaced = await supabaseAdmin.auth.admin.updateUserById(target.userId, { email: target.newEmail, email_confirm: true });
  if (replaced.error) {
    // L'indirizzo è stato preso nel frattempo o il servizio non risponde: le conferme restano.
    const taken = replaced.error.status === 422 || /already|registered|exists/i.test(replaced.error.message);
    await supabaseAdmin.rpc("release_account_email_change", { _request_id: requestId, _undeliverable: taken });
    return { ...view, status: "in_corso" };
  }
  const completed = await supabaseAdmin.rpc("complete_account_email_change", { _request_id: requestId });
  if (completed.error) return { ...view, status: "in_corso" };
  return { ...view, status: "completata" };
}

export async function rejectEmailChangeLink(requestId: string, token: string): Promise<EmailChangeLinkView> {
  const supabaseAdmin = await admin();
  const rejected = await supabaseAdmin.rpc("reject_account_email_change", { _request_id: requestId, _token: token });
  if (rejected.error) throw new Error("Annullamento non riuscito: riprova");
  return { ...parseEmailChangeLink(rejected.data), side: "vecchia_no" };
}
