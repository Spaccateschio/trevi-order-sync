import { useState } from "react";
import { Bell, BellOff, BellRing, FlaskConical, Send, Smartphone, Unlink } from "lucide-react";

import { AppInstallGuide } from "@/components/settings/app-install-settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  PUSH_TYPES, PUSH_TYPE_LABEL, allowedPushTypes, enabledPushTypes, pushMessage, pushStatus,
  type PushDeviceCondition, type PushMessage, type PushRole, type PushStatus, type PushType,
} from "./push-notification-rules";

// Dati finti: nessuna lettura, nessuna scrittura, nessuna notifica vera.
const COMPANY = "Azienda Esempio SRL";
const ORDER = { number: "ORD-2026-00042", customer: "Trattoria Esempio" };
const ROLE_LABEL: Record<PushRole, string> = { amministratore: "Amministratore", operatore: "Operatore", trasportatore: "Trasportatore" };
const ROLES: PushRole[] = ["amministratore", "operatore", "trasportatore"];
const TYPE_HELP: Record<PushType, string> = {
  ordine_inserito: "Quando l’ordine arriva. Mai importi.",
  ordine_in_preparazione: "Quando in Preparazione si apre l’ordine per prepararlo.",
  ordine_preparato: "Quando la preparazione viene confermata. Vale anche per gli ordini telefonici, che nascono già preparati.",
  ordine_consegnato: "Quando il trasportatore prende in carico l’ordine, come in Trevi Incassi.",
  richiesta_modifica: "Quando un cliente chiede di cambiare un ordine. La nota del cliente non compare nell’avviso.",
};
const CONDITION_LABEL: Record<PushDeviceCondition, string> = {
  pronto: "Telefono pronto",
  non_installata: "App non installata",
  bloccato: "Bloccato dal telefono",
  non_supportato: "Non supportato",
};
const STATUS: Record<PushStatus, { label: string; text: string; tone: string }> = {
  attivo: { label: "Attivo", text: "Questo telefono riceve gli avvisi scelti qui sotto.", tone: "border-success/50 bg-success/10 text-success" },
  spento: { label: "Spento", text: "Accendi l’interruttore per ricevere gli avvisi su questo telefono.", tone: "border-border bg-muted text-muted-foreground" },
  non_installata: { label: "App non installata", text: "Su iPhone servono iOS 16.4 o successivo e l’app aggiunta alla schermata Home. Segui la guida qui sotto, poi riapri l’app dall’icona.", tone: "border-warning/50 bg-warning/15 text-warning-foreground" },
  bloccato: { label: "Bloccato dal telefono", text: "Le notifiche di Suitefficio sono state rifiutate. Riattivale dalle impostazioni del telefono (Notifiche → Suitefficio), poi torna qui.", tone: "border-destructive/50 bg-destructive/10 text-destructive" },
  non_supportato: { label: "Non supportato", text: "Questo telefono o questo browser non può ricevere notifiche. Prova con un telefono più recente o con l’app installata.", tone: "border-border bg-muted text-muted-foreground" },
};
type Device = { id: string; name: string; lastSeen: string; current: boolean };
const DEVICES: Device[] = [
  { id: "d1", name: "iPhone · app installata", lastSeen: "Questo telefono", current: true },
  { id: "d2", name: "Android · Chrome", lastSeen: "Ultimo accesso: ieri alle 18:20", current: false },
];

function FakeNotification({ message }: { message: PushMessage }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-border bg-background p-3 shadow-sm">
      <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Bell className="size-4" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">Suitefficio · adesso</p>
        <p className="truncate text-sm font-semibold">{message.title}</p>
        <p className="text-sm text-muted-foreground">{message.body}</p>
      </div>
    </div>
  );
}

export function PushNotificationsMockup() {
  const [role, setRole] = useState<PushRole>("amministratore");
  const [condition, setCondition] = useState<PushDeviceCondition>("pronto");
  const [enabled, setEnabled] = useState(true);
  const [switchedOff, setSwitchedOff] = useState<PushType[]>([]);
  const [devices, setDevices] = useState<Device[]>(DEVICES);
  const [testSent, setTestSent] = useState(false);

  const status = pushStatus(condition, enabled);
  const info = STATUS[status];
  const allowed = allowedPushTypes([role]);
  const active = enabledPushTypes([role], switchedOff);
  const ready = condition === "pronto";
  const firstActive = active[0];

  const toggleType = (type: PushType, on: boolean) =>
    setSwitchedOff((current) => (on ? current.filter((item) => item !== type) : [...current, type]));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Anteprima con dati finti: puoi provare tutto, non viene salvato nulla e non parte nessuna notifica vera.
      </p>

      <section aria-labelledby="simulazione" className="rounded-lg border border-dashed border-border p-4">
        <h2 id="simulazione" className="text-sm font-semibold">Simulazione (solo in anteprima)</h2>
        <div className="mt-3 space-y-3">
          <div>
            <p className="mb-1.5 text-sm text-muted-foreground">Guarda la pagina come</p>
            <Tabs value={role} onValueChange={(value) => { setRole(value as PushRole); setTestSent(false); }}>
              <TabsList className="grid h-auto w-full grid-cols-3">
                {ROLES.map((item) => <TabsTrigger key={item} value={item} className="min-h-11 text-xs sm:text-sm">{ROLE_LABEL[item]}</TabsTrigger>)}
              </TabsList>
            </Tabs>
          </div>
          <div>
            <Label htmlFor="condizione" className="text-sm font-normal text-muted-foreground">Situazione del telefono</Label>
            <Select value={condition} onValueChange={(value) => { setCondition(value as PushDeviceCondition); setTestSent(false); }}>
              <SelectTrigger id="condizione" className="mt-1.5 min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(CONDITION_LABEL) as PushDeviceCondition[]).map((item) => <SelectItem key={item} value={item}>{CONDITION_LABEL[item]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section aria-labelledby="notifiche-telefono" className="rounded-lg border border-border bg-card p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <h2 id="notifiche-telefono" className="flex items-center gap-2 text-base font-semibold">
              {status === "attivo" ? <BellRing className="size-4 shrink-0" aria-hidden="true" /> : <BellOff className="size-4 shrink-0" aria-hidden="true" />}
              Notifiche sul telefono
            </h2>
            <p className="mt-1 truncate text-sm text-muted-foreground">Per {COMPANY}</p>
          </div>
          <span className="grid min-h-11 min-w-11 place-items-center">
            <Switch aria-label={`Notifiche sul telefono per ${COMPANY}`} checked={ready && enabled} disabled={!ready} onCheckedChange={setEnabled} />
          </span>
        </div>
        <div role="status" className={`mt-3 rounded-lg border px-3 py-2 text-sm ${info.tone}`}>
          <p className="font-semibold">{info.label}</p>
          <p className="mt-0.5 text-foreground/80">{info.text}</p>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">La scelta vale solo per questa azienda: se lavori per più aziende, ognuna ha il suo interruttore.</p>
      </section>

      <section aria-labelledby="tipi-avviso" className="rounded-lg border border-border bg-card p-4">
        <h2 id="tipi-avviso" className="text-base font-semibold">Cosa vuoi ricevere</h2>
        <p className="mt-1 text-sm text-muted-foreground">Come {ROLE_LABEL[role].toLowerCase()} puoi ricevere questi avvisi. Sono accesi all’inizio: spegni quelli che non ti servono.</p>
        <ul className="mt-3 divide-y divide-border">
          {PUSH_TYPES.map((type) => {
            const can = allowed.includes(type);
            const message = pushMessage(type, ORDER);
            return (
              <li key={type} className="py-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{PUSH_TYPE_LABEL[type]}</p>
                    <p className="text-xs text-muted-foreground">{can ? TYPE_HELP[type] : "Non previsto per il tuo ruolo."}</p>
                  </div>
                  {can ? (
                    <span className="grid min-h-11 min-w-11 place-items-center">
                      <Switch aria-label={PUSH_TYPE_LABEL[type]} checked={active.includes(type)} disabled={status !== "attivo"} onCheckedChange={(on) => toggleType(type, on)} />
                    </span>
                  ) : <Badge variant="outline" className="shrink-0">Non disponibile</Badge>}
                </div>
                {can ? <div className="mt-2"><FakeNotification message={message} /></div> : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="dispositivi" className="rounded-lg border border-border bg-card p-4">
        <h2 id="dispositivi" className="flex items-center gap-2 text-base font-semibold"><Smartphone className="size-4 shrink-0" aria-hidden="true" />I tuoi dispositivi</h2>
        {devices.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nessun dispositivo collegato.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {devices.map((device) => (
              <li key={device.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{device.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{device.lastSeen}</p>
                </div>
                <Button variant="outline" className="min-h-11 shrink-0" onClick={() => setDevices((current) => current.filter((item) => item.id !== device.id))}>
                  <Unlink className="size-4" aria-hidden="true" />Scollega
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button className="mt-3 min-h-11 w-full sm:w-auto" disabled={status !== "attivo" || devices.length === 0} onClick={() => setTestSent(true)}>
          <Send className="size-4" aria-hidden="true" />Invia notifica di prova
        </Button>
        {status !== "attivo" ? <p className="mt-2 text-xs text-muted-foreground">La prova si può inviare solo con le notifiche attive.</p> : null}
        {testSent && status === "attivo" ? (
          <div className="mt-3 space-y-2" role="status">
            <p className="text-sm text-muted-foreground">Sul telefono arriverebbe così (qui è solo un esempio):</p>
            <FakeNotification message={firstActive ? pushMessage(firstActive, ORDER) : { title: "Suitefficio", body: "Notifica di prova: le notifiche funzionano." }} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="guida-installazione" className="rounded-lg border border-border bg-card p-4">
        <h2 id="guida-installazione" className="text-base font-semibold">Come installare l’app</h2>
        <p className="mt-1 text-sm text-muted-foreground">Le notifiche arrivano solo con l’app installata sul telefono.</p>
        <AppInstallGuide className="mt-1" />
      </section>
    </div>
  );
}
