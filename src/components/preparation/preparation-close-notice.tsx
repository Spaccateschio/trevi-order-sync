import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PREPARATION_CLOSE_REASONS,
  preparationCloseNotices,
  type PreparationCloseChoice,
  type PreparationCloseNotice,
  type PreparationCloseRow,
} from "@/lib/preparation";

/**
 * Secondo popup della chiusura con prodotti non completi: decide solo cosa dire al cliente.
 * Si può sempre saltare con «Chiudi senza avvisare»; le righe già avvisate non si ripetono.
 */
export function PreparationCloseNoticeDialog({
  title,
  rows,
  busy,
  disabled,
  onBack,
  onSkip,
  onConfirm,
}: {
  title: string;
  rows: PreparationCloseRow[];
  busy: boolean;
  disabled: boolean;
  onBack: () => void;
  onSkip: () => void;
  onConfirm: (notices: PreparationCloseNotice[], message: string) => void;
}) {
  const [choices, setChoices] = useState<Record<string, PreparationCloseChoice>>({});
  const [message, setMessage] = useState("");
  const choiceOf = (row: PreparationCloseRow): PreparationCloseChoice =>
    choices[row.line.id] ?? { notify: true, reason: row.defaultReason, text: "" };
  const update = (row: PreparationCloseRow, patch: Partial<PreparationCloseChoice>) =>
    setChoices((all) => ({ ...all, [row.line.id]: { ...choiceOf(row), ...patch } }));
  const notices = preparationCloseNotices(rows, choices);
  const nothing = notices.length === 0 && !message.trim();
  return (
    <Dialog open onOpenChange={(open) => !open && onBack()}>
      <DialogContent className="flex max-h-[100dvh] flex-col gap-3 overflow-hidden border-2 border-primary p-4 text-foreground sm:max-h-[92dvh] sm:p-6">
        <DialogHeader className="shrink-0 pr-6 text-left">
          <DialogTitle>Cosa dico al cliente?</DialogTitle>
          <DialogDescription className="text-foreground">
            {title}. Un solo avviso nella campanella del cliente, niente email o push.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          <ul className="divide-y-2 divide-border" aria-label="Prodotti da comunicare">
            {rows.map((row) => {
              const choice = choiceOf(row);
              const name = row.line.name ?? "Prodotto";
              return (
                <li key={row.line.id} className="space-y-2 py-3" aria-label={name}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">
                        {name}
                        {row.line.added ? " · Aggiunto" : ""}
                      </p>
                      <p className="break-words text-xs">{row.status}</p>
                    </div>
                    {row.alreadyNotified ? (
                      <span className="shrink-0 rounded-md border border-primary px-2 py-1 text-xs font-semibold">
                        Cliente già avvisato
                      </span>
                    ) : (
                      <label className="flex shrink-0 items-center gap-2 text-xs font-medium">
                        Avvisa il cliente
                        <Switch
                          checked={choice.notify}
                          aria-label={`Avvisa il cliente per ${name}`}
                          onCheckedChange={(notify) => update(row, { notify })}
                        />
                      </label>
                    )}
                  </div>
                  {!row.alreadyNotified && choice.notify && (
                    <>
                      <div
                        role="group"
                        aria-label={`Motivo per ${name}`}
                        className="grid grid-cols-3 gap-1.5"
                      >
                        {PREPARATION_CLOSE_REASONS.map((reason) => {
                          const active = choice.reason === reason.value;
                          return (
                            <Button
                              key={reason.value}
                              type="button"
                              size="sm"
                              variant={active ? "default" : "outline"}
                              aria-pressed={active}
                              className="h-9 min-w-0 whitespace-normal px-1 text-xs leading-3"
                              onClick={() => update(row, { reason: active ? null : reason.value })}
                            >
                              {reason.label}
                            </Button>
                          );
                        })}
                      </div>
                      {choice.reason === "altro" && (
                        <Input
                          aria-label={`Motivo scritto per ${name}`}
                          placeholder="Scrivi il motivo"
                          maxLength={120}
                          value={choice.text}
                          onChange={(e) => update(row, { text: e.target.value })}
                        />
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="space-y-1 border-t-2 border-border pt-3">
            <label htmlFor="prep-close-message" className="block text-sm font-medium">
              Messaggio per il cliente (facoltativo)
            </label>
            <Textarea
              id="prep-close-message"
              className="min-h-14"
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:space-x-0">
          <Button
            variant="outline"
            className="h-auto min-h-11 min-w-0 whitespace-normal"
            disabled={busy || disabled}
            onClick={onSkip}
          >
            Chiudi senza avvisare
          </Button>
          <Button
            className="h-auto min-h-11 min-w-0 whitespace-normal"
            disabled={busy || disabled}
            onClick={() => (nothing ? onSkip() : onConfirm(notices, message.trim()))}
          >
            Chiudi e avvisa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
