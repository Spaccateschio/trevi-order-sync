import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

/** «Segna come controllato»: nasconde solo l'avviso. Ordine, DDT e merce non cambiano; il permesso lo decide il database. */
export function AutoCloseIssueDismissButton({ orderId, label }: { orderId: string; label: string }) {
  const queryClient = useQueryClient();
  const dismiss = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("dismiss_auto_close_issue", { _order_id: orderId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Avviso tolto dall'elenco");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auto-close-issues"] }),
        queryClient.invalidateQueries({ queryKey: ["home-day-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["home-day-detail"] }),
      ]);
    },
    onError: () => toast.error("Non sono riuscito a togliere l'avviso. Riprova."),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="min-h-11 shrink-0" disabled={dismiss.isPending}>
          Segna come controllato
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Togliere l'avviso?</AlertDialogTitle>
          <AlertDialogDescription>
            {label}: l'avviso sparisce dall'elenco. L'ordine, il DDT e la merce non cambiano. Se il motivo cambia, l'avviso torna.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11">Annulla</AlertDialogCancel>
          <AlertDialogAction className="min-h-11" onClick={() => dismiss.mutate()}>
            Segna come controllato
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
