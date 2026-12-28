import { useState } from "react";
import { ChevronDown, MapPin, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  parsePreparationQuantity,
  preparationOldestLot,
  preparationOriginMismatch,
  preparationOriginName,
  preparationOriginSummary,
  type PreparationLine,
  type PreparationLot,
  type PreparationOriginCommand,
  type PreparationSupplier,
} from "@/lib/preparation";
import { cn } from "@/lib/utils";

type Entry = {
  key: string;
  lotId: string | null;
  supplierId: string | null;
  supplierName: string | null;
  code: string | null;
  quantity: string;
};
export type PreparationOriginSave = PreparationOriginCommand["lots"];
const fmt = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(n);
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" });
const lotEntry = (lot: PreparationLot): Entry => ({
  key: `lot-${lot.id}`,
  lotId: lot.id,
  supplierId: lot.supplierId,
  supplierName: lot.supplierName,
  code: lot.code,
  quantity: "",
});

/** «Da dove viene»: un pulsante che apre un foglio dal basso. Mai obbligatorio, nessun movimento di magazzino. */
export function PreparationOrigin({
  line,
  prepared,
  unit,
  lots,
  suggested,
  allSuppliers,
  disabled,
  onSave,
}: {
  line: PreparationLine;
  /** Quantità preparata (salvata o appena scritta): serve solo per l'avviso sulla somma. */
  prepared: number | null;
  unit: string;
  lots: PreparationLot[];
  suggested: PreparationSupplier[];
  allSuppliers: PreparationSupplier[];
  disabled: boolean;
  onSave: (lots: PreparationOriginSave) => Promise<boolean>;
}) {
  const saved = line.origins ?? [];
  const oldest = preparationOldestLot(lots);
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [multi, setMulti] = useState(false);
  const [other, setOther] = useState(false);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<PreparationSupplier | null>(null);
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const start = () => {
    const initial: Entry[] = saved.length
      ? saved.map((o, i) => ({
          key: o.lotId ? `lot-${o.lotId}` : `saved-${i}`,
          lotId: o.lotId,
          supplierId: o.supplierId,
          supplierName: o.supplierName,
          code: o.code,
          quantity: o.quantity === null ? "" : String(o.quantity).replace(".", ","),
        }))
      : oldest
        ? [lotEntry(oldest)]
        : [];
    setEntries(initial);
    setMulti(initial.length > 1);
    setOther(lots.length === 0);
    setName("");
    setPicked(null);
    setCode("");
    setOpen(true);
  };
  const pending: Entry | null =
    picked || name.trim() || code.trim()
      ? {
          key: `manual-${picked?.id ?? name.trim()}-${code.trim()}`,
          lotId: null,
          supplierId: picked?.id ?? null,
          supplierName: picked?.name ?? (name.trim() || null),
          code: code.trim() || null,
          quantity: "",
        }
      : null;
  const final = pending ? (multi ? [...entries, pending] : [pending]) : entries;
  const mismatch = multi
    ? preparationOriginMismatch(
        final.map((e) => parsePreparationQuantity(e.quantity)),
        prepared,
      )
    : null;
  const toggleLot = (lot: PreparationLot) => {
    const entry = lotEntry(lot);
    setEntries((list) =>
      !multi
        ? [entry]
        : list.some((e) => e.lotId === lot.id)
          ? list.filter((e) => e.lotId !== lot.id)
          : [...list, entry],
    );
    if (!multi) {
      setName("");
      setPicked(null);
      setCode("");
    }
  };
  const addPending = () => {
    if (!pending) return;
    setEntries((list) => [...list.filter((e) => e.key !== pending.key), pending]);
    setName("");
    setPicked(null);
    setCode("");
  };
  const save = async (list: Entry[]) => {
    setSaving(true);
    try {
      const ok = await onSave(
        list.map((e) => ({
          lotId: e.lotId,
          supplierId: e.lotId ? null : e.supplierId,
          supplierName: e.lotId || e.supplierId ? null : e.supplierName,
          code: e.lotId ? null : e.code,
          quantity: list.length > 1 ? parsePreparationQuantity(e.quantity) : null,
        })),
      );
      if (ok) setOpen(false);
    } finally {
      setSaving(false);
    }
  };
  const query = name.trim().toLowerCase();
  const matches =
    query.length >= 2 && picked?.name !== name
      ? allSuppliers.filter((s) => s.name.toLowerCase().includes(query)).slice(0, 5)
      : [];
  const manual = entries.filter((e) => !e.lotId || !lots.some((l) => l.id === e.lotId));
  const summary = preparationOriginSummary(saved);
  const label =
    summary ??
    (oldest
      ? `Da dove viene · proposto: ${preparationOriginName({ supplierName: oldest.supplierName, code: oldest.code })}`
      : "Da dove viene");
  return (
    <>
      <Button
        variant="outline"
        className="h-11 w-full min-w-0 justify-start border-accent bg-accent px-2 text-accent-foreground shadow-sm hover:border-primary hover:bg-primary hover:text-primary-foreground"
        aria-haspopup="dialog"
        aria-label={summary ? `Da dove viene: ${summary}` : "Da dove viene"}
        disabled={disabled}
        onClick={start}
      >
        <MapPin className="size-4 shrink-0" />
        <span data-testid="prep-origin-label" className="min-w-0 flex-1 truncate text-left">
          {label}
        </span>
        <ChevronDown className="size-4 shrink-0" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="flex max-h-[92dvh] flex-col gap-2 rounded-t-lg border-t-2 border-primary p-3 sm:mx-auto sm:max-w-[420px]"
        >
          <SheetHeader className="shrink-0 space-y-0 pr-8 text-left">
            <SheetTitle>Da dove viene</SheetTitle>
            <SheetDescription className="text-xs text-foreground">
              {lots.length
                ? "Il lotto più vecchio è già scelto: basta confermare."
                : "Nessun lotto disponibile: scegli il fornitore. Senza lotto creiamo noi un codice di riferimento."}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {lots.length > 0 && (
              <div className="space-y-1" role="group" aria-label="Lotti disponibili">
                {lots.map((lot) => {
                  const entry = entries.find((e) => e.lotId === lot.id);
                  return (
                    <div key={lot.id} className="flex items-center gap-2">
                      <Button
                        variant={entry ? "default" : "outline"}
                        aria-pressed={!!entry}
                        className="h-11 min-w-0 flex-1 justify-start px-2 text-left"
                        onClick={() => toggleLot(lot)}
                      >
                        <span className="flex min-w-0 flex-col leading-4">
                          <span className="truncate">
                            {lot.supplierName ?? "Fornitore non indicato"}
                          </span>
                          <span className="truncate text-xs font-normal">
                            entrato {day(lot.enteredAt)} · {lot.code}
                          </span>
                        </span>
                      </Button>
                      {multi && entry && (
                        <Input
                          aria-label={`Quantità da ${lot.code}`}
                          inputMode="decimal"
                          placeholder={unit || "q.tà"}
                          className="h-11 w-20 shrink-0 px-2"
                          value={entry.quantity}
                          onChange={(ev) =>
                            setEntries((list) =>
                              list.map((e) =>
                                e.key === entry.key ? { ...e, quantity: ev.target.value } : e,
                              ),
                            )
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {manual.map((entry) => (
              <div key={entry.key} className="flex items-center gap-2" data-testid="prep-origin-manual">
                <p className="min-w-0 flex-1 truncate rounded-md border border-primary px-2 py-2.5 text-sm">
                  {preparationOriginName(entry)}
                </p>
                {multi && (
                  <Input
                    aria-label={`Quantità da ${preparationOriginName(entry)}`}
                    inputMode="decimal"
                    placeholder={unit || "q.tà"}
                    className="h-11 w-20 shrink-0 px-2"
                    value={entry.quantity}
                    onChange={(ev) =>
                      setEntries((list) =>
                        list.map((e) =>
                          e.key === entry.key ? { ...e, quantity: ev.target.value } : e,
                        ),
                      )
                    }
                  />
                )}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label={`Togli ${preparationOriginName(entry)}`}
                  onClick={() => setEntries((list) => list.filter((e) => e.key !== entry.key))}
                >
                  <X className="size-4" />
                </Button>
              </div>
            ))}
            {(!multi || !other) && (
              <div className="grid grid-cols-2 gap-2">
                {!multi && lots.length > 0 && (
                  <Button variant="outline" className="h-11 min-w-0 px-2" onClick={() => setMulti(true)}>
                    <Plus className="size-4 shrink-0" />
                    <span className="truncate">Aggiungi altro lotto</span>
                  </Button>
                )}
                {!other && (
                  <Button variant="outline" className="h-11 min-w-0 px-2" onClick={() => setOther(true)}>
                    <Plus className="size-4 shrink-0" />
                    <span className="truncate">Altro fornitore</span>
                  </Button>
                )}
              </div>
            )}
            {other && (
              <div className="space-y-2 rounded-md border border-border p-2">
                {suggested.length > 0 && (
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Fornitori del prodotto">
                    {suggested.map((s) => (
                      <Button
                        key={s.id}
                        variant={picked?.id === s.id ? "default" : "outline"}
                        aria-pressed={picked?.id === s.id}
                        className="h-11 min-w-0 px-2"
                        onClick={() => {
                          setPicked(s);
                          setName(s.name);
                        }}
                      >
                        <span className="truncate">{s.name}</span>
                      </Button>
                    ))}
                  </div>
                )}
                <Input
                  aria-label="Cerca un fornitore o scrivi un nome"
                  placeholder="Cerca un fornitore o scrivi un nome"
                  className="h-11"
                  maxLength={80}
                  value={name}
                  onChange={(ev) => {
                    setName(ev.target.value);
                    if (picked && picked.name !== ev.target.value) setPicked(null);
                  }}
                />
                {matches.length > 0 && (
                  <div className="space-y-1" role="group" aria-label="Fornitori trovati">
                    {matches.map((s) => (
                      <Button
                        key={s.id}
                        variant="outline"
                        className="h-10 w-full min-w-0 justify-start px-2"
                        onClick={() => {
                          setPicked(s);
                          setName(s.name);
                        }}
                      >
                        <span className="truncate">{s.name}</span>
                      </Button>
                    ))}
                  </div>
                )}
                {name.trim() && !picked && (
                  <p className="text-xs text-muted-foreground">
                    Nome scritto a mano: non viene aggiunto all'anagrafica fornitori.
                  </p>
                )}
                <div className={cn("grid gap-2", multi && "grid-cols-[minmax(0,1fr)_auto]")}>
                  <Input
                    aria-label="Codice lotto (se manca lo creiamo noi)"
                    placeholder="Codice lotto (se manca lo creiamo noi)"
                    className="h-11"
                    maxLength={40}
                    value={code}
                    onChange={(ev) => setCode(ev.target.value)}
                  />
                  {multi && (
                    <Button variant="secondary" className="h-11" disabled={!pending} onClick={addPending}>
                      Aggiungi
                    </Button>
                  )}
                </div>
              </div>
            )}
            {mismatch && (
              <p role="status" data-testid="prep-origin-mismatch" className="text-sm font-medium">
                Somma {fmt(mismatch.sum)} {unit}, preparato {fmt(mismatch.prepared)} {unit}: puoi
                confermare lo stesso.
              </p>
            )}
          </div>
          <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
            <Button
              variant="outline"
              className="h-11"
              disabled={saving || saved.length === 0}
              onClick={() => save([])}
            >
              Togli
            </Button>
            <Button className="h-11" disabled={saving || final.length === 0} onClick={() => save(final)}>
              Conferma
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
