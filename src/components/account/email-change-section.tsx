import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import {
  EMAIL_CHANGE_LINK_DAYS,
  EMAIL_CHANGE_REQUEST_ANSWER,
  emailChangeInputProblem,
  pendingEmailChangeLabel,
} from "@/lib/account-email-change";
import { cancelEmailChange, getMyEmailChange, requestEmailChange } from "@/lib/account-email-change.functions";

/**
 * Email di accesso nella pagina Account: mostra l'indirizzo attuale, apre la richiesta di cambio
 * e lo stato in attesa. L'indirizzo cambia solo dopo le due conferme arrivate per email.
 */
export function EmailChangeSection({ userId, email }: { userId: string; email: string | null }) {
  const queryClient = useQueryClient();
  const pendingKey = ["account-email-change", userId] as const;
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");

  const readPending = useServerFn(getMyEmailChange);
  const sendRequest = useServerFn(requestEmailChange);
  const sendCancel = useServerFn(cancelEmailChange);

  const pending = useQuery({ queryKey: pendingKey, queryFn: () => readPending() });

  const request = useMutation({
    mutationFn: (input: { newEmail: string; password: string }) => sendRequest({ data: input }),
    onSuccess: () => {
      setOpen(false);
      setNewEmail("");
      setPassword("");
      toast.success(EMAIL_CHANGE_REQUEST_ANSWER);
      void queryClient.invalidateQueries({ queryKey: pendingKey });
    },
    onError: (error) => {
      setPassword("");
      toast.error(error instanceof Error ? error.message : "Richiesta non riuscita: riprova");
    },
  });

  const cancel = useMutation({
    mutationFn: () => sendCancel(),
    onSuccess: () => {
      toast.success("Richiesta annullata: l'email di accesso resta la stessa");
      void queryClient.invalidateQueries({ queryKey: pendingKey });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Annullamento non riuscito: riprova"),
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = emailChangeInputProblem({ currentEmail: email, newEmail, password });
    if (problem) {
      toast.error(problem);
      return;
    }
    request.mutate({ newEmail: newEmail.trim(), password });
  }

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="min-w-0 break-words text-sm text-muted-foreground">
          Email di accesso: <span className="text-foreground">{email}</span>
        </p>
        <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setOpen(true)}>
          Cambia email
        </Button>
      </div>

      {pending.data ? (
        <div role="status" className="mt-3 rounded-lg border-2 border-primary/35 bg-secondary p-3 text-sm">
          <p className="font-semibold text-foreground">{pendingEmailChangeLabel(pending.data)}</p>
          <p className="mt-1 break-words text-muted-foreground">
            Nuova email richiesta: <span className="text-foreground">{pending.data.newEmail}</span>. Finché non arrivano
            entrambe le conferme, l'email di accesso resta quella attuale.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
          >
            Annulla richiesta
          </Button>
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={(next) => { if (!request.isPending) setOpen(next); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cambia email di accesso</DialogTitle>
            <DialogDescription>
              Ti scriviamo sulla vecchia email e sulla nuova. L'email di accesso cambia solo quando premi «Sono io»
              dalla vecchia e confermi dalla nuova, in qualsiasi ordine. I pulsanti valgono {EMAIL_CHANGE_LINK_DAYS}{" "}
              giorni; se non rispondi non cambia niente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="emailChangeNew">Nuova email</Label>
              <Input
                id="emailChangeNew"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                autoComplete="email"
                maxLength={254}
                disabled={request.isPending}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emailChangePassword">Password attuale</Label>
              <PasswordInput
                id="emailChangePassword"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={request.isPending}
              />
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full sm:w-auto" disabled={request.isPending}>
                {request.isPending ? "Invio la richiesta…" : "Chiedi il cambio"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
