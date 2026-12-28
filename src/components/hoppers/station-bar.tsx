import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { STATION_SIGNAL_SECONDS } from "@/lib/hoppers";

export type StationOverview = {
  id: string;
  name: string;
  isActive: boolean;
  mine: boolean;
  holderName: string | null;
  lastReadAt: string | null;
  keyStatus: string | null;
  keyPrefix: string | null;
  keyCreatedAt: string | null;
};
export type StationsOverview = { isAdmin: boolean; stations: StationOverview[] };

export const stationsKey = (companyId: string | undefined) => ["hopper-stations", companyId ?? ""];

export async function readStations(companyId: string): Promise<StationsOverview> {
  const { data, error } = await supabase.rpc("hopper_stations_overview", { _company_id: companyId });
  if (error) throw new Error(error.message);
  const value = data as unknown as Partial<StationsOverview> | null;
  return { isAdmin: value?.isAdmin === true, stations: Array.isArray(value?.stations) ? value.stations : [] };
}

/**
 * Postazione scelta dal dispositivo del preparatore (temporanea, mai un'assegnazione fissa).
 * Finché la tiene, il dispositivo manda un segnale ogni 15 s con l'ordine aperto sullo schermo:
 * la scheda riceve l'ordine solo mentre è aperto. Tutte le regole sono nel database; se la lettura
 * fallisce la Preparazione continua a funzionare senza postazione.
 */
export function useHopperStation(companyId: string | undefined, openOrderId: string | null) {
  const cache = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const query = useQuery({
    queryKey: stationsKey(companyId),
    enabled: Boolean(companyId),
    refetchInterval: STATION_SIGNAL_SECONDS * 1000,
    retry: false,
    queryFn: () => readStations(companyId ?? ""),
  });
  const stations = (query.data?.stations ?? []).filter((s) => s.isActive);
  const mine = stations.find((s) => s.mine) ?? null;
  const mineId = mine?.id ?? null;
  const refresh = () => cache.invalidateQueries({ queryKey: stationsKey(companyId) });

  useEffect(() => {
    if (!mineId) return;
    let stopped = false;
    const send = async () => {
      const { data } = await supabase.rpc("hopper_station_signal", { _station_id: mineId, ...(openOrderId ? { _order_id: openOrderId } : {}) });
      if (!stopped && data === "lost") {
        setNotice("La postazione non è più tua (liberata dall'amministratore o rimasta senza segnale): sceglila di nuovo per usarla.");
        void cache.invalidateQueries({ queryKey: stationsKey(companyId) });
      }
    };
    const onVisible = () => { if (document.visibilityState === "visible") void send(); };
    void send();
    const timer = window.setInterval(() => void send(), STATION_SIGNAL_SECONDS * 1000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [mineId, openOrderId, companyId, cache]);

  // Uscendo dalla Preparazione la scheda torna in attesa; la postazione resta al preparatore.
  const held = useRef<string | null>(null);
  held.current = mineId;
  useEffect(() => () => {
    if (held.current) void supabase.rpc("hopper_station_signal", { _station_id: held.current });
  }, []);

  const choose = useMutation({
    mutationFn: async (stationId: string) => {
      const { data, error } = await supabase.rpc("choose_hopper_station", { _station_id: stationId });
      if (error) throw new Error(error.message);
      return data as { result?: string; name?: string | null } | null;
    },
    onSuccess: async (result) => {
      setNotice(null);
      if (result?.result === "busy") toast.info(`Postazione in uso da ${result.name ?? "un collega"}`);
      await refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const leave = useMutation({
    mutationFn: async (stationId: string) => {
      const { error } = await supabase.rpc("leave_hopper_station", { _station_id: stationId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setNotice(null);
      await refresh();
      toast.success("Postazione lasciata");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return { stations, mine, notice, choose, leave };
}

/** Riga compatta in Preparazione: scelta, cambio e rilascio della postazione. Nascosta se l'azienda non ha postazioni attive. */
export function StationBar({ station }: { station: ReturnType<typeof useHopperStation> }) {
  const { stations, mine, notice, choose, leave } = station;
  if (stations.length === 0) return null;
  const pending = choose.isPending || leave.isPending;
  return (
    <section aria-label="Postazione delle tramogge" className="rounded-md border border-border bg-card p-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Postazione tramogge</span>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="size-5" aria-label="Informazioni sulla postazione tramogge">
              <Info className="size-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-3 text-xs">
            {mine
              ? `Entrando in un ordine preso da te, ${mine.name} lo riceve da sola; tornando alla lista si spegne.`
              : "Nessuna postazione scelta: prepari senza tramogge."}
          </PopoverContent>
        </Popover>
        {stations.map((s) => {
          const busy = !s.mine && Boolean(s.holderName);
          return (
            <Button key={s.id} size="sm" variant={s.mine ? "default" : "outline"} aria-pressed={s.mine} disabled={pending || busy || s.mine} onClick={() => choose.mutate(s.id)}>
              {s.name}{s.mine ? " · tua" : busy ? ` · in uso da ${s.holderName}` : ""}
            </Button>
          );
        })}
        {mine ? (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => leave.mutate(mine.id)}>Lascia postazione</Button>
        ) : null}
      </div>
      {notice ? <p role="status" className="mt-2 border-l-2 border-destructive pl-3">{notice}</p> : null}
    </section>
  );
}
