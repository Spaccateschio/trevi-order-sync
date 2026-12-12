/**
 * Tramogge, lato server: chiave di sola lettura (solo hash in tabella) e limiti di richieste.
 * L'azienda si ricava sempre dalla chiave, mai da un dato inviato dal chiamante.
 */
import { constantTimeEqual, randomHex } from "@/lib/danea-auth.server";
import {
  HOPPER_FAIL_LIMIT,
  HOPPER_FAIL_WINDOW_MINUTES,
  HOPPER_RATE_PER_MINUTE,
  hopperKeyPrefix,
  readHopperKey,
} from "@/lib/hoppers";

const SECRET_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Chiave casuale lunga: «trm_» + 12 esadecimali (prefisso) + «_» + 40 caratteri. */
export function generateHopperKey() {
  const buf = new Uint8Array(40);
  crypto.getRandomValues(buf);
  const secret = Array.from(buf).map((b) => SECRET_ALPHABET[b % SECRET_ALPHABET.length]).join("");
  return `trm_${randomHex(6)}_${secret}`;
}

/** Impronta SHA-256 con sale: la chiave è casuale e lunga, quindi non serve un calcolo lento a ogni richiesta. */
export async function hashHopperKey(key: string, salt: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${key}`));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function newHopperKeyMaterial() {
  const key = generateHopperKey();
  const salt = randomHex(16);
  return { key, prefix: hopperKeyPrefix(key), salt, hash: await hashHopperKey(key, salt) };
}

export type HopperAuth =
  | { ok: true; companyId: string; keyId: string }
  | { ok: false; status: 401 | 429; message: string };

/**
 * Verifica la chiave e applica i limiti: 10 chiavi sbagliate in 10 minuti per indirizzo, 60 richieste al minuto per chiave.
 * La porta dei comandi di prova usa un contatore suo («comando»): il controllo ogni 2 secondi non toglie spazio alle letture dell'ordine.
 */
export async function authenticateHopperRequest(request: Request, counter: "ordine" | "comando" = "ordine"): Promise<HopperAuth> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const remote = (request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "sconosciuto").split(",")[0]!.trim().slice(0, 64);
  const failBucket = `fail:${remote}`;

  const { data: fails } = await supabaseAdmin.rpc("hopper_rate_hit", { _bucket: failBucket, _window_minutes: HOPPER_FAIL_WINDOW_MINUTES, _increment: false });
  if ((fails ?? 0) >= HOPPER_FAIL_LIMIT) return { ok: false, status: 429, message: "Troppi tentativi con chiave errata: riprova più tardi" };

  const reject = async (): Promise<HopperAuth> => {
    await supabaseAdmin.rpc("hopper_rate_hit", { _bucket: failBucket, _window_minutes: HOPPER_FAIL_WINDOW_MINUTES, _increment: true });
    return { ok: false, status: 401, message: "Chiave mancante, errata o revocata" };
  };

  const key = readHopperKey(request.headers);
  if (!key) return reject();
  const { data: row } = await supabaseAdmin
    .from("hopper_read_keys")
    .select("id, company_id, key_hash, key_salt, status")
    .eq("key_prefix", hopperKeyPrefix(key))
    .maybeSingle();
  if (!row) return reject();
  const computed = await hashHopperKey(key, row.key_salt);
  if (!constantTimeEqual(computed, row.key_hash) || row.status !== "attivo") return reject();

  const { data: hits } = await supabaseAdmin.rpc(counter === "comando" ? "hopper_command_touch" : "hopper_key_touch", { _key_id: row.id });
  if ((hits ?? 0) > HOPPER_RATE_PER_MINUTE) return { ok: false, status: 429, message: "Troppe richieste: riprova tra un minuto" };
  return { ok: true, companyId: row.company_id, keyId: row.id };
}
