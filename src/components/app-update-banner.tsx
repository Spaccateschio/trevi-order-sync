import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  APP_VERSION,
  VERSION_CHECK_INTERVAL_MS,
  VERSION_RELOADED_KEY,
  fetchLatestVersion,
  isInstalledApp,
  reloadToLatest,
  shouldOfferUpdate,
} from "@/lib/app-version";

/**
 * Barra «Nuova versione disponibile»: solo nell'app installata sul telefono, così il sito nel browser resta com'è.
 * Controlla alla riapertura e ogni pochi minuti mentre l'app è in primo piano.
 */
export function AppUpdateBanner() {
  const [latest, setLatest] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [reloadedFor, setReloadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!isInstalledApp()) return;
    try {
      setReloadedFor(window.sessionStorage.getItem(VERSION_RELOADED_KEY));
    } catch {
      // memoria non disponibile
    }
    let cancelled = false;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const value = await fetchLatestVersion();
      if (!cancelled && value) setLatest(value);
    };
    void check();
    const timer = window.setInterval(() => void check(), VERSION_CHECK_INTERVAL_MS);
    const onVisible = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, []);

  if (!shouldOfferUpdate({ current: APP_VERSION, latest, reloadedFor, dismissed })) return null;

  return (
    <div role="status" aria-live="polite" className="fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)_+_0.5rem)] print:hidden">
      <div className="flex w-full max-w-md items-center gap-2 rounded-lg border border-border bg-primary px-3 py-2 text-primary-foreground shadow-lg">
        <p className="min-w-0 flex-1 text-sm font-medium">Nuova versione disponibile</p>
        <Button size="sm" variant="secondary" className="min-h-11 shrink-0" onClick={() => reloadToLatest(latest)}>
          <RefreshCw className="h-4 w-4" />Aggiorna
        </Button>
        <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" aria-label="Chiudi avviso" onClick={() => setDismissed(latest)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
