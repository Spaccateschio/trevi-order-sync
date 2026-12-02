import { createClient } from "@supabase/supabase-js";

/**
 * Verifica la password dell'utente collegato con un accesso separato, subito chiuso.
 * La password non viene mai salvata né scritta nei log.
 */
export async function verifyOwnPassword(userId: string, email: string, password: string): Promise<boolean> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Verifica della password non disponibile");
  const client = createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) return false;
  const same = data.user.id === userId;
  await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  return same;
}
