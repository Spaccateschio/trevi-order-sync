import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, BellRing, Send, Smartphone, Unlink } from "lucide-react";
import { toast } from "sonner";

import { PUSH_TYPES, PUSH_TYPE_HELP, PUSH_TYPE_LABEL, type PushDeviceCondition, type PushStatus, type PushType } from "@/components/settings-mockup/push-notification-rules";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { activeCompany, useIdentity } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { parsePushSettings, pushDeviceCondition, pushDeviceId, pushDeviceLabel, pushPlatform, pushScreenStatus, readPushEnv, type PushEnv, type PushSettings } from "@/lib/push-device";
import { registerFirebasePush } from "@/lib/firebase-push";

const STATUS: Record<PushStatus, { label: string; text: string; tone: string }> = {
  attivo: { label: "Attivo", text: "Questo dispositivo è collegato e riceverà gli avvisi scelti qui sotto.", tone: "border-success/50 bg-success/10 text-success" },
  spento: { label: "Spento", text: "Accendi l’interruttore per collegare questo dispositivo e ricevere gli avvisi.", tone: "border-border bg-muted text-muted-foreground" },
  non_installata: { label: "App non installata", text: "Su iPhone servono iOS 16.4 o successivo e l’app aggiunta alla schermata Home. Segui la guida in «App sul telefono», poi riapri l’app dall’icona.", tone: "border-warning/50 bg-warning/15 text-warning-foreground" },
  bloccato: { label: "Bloccato dal telefono", text: "Le notifiche di Suitefficio sono state rifiutate. Riattivale dalle impostazioni del telefono (Notifiche → Suitefficio), poi torna qui.", tone: "border-destructive/50 bg-destructive/10 text-destructive" },
  non_supportato: { label: "Non supportato", text: "Questo telefono o questo browser non può ricevere notifiche. Prova con un telefono più recente o con l’app installata.", tone: "border-border bg-muted text-muted-foreground" },
};

function lastSeen(value: string | null) {
  if (!value) return "";
  return `Ultimo accesso: ${new Date(value).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`;
}

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("PUSH_TOO_MANY_DEVICES")) return "Hai già dieci dispositivi collegati: scollegane uno e riprova.";
  if (message.includes("PUSH_DISABLED")) return "Accendi prima le notifiche per questa azienda.";
  if (message.includes("PUSH_FORBIDDEN")) return "Operazione non consentita per questo account.";
  return "Non è stato possibile salvare. Riprova.";
}

/** Impostazioni → «Notifiche sul telefono»: preferenze e dispositivi reali della persona, per l'azienda attiva. */
export function PushNotificationsSettings() {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const memberId = company?.memberId ?? null;
  const queryClient = useQueryClient();
  const [env, setEnv] = useState<PushEnv | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [embedded, setEmbedded] = useState(false);

  useEffect(() => { setEnv(readPushEnv()); setDeviceId(pushDeviceId()); setEmbedded(window.top !== window.self); }, []);

  const queryKey = ["push-settings", memberId] as const;
  const query = useQuery({
    queryKey,
    enabled: Boolean(memberId),
    queryFn: async (): Promise<PushSettings> => {
      const { data, error } = await supabase.rpc("push_settings", { _member_id: memberId! });
      if (error) throw new Error(error.message);
      return parsePushSettings(data);
    },
  });
  const settings = query.data ?? null;
  const store = (next: PushSettings) => queryClient.setQueryData(queryKey, next);

  const savePreferences = async (enabled: boolean, off: PushType[]) => {
    const { data, error } = await supabase.rpc("manage_push_preferences", { _member_id: memberId!, _enabled: enabled, _switched_off_types: off });
    if (error) throw new Error(error.message);
    return parsePushSettings(data);
  };

  const toggle = useMutation({
    mutationFn: async (on: boolean) => {
      if (!settings) throw new Error("non pronto");
      if (!on) return savePreferences(false, settings.switchedOffTypes);
      if (!deviceId) throw new Error("PUSH_STORAGE");
      const current = readPushEnv();
      const registration = await registerFirebasePush();
      setEnv(readPushEnv());
      if (registration.status !== "registered") throw new Error(`PUSH_${registration.status}`);
      const { error } = await supabase.rpc("register_push_device", { _member_id: memberId!, _device_id: deviceId, _platform: pushPlatform(current.userAgent), _label: pushDeviceLabel(current.userAgent, current.standalone), _token: registration.token });
      if (error) throw new Error(error.message);
      return savePreferences(true, settings.switchedOffTypes);
    },
    onSuccess: (next) => { store(next); window.dispatchEvent(new Event("suitefficio-push-connected")); },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "";
      if (message === "PUSH_open-in-new-tab") toast.error("Apri l’app in una scheda separata oppure dall’icona sul telefono: qui nell’anteprima non è possibile chiedere il permesso.");
      else if (message === "PUSH_not-configured") toast.error("Firebase non è configurato: aggiorna il collegamento selezionando «Include web push».");
      else if (message === "PUSH_denied") toast.error("Consenti le notifiche nelle impostazioni del sito o del telefono, poi riprova.");
      else if (message === "PUSH_install-first") toast.error("Su iPhone aggiungi l’app alla schermata Home da Safari, poi riaprila dall’icona.");
      else if (message === "PUSH_unsupported") toast.error("Questo browser non supporta le notifiche: prova dall’app installata su un telefono aggiornato.");
      else if (message === "PUSH_STORAGE") toast.error("Questo browser non permette di ricordare il dispositivo.");
      else toast.error(failure(error));
    },
  });

  const toggleType = useMutation({
    mutationFn: async ({ type, on }: { type: PushType; on: boolean }) => {
      if (!settings) throw new Error("non pronto");
      const off = on ? settings.switchedOffTypes.filter((item) => item !== type) : [...settings.switchedOffTypes.filter((item) => item !== type), type];
      return savePreferences(settings.enabled, off);
    },
    onSuccess: store,
    onError: (error) => toast.error(failure(error)),
  });

  const unlink = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("revoke_push_device", { _member_id: memberId!, _device: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { setTestMessage(null); void queryClient.invalidateQueries({ queryKey }); },
    onError: (error) => toast.error(failure(error)),
  });

  const thisDevice = settings?.devices.find((device) => device.deviceId === deviceId) ?? null;
  const test = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("request_push_test", { _member_id: memberId!, _device: thisDevice!.id });
      if (error) throw new Error(error.message);
      return (data as { sending_active?: boolean } | null)?.sending_active === true;
    },
    onSuccess: (sending) => setTestMessage(sending
      ? "Notifica di prova in arrivo su questo dispositivo."
      : "Notifica di prova messa in coda. L’invio delle notifiche non è ancora attivo: per ora sul telefono non arriva nulla."),
    onError: (error) => toast.error(failure(error)),
  });

  if (!company) return null;
  const condition: PushDeviceCondition = env ? pushDeviceCondition(env) : "pronto";
  const status = pushScreenStatus(condition, settings, deviceId);
  const info = STATUS[status];
  const ready = Boolean(env) && condition === "pronto" && Boolean(settings);
  const busy = toggle.isPending || toggleType.isPending || unlink.isPending;

  return (
    <section aria-labelledby="notifiche-telefono" className="mt-6 rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 id="notifiche-telefono" className="flex items-center gap-2 text-base font-semibold">
            {status === "attivo" ? <BellRing className="size-4 shrink-0" aria-hidden="true" /> : <BellOff className="size-4 shrink-0" aria-hidden="true" />}
            Notifiche sul telefono
          </h2>
          <p className="mt-1 truncate text-sm text-muted-foreground">Per {company.companyName}</p>
        </div>
        <span className="grid min-h-11 min-w-11 place-items-center">
          <Switch aria-label={`Notifiche sul telefono per ${company.companyName}`} checked={status === "attivo"} disabled={!ready || busy} onCheckedChange={(on) => toggle.mutate(on)} />
        </span>
      </div>

      {embedded ? <div className="mt-3 rounded-lg border border-primary/40 bg-secondary p-3 text-sm text-secondary-foreground"><p>Per consentire le notifiche apri l’app in una scheda separata oppure dall’icona sul telefono. L’anteprima dentro l’editor non può chiedere il permesso.</p><Button variant="outline" className="mt-2" onClick={() => window.open(window.location.href, "_blank", "noopener,noreferrer")}>Apri in nuova scheda</Button></div> : null}

      {query.isError ? (
        <div role="alert" className="mt-3 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
          <p className="font-semibold text-destructive">Impostazioni non disponibili</p>
          <Button variant="outline" className="mt-2 min-h-11" onClick={() => void query.refetch()}>Riprova</Button>
        </div>
      ) : (
        <div role="status" className={`mt-3 rounded-lg border px-3 py-2 text-sm ${info.tone}`}>
          <p className="font-semibold">{query.isLoading || !env ? "Controllo in corso…" : info.label}</p>
          {query.isLoading || !env ? null : <p className="mt-0.5 text-foreground/80">{info.text}</p>}
        </div>
      )}
      {settings && !settings.sendingActive ? (
        <p className="mt-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Accendi l’interruttore per collegare questo telefono a Firebase. L’invio si attiva al primo collegamento, solo per gli avvisi nuovi.</p>
      ) : null}
      <p className="mt-2 text-xs text-muted-foreground">La scelta vale solo per questa azienda: se lavori per più aziende, ognuna ha il suo interruttore.</p>
      <p className="mt-2 text-xs text-muted-foreground">Apri l’app dall’icona sul telefono e consenti le notifiche. Il suono dipende dalle impostazioni del telefono: controlla «Suoni» e le modalità Silenzioso o Non disturbare. Su Android un semplice collegamento può usare le notifiche di Chrome.</p>

      {settings ? (
        <>
          <h3 className="mt-5 text-sm font-semibold">Cosa vuoi ricevere</h3>
          <p className="mt-1 text-xs text-muted-foreground">Sono accesi all’inizio: spegni quelli che non ti servono. Chi compie l’azione non riceve l’avviso. Mai importi.</p>
          <ul className="mt-2 divide-y divide-border">
            {PUSH_TYPES.map((type) => {
              const can = settings.allowedTypes.includes(type);
              return (
                <li key={type} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{PUSH_TYPE_LABEL[type]}</p>
                    <p className="text-xs text-muted-foreground">{can ? PUSH_TYPE_HELP[type] : "Non previsto per il tuo ruolo."}</p>
                  </div>
                  {can ? (
                    <span className="grid min-h-11 min-w-11 place-items-center">
                      <Switch aria-label={PUSH_TYPE_LABEL[type]} checked={settings.enabled && !settings.switchedOffTypes.includes(type)} disabled={!settings.enabled || busy} onCheckedChange={(on) => toggleType.mutate({ type, on })} />
                    </span>
                  ) : <Badge variant="outline" className="shrink-0">Non disponibile</Badge>}
                </li>
              );
            })}
          </ul>

          <h3 className="mt-5 flex items-center gap-2 text-sm font-semibold"><Smartphone className="size-4 shrink-0" aria-hidden="true" />I tuoi dispositivi</h3>
          {settings.devices.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nessun dispositivo collegato.</p> : (
            <ul className="mt-2 divide-y divide-border">
              {settings.devices.map((device) => (
                <li key={device.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{device.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{device.deviceId === deviceId ? "Questo dispositivo" : lastSeen(device.lastSeenAt)}</p>
                  </div>
                  <Button variant="outline" className="min-h-11 shrink-0" disabled={busy} onClick={() => unlink.mutate(device.id)}>
                    <Unlink className="size-4" aria-hidden="true" />Scollega
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Button className="mt-3 min-h-11 w-full sm:w-auto" disabled={status !== "attivo" || !thisDevice || test.isPending} onClick={() => test.mutate()}>
            <Send className="size-4" aria-hidden="true" />Invia notifica di prova
          </Button>
          {status !== "attivo" ? <p className="mt-2 text-xs text-muted-foreground">La prova si può inviare solo con le notifiche attive su questo dispositivo.</p> : null}
          {testMessage && status === "attivo" ? <p role="status" className="mt-2 text-sm text-muted-foreground">{testMessage}</p> : null}
        </>
      ) : null}
    </section>
  );
}
