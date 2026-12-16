import { Link, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  CONSENT_SIGNUP_KEY, CONSENT_SNOOZE_KEY, CONSENT_TEXT, CONSENT_VERSION, consentSnoozed, consentSnoozeValue, showConsentBanner, type ConsentSource,
} from "@/lib/platform-consent";
import { acceptPlatformConsent, getMyPlatformConsent } from "@/lib/platform-consent.functions";

const read = (key: string) => { try { return window.localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string | null) => {
  try { if (value === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value); } catch { /* memoria non disponibile */ }
};

/** Fascia del consenso ai dati d'uso: compare a chi è collegato e non ha ancora accettato la versione corrente.
 * Non blocca nulla: «Non ora» la nasconde su questo dispositivo, e chi non accetta usa l'app senza raccolta dei dati d'uso. */
export function ConsentBanner() {
  // Pagina davvero mostrata: durante un cambio pagina vale ancora quella di partenza (niente fascia sopra «Accedi»).
  const pathname = useRouterState({ select: (state) => (state.resolvedLocation ?? state.location).pathname });
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [snoozed, setSnoozed] = useState(true);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    setSnoozed(consentSnoozed(read(CONSENT_SNOOZE_KEY), Date.now()));
    return () => data.subscription.unsubscribe();
  }, []);

  const consent = useQuery({ queryKey: ["platform-consent", userId], queryFn: () => getMyPlatformConsent(), enabled: userId !== null, staleTime: Infinity, retry: false });
  const accept = useMutation({
    mutationFn: (source: ConsentSource) => acceptPlatformConsent({ data: { source } }),
    onSuccess: () => { write(CONSENT_SIGNUP_KEY, null); void queryClient.invalidateQueries({ queryKey: ["platform-consent"] }); },
  });
  const pending = consent.data !== undefined && consent.data.acceptedAt === null;

  // Casella spuntata alla registrazione: l'accettazione si salva al primo accesso, quando l'utente è collegato.
  useEffect(() => {
    if (pending && !accept.isPending && !accept.isError && read(CONSENT_SIGNUP_KEY) === CONSENT_VERSION) accept.mutate("registrazione");
  }, [pending, accept]);

  if (!showConsentBanner({ signedIn: userId !== null, accepted: !pending, snoozed, pathname }) || accept.isPending) return null;
  if (read(CONSENT_SIGNUP_KEY) === CONSENT_VERSION && !accept.isError) return null;

  return (
    <div role="region" aria-label="Informativa sulla raccolta dei dati" className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 px-3 md:bottom-4">
      <div className="pointer-events-auto mx-auto max-w-2xl animate-in slide-in-from-bottom-4 rounded-xl border border-border bg-card p-4 shadow-lg duration-300 motion-reduce:animate-none md:ml-auto md:mr-4">
        <p className="flex items-start gap-3 text-sm leading-5 text-foreground"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden /><span>{CONSENT_TEXT} Puoi continuare a usare l'app anche senza accettare. <Link to="/informativa-privacy" className="font-semibold underline underline-offset-4">Leggi l'informativa</Link></span></p>
        {accept.isError && <p role="alert" className="mt-2 text-sm text-destructive">Salvataggio non riuscito. Riprova.</p>}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button variant="outline" className="min-h-11" onClick={() => { write(CONSENT_SNOOZE_KEY, consentSnoozeValue(Date.now())); setSnoozed(true); }}>Non ora</Button>
          <Button className="min-h-11" onClick={() => accept.mutate("primo_accesso")}>Accetto</Button>
        </div>
      </div>
    </div>
  );
}
