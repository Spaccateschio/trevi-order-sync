import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { parsePreparationQuantity } from "@/lib/preparation";
import { SCALE_ENDPOINT_PATH, scaleLive, scaleReadingFrom, type ScaleReading } from "@/lib/scales";
import { createScaleKey, revokeScaleKey } from "@/lib/scales.functions";

type Kind = "tare" | "bilance";
type Row = { id: string; name: string; weightKg: number | null; isActive: boolean; sortOrder: number; isTest: boolean };
type Draft = { id: string | null; name: string; weight: string; sortOrder: string };

const TEXT = {
  tare: {
    title: "Tare",
    intro: "Cassette e contenitori da togliere dal peso. In Preparazione compaiono come tasti sotto il campo del peso.",
    add: "Aggiungi tara",
    empty: "Nessuna tara salvata.",
    nameMax: 30,
    placeholder: "es. Cassetta",
  },
  bilance: {
    title: "Bilance",
    intro: "Ogni bilancia attiva con una chiave valida ha il suo pulsante nel popup della Preparazione. Il peso arriva dal programma del magazzino, che usa la chiave della bilancia. Le bilance «prova» funzionano solo in anteprima.",
    add: "Aggiungi bilancia",
    empty: "Nessuna bilancia salvata.",
    nameMax: 12,
    placeholder: "es. Bilancia 1",
  },
} as const;

type ScaleInfo = { hasKey: boolean; reading: ScaleReading | null };
const hour = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(d);
};
/** «Collegata · 6,48 kg lordo, fermo · ultimo segnale …» */
function scaleSummary(info: ScaleInfo | undefined) {
  if (!info?.hasKey) return "Nessuna chiave: il pulsante non compare in Preparazione";
  const r = info.reading;
  if (!r) return "Non collegata · nessun segnale ricevuto";
  const live = scaleLive(r);
  const weight = r.status === "ok" && r.weightKg !== null ? `${fmt(r.weightKg)} kg ${r.kind}, ${r.stable ? "fermo" : "in movimento"}` : r.status === "sovraccarico" ? "sovraccarico" : r.status === "sottocarico" ? "sottocarico" : "bilancia non collegata al programma";
  return `${live.connected ? "Collegata" : "Non collegata"} · ultimo peso ${weight} · ultimo segnale ${hour(r.receivedAt)}`;
}

const fmt = (n: number | null) => (n === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format(n));

/** Impostazioni › Tare e Impostazioni › Bilance: letture con la sessione dell'utente, scritture solo dai comandi del database (amministratore). */
export function PreparationDevicesSettings({ companyId, kind }: { companyId: string; kind: Kind }) {
  const text = TEXT[kind];
  const cache = useQueryClient();
  const queryKey = ["preparation-devices", kind, companyId];
  const [draft, setDraft] = useState<Draft | null>(null);
  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<Row[]> => {
      if (kind === "tare") {
        const { data, error } = await supabase.from("company_tares").select("id, name, weight_kg, is_active, sort_order").eq("company_id", companyId).order("sort_order").order("name");
        if (error) throw new Error(error.message);
        return (data ?? []).map((r) => ({ id: r.id, name: r.name, weightKg: Number(r.weight_kg), isActive: r.is_active, sortOrder: r.sort_order, isTest: false }));
      }
      const { data, error } = await supabase.from("company_scales").select("id, name, is_active, sort_order, is_test").eq("company_id", companyId).order("sort_order").order("name");
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => ({ id: r.id, name: r.name, weightKg: null, isActive: r.is_active, sortOrder: r.sort_order, isTest: r.is_test }));
    },
  });
  // Stato delle chiavi e ultimo peso: solo per le bilance, aggiornato ogni 5 secondi mentre la pagina è aperta.
  const statusKey = ["preparation-scale-status", companyId];
  const status = useQuery({
    queryKey: statusKey,
    enabled: kind === "bilance",
    refetchInterval: 5000,
    queryFn: async (): Promise<Record<string, ScaleInfo>> => {
      const { data, error } = await supabase.rpc("company_scale_status", { _company_id: companyId });
      if (error) throw new Error(error.message);
      const out: Record<string, ScaleInfo> = {};
      for (const [id, v] of Object.entries((data ?? {}) as Record<string, { hasKey?: boolean; reading?: unknown }>)) {
        out[id] = { hasKey: v.hasKey === true, reading: scaleReadingFrom(v.reading) };
      }
      return out;
    },
  });
  const createKeyFn = useServerFn(createScaleKey);
  const revokeKeyFn = useServerFn(revokeScaleKey);
  const [shownKey, setShownKey] = useState<{ name: string; key: string } | null>(null);
  const [confirmKey, setConfirmKey] = useState<{ id: string; name: string; action: "rotate" | "revoke" } | null>(null);
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey: statusKey });
    await cache.invalidateQueries({ queryKey });
    await cache.invalidateQueries({ queryKey: ["preparation"] });
  };
  const fail = (e: Error) => toast.error(e.message);
  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const order = Number.parseInt(d.sortOrder, 10);
      const sort = Number.isFinite(order) ? order : 0;
      const action = d.id ? "update" : "create";
      if (kind === "tare") {
        const weight = parsePreparationQuantity(d.weight);
        if (weight === null || weight <= 0) throw new Error("Scrivi un peso maggiore di zero");
        const { error } = await supabase.rpc("manage_company_tare", { _company_id: companyId, _action: action, ...(d.id ? { _tare_id: d.id } : {}), _name: d.name, _weight_kg: weight, _sort_order: sort });
        if (error) throw new Error(error.message);
        return;
      }
      const { error } = await supabase.rpc("manage_company_scale", { _company_id: companyId, _action: action, ...(d.id ? { _scale_id: d.id } : {}), _name: d.name, _sort_order: sort });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setDraft(null);
      await refresh();
      toast.success(kind === "tare" ? "Tara salvata" : "Bilancia salvata");
    },
    onError: fail,
  });
  const setActive = useMutation({
    mutationFn: async (v: { id: string; active: boolean }) => {
      const { error } =
        kind === "tare"
          ? await supabase.rpc("manage_company_tare", { _company_id: companyId, _action: "set_active", _tare_id: v.id, _is_active: v.active })
          : await supabase.rpc("manage_company_scale", { _company_id: companyId, _action: "set_active", _scale_id: v.id, _is_active: v.active });
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: fail,
  });
  const makeKey = useMutation({
    mutationFn: async (v: { id: string; name: string }) => ({ name: v.name, key: (await createKeyFn({ data: { scaleId: v.id } })).key }),
    onSuccess: async (v) => {
      setConfirmKey(null);
      setShownKey(v);
      await refresh();
    },
    onError: fail,
  });
  const dropKey = useMutation({
    mutationFn: async (id: string) => revokeKeyFn({ data: { scaleId: id } }),
    onSuccess: async () => {
      setConfirmKey(null);
      await refresh();
      toast.success("Chiave revocata");
    },
    onError: fail,
  });
  const keyBusy = makeKey.isPending || dropKey.isPending;
  const rows = query.data ?? [];
  return (
    <section className="rounded-xl border-2 border-primary bg-card p-4 text-foreground" aria-labelledby={`${kind}-titolo`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 id={`${kind}-titolo`} className="text-base font-semibold">{text.title}</h2>
        <Button size="sm" onClick={() => setDraft({ id: null, name: "", weight: "", sortOrder: String(rows.length) })}>
          <Plus className="size-4" /> {text.add}
        </Button>
      </div>
      <p className="mt-1 text-sm">{text.intro}</p>
      {query.error ? <p role="alert" className="mt-3 text-sm text-destructive">Elenco non disponibile: ricarica la pagina.</p> : null}
      <ul className="mt-3 divide-y divide-border" aria-label={text.title}>
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {r.name} {r.isTest ? <Badge variant="secondary">prova</Badge> : null}
              </p>
              <p className="text-xs">
                {kind === "tare" ? `${fmt(r.weightKg)} kg · ` : ""}Ordine {r.sortOrder} · {r.isActive ? "Attiva" : "Non attiva"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={r.isActive} disabled={setActive.isPending} aria-label={`${r.isActive ? "Disattiva" : "Attiva"} ${r.name}`} onCheckedChange={(next) => setActive.mutate({ id: r.id, active: next })} />
              <Button size="icon" variant="ghost" aria-label={`Modifica ${r.name}`} onClick={() => setDraft({ id: r.id, name: r.name, weight: r.weightKg === null ? "" : String(r.weightKg).replace(".", ","), sortOrder: String(r.sortOrder) })}>
                <Pencil className="size-4" />
              </Button>
            </div>
            {kind === "bilance" ? (
              <div className="col-span-2 space-y-2" data-testid={`bilancia-${r.name}`}>
                {r.isTest ? (
                  <p className="text-xs">Bilancia di prova: peso simulato, solo in anteprima. Non ha una chiave.</p>
                ) : (
                  <>
                    <p className="text-xs" data-testid="bilancia-stato">
                      {status.isError ? "Stato non disponibile: ricarica la pagina." : status.isPending ? "Lettura dello stato…" : scaleSummary(status.data?.[r.id])}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {status.data?.[r.id]?.hasKey ? (
                        <>
                          <Button size="sm" variant="outline" disabled={keyBusy} onClick={() => setConfirmKey({ id: r.id, name: r.name, action: "rotate" })}>Rigenera</Button>
                          <Button size="sm" variant="outline" disabled={keyBusy} onClick={() => setConfirmKey({ id: r.id, name: r.name, action: "revoke" })}>Revoca</Button>
                        </>
                      ) : (
                        <Button size="sm" disabled={keyBusy || !status.isSuccess} onClick={() => makeKey.mutate({ id: r.id, name: r.name })}>Crea chiave</Button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </li>
        ))}
        {query.isSuccess && rows.length === 0 ? <li className="py-3 text-sm">{text.empty}</li> : null}
      </ul>
      <Dialog open={confirmKey !== null} onOpenChange={(open) => (open ? null : setConfirmKey(null))}>
        <DialogContent className="border-2 border-primary">
          <DialogHeader>
            <DialogTitle>{confirmKey?.action === "revoke" ? "Revocare la chiave?" : "Rigenerare la chiave?"}</DialogTitle>
            <DialogDescription className="text-foreground">
              {confirmKey?.name}: la chiave attuale smette subito di funzionare.
              {confirmKey?.action === "revoke" ? " Il pulsante della bilancia sparisce dalla Preparazione finché non crei una nuova chiave." : " Dovrai inserire la nuova chiave nel programma del magazzino."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmKey(null)}>Annulla</Button>
            <Button disabled={keyBusy} onClick={() => confirmKey && (confirmKey.action === "revoke" ? dropKey.mutate(confirmKey.id) : makeKey.mutate({ id: confirmKey.id, name: confirmKey.name }))}>
              {confirmKey?.action === "revoke" ? "Revoca" : "Rigenera"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={shownKey !== null} onOpenChange={(open) => (open ? null : setShownKey(null))}>
        <DialogContent className="border-2 border-primary">
          <DialogHeader>
            <DialogTitle>Chiave di {shownKey?.name}</DialogTitle>
            <DialogDescription className="text-foreground">
              Copiala adesso: non verrà più mostrata. Va inserita nel programma del magazzino, che invia il peso a {SCALE_ENDPOINT_PATH}.
            </DialogDescription>
          </DialogHeader>
          <p className="break-all rounded-md border border-border bg-muted p-2 font-mono text-sm" data-testid="bilancia-chiave">{shownKey?.key}</p>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (!shownKey) return;
                void navigator.clipboard.writeText(shownKey.key).then(
                  () => toast.success("Chiave copiata"),
                  () => toast.error("Copia non riuscita: selezionala a mano"),
                );
              }}
            >
              <Copy className="size-4" /> Copia
            </Button>
            <Button onClick={() => setShownKey(null)}>Ho copiato la chiave</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={draft !== null} onOpenChange={(open) => (open ? null : setDraft(null))}>
        <DialogContent className="border-2 border-primary">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Modifica" : text.add}</DialogTitle>
            <DialogDescription className="text-foreground">Nome di massimo {text.nameMax} caratteri.</DialogDescription>
          </DialogHeader>
          {draft ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="dispositivo-nome">Nome</Label>
                <Input id="dispositivo-nome" value={draft.name} maxLength={text.nameMax} placeholder={text.placeholder} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {kind === "tare" ? (
                  <div className="space-y-1">
                    <Label htmlFor="dispositivo-peso">Peso (kg)</Label>
                    <Input id="dispositivo-peso" inputMode="decimal" value={draft.weight} placeholder="0,5" onChange={(e) => setDraft({ ...draft, weight: e.target.value.replace(/[^0-9.,]/g, "").slice(0, 8) })} />
                  </div>
                ) : null}
                <div className="space-y-1">
                  <Label htmlFor="dispositivo-ordine">Ordine</Label>
                  <Input id="dispositivo-ordine" inputMode="numeric" value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} />
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDraft(null)}>Annulla</Button>
            <Button disabled={save.isPending || !draft?.name.trim()} onClick={() => draft && save.mutate(draft)}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
