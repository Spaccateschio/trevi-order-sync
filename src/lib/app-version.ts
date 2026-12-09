// Versione dell'app: valore fissato alla compilazione (vite.config.ts) e funzioni pure per decidere
// quando proporre l'aggiornamento. Nessuna cache e nessun service worker: aggiornare = ricaricare la pagina.
declare const __APP_VERSION__: string | undefined;

export const APP_VERSION: string = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "sviluppo";
export const VERSION_CHECK_INTERVAL_MS = 5 * 60_000;
export const VERSION_RELOADED_KEY = "efficio-versione-ricaricata";

export type UpdateFacts = {
  current: string;
  latest: string | null;
  /** Versione per cui questa finestra ha già ricaricato: evita una barra che non sparisce mai. */
  reloadedFor: string | null;
  /** Versione che la persona ha scelto di ignorare per ora. */
  dismissed: string | null;
};

export function shouldOfferUpdate({ current, latest, reloadedFor, dismissed }: UpdateFacts): boolean {
  if (!latest || latest === current) return false;
  if (latest === reloadedFor || latest === dismissed) return false;
  return true;
}

/** Legge dal server la versione pubblicata, sempre dalla rete. `null` se non raggiungibile. */
export async function fetchLatestVersion(): Promise<string | null> {
  try {
    const res = await fetch(`/api/public/versione?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "versione" in body && typeof body.versione === "string") return body.versione;
    return null;
  } catch {
    return null;
  }
}

/** Ricarica all'ultima versione senza uscire dall'account (la sessione resta nel dispositivo). */
export function reloadToLatest(latest: string | null): void {
  try {
    if (latest) window.sessionStorage.setItem(VERSION_RELOADED_KEY, latest);
  } catch {
    // memoria non disponibile: si ricarica comunque
  }
  window.location.reload();
}

export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}
