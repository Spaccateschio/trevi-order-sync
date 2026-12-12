import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { HOPPER_TEST_DEFAULT_QUANTITY, hopperFruitIcon, parseTestQuantity } from "@/lib/hoppers";

type LastCommand = { hopperId: string; quantity: number; unit: string; createdAt: string; expiresAt: string; senderName: string };
type Draft = { quantity: string; unit: string };

/**
 * Banco di prova: un clic invia un comando luce/suono alla tramoggia. Nessun legame con ordini, postazione scelta o Danea.
 * Il database decide chi può inviare (send_hopper_test_command, amministratore dell'azienda della tramoggia).
 */
export function HopperTestPanel({ companyId }: { companyId: string }) {
  const cache = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hoppersQuery = useQuery({
    queryKey: ["hoppers", "test", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("hoppers")
        .select("id, name, board_code, products(code, description, danea_um)")
        .eq("company_id", companyId)
        .eq("is_active", true)
        .order("board_code", { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const lastKey = ["hoppers", "test-last", companyId];
  const lastQuery = useQuery({
    queryKey: lastKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("hopper_test_last_commands", { _company_id: companyId });
      if (error) throw new Error(error.message);
      return (data as LastCommand[] | null) ?? [];
    },
    refetchInterval: 15000,
  });

  const send = useMutation({
    mutationFn: async (input: { hopperId: string; quantity: number; unit: string }) => {
      const { error } = await supabase.rpc("send_hopper_test_command", { _hopper_id: input.hopperId, _quantita: input.quantity, _unita: input.unit });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setNow(Date.now());
      await cache.invalidateQueries({ queryKey: lastKey });
      toast.success("Comando inviato: la scheda lo legge entro 15 secondi");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (hoppersQuery.isLoading) return <p className="text-sm text-muted-foreground">Caricamento…</p>;
  if (hoppersQuery.error) return <p className="rounded-xl border border-border bg-card p-4 text-sm text-destructive">Tramogge non lette: {hoppersQuery.error.message}</p>;
  const hoppers = hoppersQuery.data ?? [];
  if (hoppers.length === 0) return <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Nessuna tramoggia attiva: aggiungila nella pagina Tramogge.</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Un clic accende la luce e fa suonare la tramoggia scelta. Non tocca ordini, Preparazione o Danea.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {hoppers.map((h) => {
          const productUnit = (h.products?.danea_um ?? "").trim() || "kg";
          const draft = drafts[h.id] ?? { quantity: String(HOPPER_TEST_DEFAULT_QUANTITY), unit: productUnit };
          const setDraft = (patch: Partial<Draft>) => setDrafts((all) => ({ ...all, [h.id]: { ...draft, ...patch } }));
          const quantity = parseTestQuantity(draft.quantity);
          const unit = draft.unit.trim();
          const last = lastQuery.data?.find((c) => c.hopperId === h.id);
          const live = last ? Math.ceil((new Date(last.expiresAt).getTime() - now) / 1000) : 0;
          const busy = send.isPending && send.variables?.hopperId === h.id;
          return (
            <section key={h.id} data-testid={`prova-${h.board_code}`} className="space-y-3 rounded-2xl border border-border bg-card p-3 shadow-sm">
              <button
                type="button"
                disabled={quantity === null || !unit || busy}
                onClick={() => quantity !== null && send.mutate({ hopperId: h.id, quantity, unit })}
                aria-label={`Prova ${h.board_code} ${h.name}`}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-xl bg-primary p-5 text-left text-primary-foreground transition-transform hover:scale-[1.01] active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50"
              >
                <span aria-hidden className="text-5xl leading-none">{hopperFruitIcon(h.name, h.products?.description)}</span>
                <span className="min-w-0">
                  <span className="block text-3xl font-bold leading-tight">{h.board_code}</span>
                  <span className="block truncate text-lg font-semibold">{h.name}</span>
                  <span className="block truncate text-sm opacity-80">{h.products?.code ?? "—"} · {h.products?.description ?? "Senza descrizione"}</span>
                </span>
              </button>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <label className="space-y-1 text-xs text-muted-foreground">
                  Quantità
                  <Input inputMode="decimal" value={draft.quantity} onChange={(e) => setDraft({ quantity: e.target.value })} aria-label={`Quantità ${h.board_code}`} aria-invalid={quantity === null} />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">
                  Unità
                  <Input value={draft.unit} maxLength={20} onChange={(e) => setDraft({ unit: e.target.value })} aria-label={`Unità ${h.board_code}`} />
                </label>
              </div>
              <p className="text-sm text-muted-foreground">
                {last ? (
                  <>
                    Ultimo comando inviato: <span className="font-medium text-foreground">{last.senderName}</span>,{" "}
                    {new Date(last.createdAt).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })} · {Number(last.quantity)} {last.unit}
                    {live > 0 ? <span className="mt-1 block w-fit whitespace-nowrap rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">in attesa della scheda · {live} s</span> : null}
                  </>
                ) : (
                  "Ultimo comando inviato: nessuno"
                )}
              </p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
