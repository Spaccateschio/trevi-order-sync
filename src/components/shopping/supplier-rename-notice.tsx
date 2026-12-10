import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Tag } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

const KEY = "supplier-rename-pending";

/** Nomi precedenti dei prodotti rinominati dal fornitore e non ancora confermati (una lettura per azienda). */
function usePendingRenames(companyId: string | undefined) {
  return useQuery({
    queryKey: [KEY, companyId],
    enabled: Boolean(companyId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, supplier_previous_name")
        .eq("company_id", companyId!)
        .not("supplier_previous_name", "is", null);
      if (error) throw error;
      return new Map((data ?? []).map((p) => [p.id, p.supplier_previous_name as string]));
    },
  });
}

/**
 * Avviso «Prima: …» sotto il nome quando il fornitore ha rinominato l'articolo collegato.
 * Il nome lo cambia solo il database; «Ho visto» toglie soltanto l'avviso, mai quantità o collegamenti.
 */
export function SupplierRenameNotice({ companyId, productId }: { companyId: string | undefined; productId: string | null | undefined }) {
  const queryClient = useQueryClient();
  const pending = usePendingRenames(companyId);
  const previous = productId ? pending.data?.get(productId) : undefined;
  const confirm = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("confirm_supplier_name_change", { _product_id: productId! });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY, companyId] }),
    onError: () => toast.error("Non sono riuscito a togliere l'avviso. Riprova."),
  });
  if (!previous) return null;
  return (
    <p role="status" className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-sm bg-warning/15 px-1.5 py-0.5 text-[11px] font-normal normal-case leading-tight text-warning-foreground">
      <Tag className="size-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">Nome cambiato dal fornitore · Prima: <span className="font-semibold">{previous}</span></span>
      <button
        type="button"
        disabled={confirm.isPending}
        onClick={(event) => { event.stopPropagation(); confirm.mutate(); }}
        aria-label={`Ho visto il nuovo nome, prima era ${previous}`}
        className="inline-flex items-center gap-0.5 rounded-sm border border-warning-foreground/30 px-1.5 py-0.5 font-semibold hover:bg-warning/25 disabled:opacity-50"
      >
        <Check className="size-3" aria-hidden="true" />Ho visto
      </button>
    </p>
  );
}
