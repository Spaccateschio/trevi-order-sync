/**
 * Bilance, lato server: chiave per bilancia (solo hash in tabella) e limiti di richieste.
 * Azienda e bilancia si ricavano sempre dalla chiave, mai da un dato inviato dal chiamante.
 */
import { constantTimeEqual, randomHex } from "@/lib/danea-auth.server";
import { hashHopperKey } from "@/lib/hoppers.server";
import { SCALE_FAIL_LIMIT, SCALE_FAIL_WINDOW_MINUTES, SCALE_RATE_PER_MINUTE, readScaleKey, scaleKeyPrefix } from "@/lib/scales";

const SECRET_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Chiave casuale lunga: «bil_» + 12 esadecimali (prefisso) + «_» + 40 caratteri. */
export async function newScaleKeyMaterial() {
  const buf = new Uint8Array(40);
  crypto.getRandomValues(buf);
  const secret = Array.from(buf).map((b) => SECRET_ALPHABET[b % SECRET_ALPHABET.length]).join("");
  const key = `bil_${randomHex(6)}_${secret}`;
  const salt = randomHex(16);
  return { key, prefix: scaleKeyPrefix(key), salt, hash: await hashHopperKey(key, salt) };
}

export type ScaleAuth = { ok: true; keyId: string } | { ok: false; status: 401 | 429; message: string };

/** Verifica la chiave e applica i limiti: 10 chiavi sbagliate in 10 minuti per indirizzo, 180 richieste al minuto per chiave. Contatori separati dalle tramogge. */
export async function authenticateScaleRequest(request: Request): Promise<ScaleAuth> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const remote = (request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "sconosciuto").split(",")[0]!.trim().slice(0, 64);
  const failBucket = `scale-fail:${remote}`;

  const { data: fails } = await supabaseAdmin.rpc("hopper_rate_hit", { _bucket: failBucket, _window_minutes: SCALE_FAIL_WINDOW_MINUTES, _increment: false });
  if ((fails ?? 0) >= SCALE_FAIL_LIMIT) return { ok: false, status: 429, message: "Troppi tentativi con chiave errata: riprova più tardi" };

  const reject = async (): Promise<ScaleAuth> => {
    await supabaseAdmin.rpc("hopper_rate_hit", { _bucket: failBucket, _window_minutes: SCALE_FAIL_WINDOW_MINUTES, _increment: true });
    return { ok: false, status: 401, message: "Chiave mancante, errata o revocata" };
  };

  const key = readScaleKey(request.headers);
  if (!key) return reject();
  const { data: row } = await supabaseAdmin
    .from("company_scale_keys")
    .select("id, key_hash, key_salt, status")
    .eq("key_prefix", scaleKeyPrefix(key))
    .maybeSingle();
  if (!row) return reject();
  const computed = await hashHopperKey(key, row.key_salt);
  if (!constantTimeEqual(computed, row.key_hash) || row.status !== "attivo") return reject();

  const { data: hits } = await supabaseAdmin.rpc("scale_key_touch", { _key_id: row.id });
  if ((hits ?? 0) > SCALE_RATE_PER_MINUTE) return { ok: false, status: 429, message: "Troppe richieste: al massimo 180 al minuto" };
  return { ok: true, keyId: row.id };
}
