import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Delete, Lightbulb, Minus, MoreHorizontal, Plus, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  parsePreparationQuantity,
  preparationKeypad,
  preparationFieldMode,
  preparationShortfall,
  preparationWeightSuffices,
  validPreparationAmounts,
  normalizePreparationUnit,
  preparationNet,
  preparationSimulatedReading,
  preparationTareSlots,
  preparationWeighButtons,
  preparationWeighingLabel,
  type PreparationWeighButton,
  type PreparationWeighing,
  type PreparationKey,
  type PreparationLine,
  type PreparationLot,
  type PreparationSupplier,
} from "@/lib/preparation";
import { scaleButtonState, scaleLive, scaleTapOutcome, type ScaleReading } from "@/lib/scales";
import { changeTareCount, summedTares, type TareCounts } from "@/lib/preparation-tares";
import { cn } from "@/lib/utils";
import { PreparationOrigin, type PreparationOriginSave } from "./preparation-origin";

const fmt = (n: number | null) =>
  n === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(n);
const KEYS: PreparationKey[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "back"];
type Mode = "first" | "correct" | "add";
type Action = "confirm" | "correct" | "add" | "finish" | "resume" | "replace" | "note";
const positive = (n: number | null) => n !== null && Number.isFinite(n) && n > 0;
const round = (n: number) => Math.round(n * 10000) / 10000;
const kgLive = (n: number) => new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(n);
const kg = (n: number | null) =>
  n === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format(n);
const typed = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");
const NO_WEIGHING: PreparationWeighing = { tares: [], scales: [], hoppers: [], defaults: {} };
/** Pesata inviata con il salvataggio: lordo e tara totale in kg, più chi ha dato il peso. */
export type PreparationWeighingInput = {
  grossKg: number | null;
  tareKg: number | null;
  containers: number | null;
  tareId: string | null;
  sourceKind: "scale" | "hopper" | null;
  sourceId: string | null;
  sourceEdited: boolean | null;
};

export function PreparationLineDetail({
  line,
  remainingLines = [],
  photoUrl = null,
  fromX,
  locked,
  busy,
  hopperName,
  units,
  weighing = NO_WEIGHING,
  simulated = false,
  readScales,
  isAdmin = false,
  onClose,
  onSave,
  onRestore,
  onRemove,
  onSaveTare,
  onSetDefaultTare,
  lots = [],
  suggestedSuppliers = [],
  allSuppliers = [],
  onSaveOrigin,
}: {
  /** «Da dove viene»: lotti disponibili del prodotto, fornitori proposti e anagrafica. Facoltativi. */
  lots?: PreparationLot[];
  suggestedSuppliers?: PreparationSupplier[];
  allSuppliers?: PreparationSupplier[];
  onSaveOrigin?: (lots: PreparationOriginSave) => Promise<boolean>;
  line: PreparationLine;
  /** Altri articoli ancora da preparare dello stesso ordine, solo da leggere. */
  remainingLines?: PreparationLine[];
  photoUrl?: string | null;
  fromX: boolean;
  locked: boolean;
  busy: boolean;
  hopperName: string | null;
  units: string[];
  onClose: () => void;
  onSave: (
    action: Action,
    quantity: number | null,
    weightKg: number | null,
    unitCode: string | null,
    note: string,
    notify: boolean,
    weighing: PreparationWeighingInput | null,
  ) => void;
  /** Tare, bilance e tramogge attive: aiuti facoltativi. */
  weighing?: PreparationWeighing;
  /** Lettura simulata: solo in anteprima. */
  simulated?: boolean;
  /** Ultima lettura di tutte le bilance vere, con una sola richiesta; se manca o fallisce il tastierino resta com'è. */
  readScales?: () => Promise<Record<string, ScaleReading | null>>;
  isAdmin?: boolean;
  /** «Salva con un nome»: restituisce l'id della tara creata. */
  onSaveTare?: (name: string, weightKg: number) => Promise<string | null>;
  onSetDefaultTare?: (tareId: string | null) => void;
  onRestore: () => void;
  /** Solo per gli articoli aggiunti dal fornitore. */
  onRemove?: () => void;
}) {
  const filled = line.state === "confirmed";
  const [mode, setMode] = useState<Mode | null>(filled ? null : "first");
  const [stage, setStage] = useState<"entry" | "short">(fromX ? "short" : "entry");
  const [outcome, setOutcome] = useState<"finish" | "resume" | "replace" | null>(null);
  const [quantity, setQuantity] = useState("");
  const [weight, setWeight] = useState("");
  const [field, setField] = useState<"quantity" | "weight">(preparationWeightSuffices(line.orderUnit === undefined ? line.unit : line.orderUnit, line.priceUnit) ? "weight" : "quantity");
  // Foglio dal basso aperto: una scelta e si richiude, mai tutto impilato sopra il tastierino.
  const [sheet, setSheet] = useState<"tare" | "note" | null>(null);
  const [accum, setAccum] = useState({ q: 0, w: 0, g: 0, t: 0, any: false });
  const defaultTareId = line.sellerProductId
    ? (weighing.defaults[line.sellerProductId] ?? null)
    : null;
  // Tara: «none» = già tarata in bilancia, «other» = scritta a mano, altrimenti l'id di una tara salvata.
  const [tareChoice, setTareChoice] = useState<string>(
    !filled && defaultTareId && weighing.tares.some((t) => t.id === defaultTareId)
      ? defaultTareId
      : "none",
  );
  const [otherTare, setOtherTare] = useState("");
  const [tareName, setTareName] = useState("");
  const [savingTare, setSavingTare] = useState(false);
  const [tareCounts, setTareCounts] = useState<TareCounts>(() => defaultTareId && !filled && weighing.tares.some((t) => t.id === defaultTareId) ? { [defaultTareId]: 1 } : {});
  const [manualWeight, setManualWeight] = useState(0);
  const containers = tareCounts[tareChoice] ?? 0;
  const setContainers = (update: number | ((n: number) => number)) => setTareCounts((counts) => changeTareCount(counts, tareChoice, (typeof update === "function" ? update(counts[tareChoice] ?? 0) : update) - (counts[tareChoice] ?? 0)));
  const resetTares = () => {
    setTareCounts({});
    setManualWeight(0);
    setOtherTare("");
    setTareChoice("none");
  };
  const [source, setSource] = useState<(PreparationWeighButton & { value: string }) | null>(null);
  // Bilancia toccata mentre era in movimento: si aspetta che si fermi, al massimo 5 secondi.
  const [waiting, setWaiting] = useState<{ button: PreparationWeighButton; since: number } | null>(null);
  // Motivo per cui l'ultimo tocco non ha preso il peso (il numero non cambia).
  const [refused, setRefused] = useState<{ id: string; reason: string; label: string } | null>(null);
  // La bilancia ha mandato già il netto: la tara non si toglie due volte.
  const [, setScaleTared] = useState(false);
  // Tara scelta dal foglio «Altre…»: prende il secondo posto nella colonna.
  const [pinnedTare, setPinnedTare] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const [note, setNote] = useState(line.preparerNote ?? "");
  const [notify, setNotify] = useState(true);
  const orderUnit = line.orderUnit === undefined ? line.unit : line.orderUnit;
  const [chosenUnit, setChosenUnit] = useState(line.unit ?? "");
  const unit = orderUnit?.trim() || chosenUnit;
  const kind = preparationFieldMode(unit, line.priceUnit);
  const weightSuffices = preparationWeightSuffices(unit, line.priceUnit);
  const saleUnit = line.priceUnit?.trim() || unit;
  const entryUnit = kind === "sale-unit" ? saleUnit : unit;
  const unitFactor = normalizePreparationUnit(unit) === "g" ? 1000 : 1;
  // Tara e letture valgono solo quando si pesa.
  const weighable = kind === "weight" || kind === "count-weight";
  const rawQ = parsePreparationQuantity(quantity);
  const rawW = parsePreparationQuantity(weight);
  const tareSummary = summedTares(weighable ? tareCounts : {}, { ...Object.fromEntries(weighing.tares.map((t) => [t.id, t.weightKg])), other: manualWeight });
  const grossEntered = !weighable
    ? null
    : kind === "weight"
      ? rawQ === null
        ? null
        : rawQ / unitFactor
      : rawW;
  const net = preparationNet(grossEntered, tareSummary.totalKg, 1);
  const netOk = grossEntered === null || net.valid;
  const enteredQ = kind === "weight" && rawQ !== null ? round((net.netKg ?? 0) * unitFactor) : rawQ;
  const enteredW = kind === "count-weight" && rawW !== null ? net.netKg : rawW;
  const weightValue = kind === "weight" ? quantity : weight;
  const usesWeighing = accum.any || net.tareKg > 0 || source !== null;
  const deltaG = usesWeighing && grossEntered !== null ? round(accum.g + grossEntered) : null;
  const deltaT = round(accum.t + (grossEntered === null ? 0 : net.tareKg));
  const buttons = weighable
    ? preparationWeighButtons({
        scales: weighing.scales,
        hoppers: weighing.hoppers,
        productId: line.sellerProductId,
        simulated,
      }).filter((button) => button.kind !== "scale" || button.live)
    : [];
  // Peso in diretta: una richiesta al secondo per tutte le bilance, solo mentre il popup è aperto e ci sono bilance vere.
  const hasLive = buttons.some((b) => b.live) && Boolean(readScales);
  const scalesQuery = useQuery<Record<string, ScaleReading | null>>({
    queryKey: ["preparation-scale-readings"],
    queryFn: () => (readScales ? readScales() : Promise.resolve({})),
    enabled: hasLive && !locked,
    refetchInterval: 1000,
    refetchIntervalInBackground: false,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  // Una lettura fallita o rimasta vecchia non resta mai «buona»: l'età cresce anche se le risposte smettono di arrivare.
  const liveReading = (scaleId: string): ScaleReading | null => {
    const r = scalesQuery.isError ? null : (scalesQuery.data?.[scaleId] ?? null);
    if (!r) return null;
    return { ...r, ageSeconds: r.ageSeconds + Math.max(0, (Date.now() - scalesQuery.dataUpdatedAt) / 1000) };
  };
  useEffect(() => {
    if (!hasLive) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [hasLive]);
  // Bilancia in movimento dopo il tocco: appena si ferma si prende il peso; dopo 5 secondi si rinuncia e il numero non cambia.
  useEffect(() => {
    if (!waiting) return;
    const reading = liveReading(waiting.button.id);
    const outcome = scaleTapOutcome(scaleLive(reading), Date.now() - waiting.since);
    if (outcome.kind === "use" && reading) takeLiveReading(waiting.button, reading);
    else if (outcome.kind === "refuse") {
      setWaiting(null);
      setRefused({ id: waiting.button.id, reason: outcome.reason, label: scaleLive(reading).label });
    }
  });
  const deltaQ = enteredQ === null ? null : round(accum.q + enteredQ);
  const deltaW =
    kind === "weight"
      ? deltaQ === null
        ? null
        : deltaQ / unitFactor
      : enteredW === null && !accum.w
        ? null
        : round(accum.w + (enteredW ?? 0));
  const totalQ =
    deltaQ === null
      ? fromX
        ? line.prepared
        : null
      : round((mode === "add" ? (line.prepared ?? 0) : 0) + deltaQ);
  const totalW =
    deltaW === null
      ? fromX
        ? line.weight
        : null
      : round((mode === "add" ? (line.weight ?? 0) : 0) + deltaW);
  const missing = weightSuffices && positive(totalW) ? null : preparationShortfall(line.requested, totalQ, kind);
  const valid = validPreparationAmounts(unit, line.priceUnit, deltaQ, deltaW, netOk);
  /** Solo la schermata di inserimento: qui «Conferma» scende sotto la nota. */
  const inEntry =
    !locked &&
    stage === "entry" &&
    mode !== null &&
    line.state !== "missing" &&
    line.outcome !== "finished";
  const press = (key: PreparationKey) =>
    field === "quantity"
      ? setQuantity((v) => preparationKeypad(v, key))
      : setWeight((v) => preparationKeypad(v, key));
  const submit = (action: Action) => {
    const ordinary = action === "confirm" || action === "correct" || action === "add";
    // Esito senza un nuovo dato: la quantità già salvata resta com'è, con la sua pesata.
    const untouched = !ordinary && deltaQ === null && deltaW === null;
    const sumPrevious = !ordinary && mode === "add";
    const grossKg =
      deltaG === null
        ? null
        : round(deltaG + (sumPrevious ? (line.weighing?.grossKg ?? line.weight ?? 0) : 0));
    onSave(
      action,
      ordinary ? deltaQ : untouched ? null : totalQ,
      ordinary ? deltaW : untouched ? null : totalW,
      orderUnit?.trim() ? null : unit || null,
      note,
      action === "finish" && notify,
      grossKg === null || untouched
        ? null
        : {
            grossKg,
            tareKg: round(deltaT + (sumPrevious ? (line.weighing?.tareKg ?? 0) : 0)),
            containers: Math.max(1, tareSummary.containers),
            tareId: tareSummary.tareId,
            sourceKind: source?.kind ?? null,
            sourceId: source?.id ?? null,
            sourceEdited: source ? weightValue !== source.value : null,
          },
    );
  };
  const applyReading = (button: PreparationWeighButton, readingKg: number) => {
    const value = typed(kind === "weight" ? readingKg * unitFactor : readingKg);
    if (kind === "weight") setQuantity(value);
    else {
      setWeight(value);
      setField("weight");
    }
    setSource({ ...button, value });
    setWaiting(null);
    setRefused(null);
  };
  // Bilancia vera: «lordo» entra come lordo e la tara si toglie; «netto» vale «Già tarata», mai tara tolta due volte.
  const takeLiveReading = (button: PreparationWeighButton, reading: ScaleReading) => {
    if (reading.weightKg === null) return;
    if (reading.kind === "netto") {
      resetTares();
    }
    setScaleTared(reading.kind === "netto");
    applyReading(button, reading.weightKg);
  };
  // Un tocco prende il peso, senza fogli. Non conferma mai la riga.
  const readFrom = (button: PreparationWeighButton) => {
    if (!button.live) {
      const baseKg =
        kind === "weight" && line.requested !== null ? line.requested / unitFactor : null;
      setScaleTared(false);
      applyReading(button, preparationSimulatedReading(baseKg, net.tareKg, Math.random()));
      return;
    }
    const reading = liveReading(button.id);
    const outcome = scaleTapOutcome(scaleLive(reading), null);
    if (outcome.kind === "use" && reading) takeLiveReading(button, reading);
    else if (outcome.kind === "wait") {
      setRefused(null);
      setWaiting({ button, since: Date.now() });
    } else if (outcome.kind === "refuse") {
      setWaiting(null);
      setRefused({ id: button.id, reason: outcome.reason, label: scaleLive(reading).label });
    }
  };
  const tareSlots = preparationTareSlots(weighing.tares, defaultTareId, pinnedTare);
  const visibleTares = [...tareSlots, ...weighing.tares.filter((tare) => !tareSlots.some((slot) => slot.id === tare.id))];
  // Ogni tocco aggiunge solo il tipo scelto, senza sostituire le altre tare.
  const tapTare = (id: string) => {
    setScaleTared(false);
    setTareChoice(id);
    setTareCounts((counts) => changeTareCount(counts, id, 1));
  };
  const pickTare = (id: string) => {
    tapTare(id);
    setPinnedTare(id);
  };
  const sheetClass =
    "max-h-[88dvh] space-y-3 overflow-y-auto rounded-t-lg border-t-2 border-primary p-4 sm:mx-auto sm:max-w-[420px]";
  const saveTare = async () => {
    const weightKg = parsePreparationQuantity(otherTare);
    if (!onSaveTare || !tareName.trim() || !positive(weightKg) || weightKg === null) return;
    setSavingTare(true);
    try {
      const id = await onSaveTare(tareName.trim(), weightKg);
      if (id) {
        setTareCounts((counts) => { const next = { ...counts }; delete next["other"]; return next; });
        pickTare(id);
        setTareName("");
        setSheet(null);
      }
    } finally {
      setSavingTare(false);
    }
  };
  const confirm = () => {
    if (!valid || !mode) return;
    if (missing !== null && missing > 0) {
      setOutcome(null);
      setStage("short");
    } else submit(mode === "first" ? "confirm" : mode);
  };
  const addMore = () => {
    // Somma dichiarata anche prima del primo salvataggio: mai perdere la pesata precedente.
    if (fromX && deltaQ === null) setMode("add");
    else
      setAccum({
        q: deltaQ ?? 0,
        w: kind === "count-weight" ? (deltaW ?? 0) : 0,
        g: round(accum.g + (grossEntered ?? 0)),
        t: deltaT,
        any: usesWeighing,
      });
    setQuantity("");
    setWeight("");
    setSource(null);
    setOutcome(null);
    setStage("entry");
    if (mode === null && !fromX) setMode(filled ? "correct" : "first");
  };
  // «Da dove viene»: salvato a parte, prima o dopo la pesata; mai necessario per confermare.
  const originButton = onSaveOrigin && !locked && (
    <PreparationOrigin
      line={line}
      prepared={totalQ ?? line.prepared}
      unit={entryUnit}
      lots={lots}
      suggested={suggestedSuppliers}
      allSuppliers={allSuppliers}
      disabled={busy}
      onSave={onSaveOrigin}
    />
  );
  const fieldClass = (active: boolean) =>
    cn(
      "min-w-0 rounded-sm px-2 py-1 text-left",
      active ? "bg-primary/10 ring-2 ring-primary" : "bg-transparent",
    );
  const showTareRail = inEntry && weighable;
  const otherLines = remainingLines.filter((item) => item.id !== line.id);
  const tareRail = showTareRail && (
    <div className="flex max-h-[calc(100dvh_-_12px)] w-[88px] shrink-0 flex-col-reverse gap-1 self-end overflow-y-auto sm:w-[104px]" role="group" aria-label="Tara" data-testid="prep-tare-col">
      <Button
        variant={tareSummary.containers === 0 ? "default" : "outline"}
        aria-label="Peso netto"
        title="Peso netto"
        aria-pressed={tareSummary.containers === 0}
        className={cn("h-auto min-h-11 min-w-0 shrink-0 whitespace-normal px-2 text-xs leading-tight", tareSummary.containers > 0 && "bg-card")}
        onClick={() => {
          resetTares();
          setScaleTared(false);
        }}
      >
        Peso netto
      </Button>
      {visibleTares.map((t) => (
        <div key={t.id} className="flex shrink-0 flex-col gap-0.5">
        <Button
          variant={(tareCounts[t.id] ?? 0) > 0 ? "default" : "outline"}
          aria-pressed={(tareCounts[t.id] ?? 0) > 0}
          className={cn("h-auto min-h-11 min-w-0 shrink-0 flex-col gap-0 whitespace-normal px-2 text-xs leading-tight", !(tareCounts[t.id] ?? 0) && "bg-card")}
          aria-label={`${t.name} ${kg(t.weightKg)} kg`}
          title={t.name}
          onClick={() => tapTare(t.id)}
        >
          <span className="max-w-full break-words whitespace-normal font-semibold">{t.name}</span>
          <span className="max-w-full truncate text-[11px] font-normal">
            {kg(t.weightKg)} kg{(tareCounts[t.id] ?? 0) > 0 ? ` ×${tareCounts[t.id]}` : ""}
          </span>
        </Button>
        {(tareCounts[t.id] ?? 0) > 0 && <Button variant="outline" className="h-8 bg-card" aria-label={`Togli una tara ${t.name}`} onClick={() => setTareCounts((counts) => changeTareCount(counts, t.id, -1))}><Minus className="size-4" /></Button>}
        </div>
      ))}
      <Button
        variant={(tareCounts["other"] ?? 0) > 0 ? "default" : "outline"}
        aria-label="Tara manuale"
        aria-pressed={(tareCounts["other"] ?? 0) > 0}
        className={cn("h-auto min-h-11 min-w-0 shrink-0 flex-col gap-0 whitespace-normal px-2 text-xs leading-tight", !(tareCounts["other"] ?? 0) && "bg-card")}
        onClick={() => {
          setScaleTared(false);
          setTareChoice("other");
          setSheet("tare");
        }}
      >
        <span>Tara manuale</span>
        {(tareCounts["other"] ?? 0) > 0 && <span>{kg(manualWeight)} kg ×{tareCounts["other"]}</span>}
      </Button>
      {(tareCounts["other"] ?? 0) > 0 && <Button variant="outline" className="h-8 shrink-0 bg-card" aria-label="Togli una tara manuale" onClick={() => setTareCounts((counts) => changeTareCount(counts, "other", -1))}><Minus className="size-4" /></Button>}
      <Button variant="outline" className="h-auto min-h-11 shrink-0 whitespace-normal bg-card px-2 text-xs" onClick={resetTares}>Azzera tare</Button>
      {isAdmin && (
        <Button asChild variant="outline" className="h-11 shrink-0 bg-card" aria-label="Aggiungi tara">
          <Link to="/impostazioni/tare"><Plus className="size-5" /></Link>
        </Button>
      )}
    </div>
  );
  const showScaleRail = inEntry && weighable && (buttons.length > 0 || isAdmin);
  const scaleRail = showScaleRail && (
    <div
      role="group"
      aria-label="Bilance"
      className="flex max-h-[calc(100dvh_-_12px)] w-20 shrink-0 flex-col gap-1 overflow-y-auto sm:w-[104px]"
    >
      {buttons.map((b) => {
        const live = b.live ? scaleLive(liveReading(b.id)) : null;
        const used = source?.kind === b.kind && source.id === b.id;
        const state = !live
          ? "simulata"
          : waiting?.button.id === b.id
            ? "Attendo che si fermi…"
            : refused?.id === b.id && refused.label === live.label
              ? refused.reason
              : scalesQuery.isPending
                ? "Lettura…"
                : scaleButtonState(live);
        const weightText = live ? (live.weightKg === null ? "—" : `${kgLive(live.weightKg)} kg`) : null;
        return (
          <Button
            key={`${b.kind}-${b.id}`}
            variant={used ? "default" : b.preferred ? "secondary" : "outline"}
            aria-pressed={used}
            aria-label={`${b.name}: ${weightText ? `${weightText}, ` : ""}${state}`}
            data-testid={`prep-scale-${b.name}`}
            className={cn("h-auto min-h-11 min-w-0 gap-1.5 px-1.5 py-1", !used && "bg-card", b.preferred && "border-2 border-primary")}
            onClick={() => readFrom(b)}
          >
            {b.kind === "scale" ? <Scale className="size-4 shrink-0 max-sm:hidden" /> : <Lightbulb className="size-4 shrink-0 max-sm:hidden" />}
            <span className="flex min-w-0 flex-1 flex-col text-left leading-tight">
              <span data-testid={used ? "prep-source" : undefined} className="truncate text-xs font-semibold">
                {b.name}
                {used && source && weightValue !== source.value ? " · corretto a mano" : ""}
              </span>
              {weightText && <span data-testid="prep-scale-weight" className="truncate text-sm font-bold tabular-nums">{weightText}</span>}
              <span data-testid="prep-scale-state" className="truncate text-[11px] font-normal">{live ? state : "sim."}</span>
            </span>
          </Button>
        );
      })}
      {isAdmin && (
        <Button asChild variant="outline" className="h-11 bg-card" aria-label="Aggiungi bilancia">
          <Link to="/impostazioni/bilance"><Plus className="size-5" /></Link>
        </Button>
      )}
    </div>
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "flex max-h-[calc(100dvh_-_12px)] w-[calc(100%_-_12px)] flex-col items-stretch gap-2 overflow-y-auto border-0 bg-transparent p-0 shadow-none max-sm:top-auto max-sm:bottom-1.5 max-sm:max-w-none max-sm:translate-y-0",
          showScaleRail ? "[&>button]:right-32 max-sm:[&>button]:right-[104px]" : "",
          showTareRail && showScaleRail ? "sm:max-w-[644px]" : showTareRail || showScaleRail ? "sm:max-w-[532px]" : "sm:max-w-[420px]",
        )}
        onKeyDown={(event) => {
          if (
            locked ||
            !mode ||
            stage !== "entry" ||
            sheet !== null ||
            event.target instanceof HTMLInputElement ||
            event.target instanceof HTMLTextAreaElement
          )
            return;
          if (/^[0-9]$/.test(event.key)) press(event.key as PreparationKey);
          else if (event.key === "," || event.key === ".") press(",");
          else if (event.key === "Backspace") press("back");
          else return;
          event.preventDefault();
        }}
      >
        <div className={cn("flex min-h-0 shrink-0 items-start gap-2", otherLines.length > 0 && "[&>div]:max-h-[calc(100dvh_-_200px)]")}>
        {tareRail}
        <div data-testid="preparation-weight-window" className="flex max-h-[calc(100dvh_-_12px)] min-w-0 flex-1 flex-col gap-2 overflow-hidden rounded-lg border-2 border-primary bg-background p-3 max-sm:p-2">
        <DialogHeader className="shrink-0 space-y-1 pr-8 text-left">
          {photoUrl && <img src={photoUrl} alt={line.name ?? "Prodotto"} width={72} height={72} fetchPriority="high" className="size-16 rounded-md object-cover" />}
          <DialogTitle className="break-words text-2xl font-bold leading-tight">{line.name ?? "Prodotto"}</DialogTitle>
          <DialogDescription className="text-xs text-foreground">
            {line.added ? "Aggiunto dal fornitore" : "Ordinato"}:{" "}
            <strong>
              {fmt(line.requested)} {orderUnit || "· U.M. non indicata"}
            </strong>{" "}
            · Venduto: <strong>{saleUnit || "—"}</strong>
            {filled && (
              <>
                {" "}
                · Preparato:{" "}
                <strong>
                  {line.prepared === null && weightSuffices ? `${fmt(line.weight)} kg` : `${fmt(line.prepared)} ${line.unit ?? ""}`}
                </strong>
              </>
            )}
            {filled && line.weighing?.grossKg != null && (
              <span data-testid="prep-saved-weighing" className="block text-xs">
                {preparationWeighingLabel(line.weighing, line.weight)}
                {line.weighing.sourceName
                  ? ` · letto da ${line.weighing.sourceName}${line.weighing.sourceEdited ? ", poi corretto" : ""}`
                  : ""}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {line.notes && (
            <p className="border-l-2 border-primary pl-2 text-xs">Nota del cliente: {line.notes}</p>
          )}
          {!locked && !inEntry && line.added && onRemove && stage === "entry" && (
            <Button variant="outline" size="sm" disabled={busy} onClick={onRemove}>
              Togli articolo aggiunto
            </Button>
          )}
          {locked ? (
            <p role="status" className="text-sm">
              Sola consultazione: può modificare solo chi ha preso l'ordine, finché non è pronto o
              scaricato da Danea.
            </p>
          ) : stage === "short" ? (
            <div className="space-y-2">
              <p className="font-semibold">
                {fromX && deltaQ === null
                  ? "Esito preparazione"
                  : `Mancano ${fmt(missing)} ${unit}`}
              </p>
              {totalQ !== null && (
                <p className="text-sm">
                  Preparati {fmt(totalQ)} {entryUnit}
                  {totalW !== null && kind === "count-weight" ? ` · Peso ${fmt(totalW)} kg` : ""}.
                  Questa quantità sarà conservata.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {!fromX && (
                  <Button
                    className="h-auto min-h-12 min-w-0 whitespace-normal"
                    variant="outline"
                    disabled={busy}
                    onClick={addMore}
                  >
                    Aggiungo altro
                  </Button>
                )}
                <Button
                  className="h-auto min-h-12 min-w-0 whitespace-normal"
                  variant={outcome === "finish" ? "default" : "outline"}
                  aria-pressed={outcome === "finish"}
                  disabled={busy}
                  onClick={() => setOutcome("finish")}
                >
                  È finito
                </Button>
                <Button
                  className="h-auto min-h-12 min-w-0 whitespace-normal"
                  variant={outcome === "resume" ? "default" : "outline"}
                  aria-pressed={outcome === "resume"}
                  disabled={busy}
                  onClick={() => setOutcome("resume")}
                >
                  Riprendo tra poco
                </Button>
                <Button
                  className="h-auto min-h-12 min-w-0 whitespace-normal"
                  variant={outcome === "replace" ? "default" : "outline"}
                  aria-pressed={outcome === "replace"}
                  disabled={busy}
                  onClick={() => setOutcome("replace")}
                >
                  Lo cambio con un altro prodotto
                </Button>
              </div>
              {outcome === "finish" && (
                <div className="space-y-1">
                  <label
                    className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"
                    htmlFor="prep-notify"
                  >
                    <Checkbox
                      id="prep-notify"
                      checked={notify}
                      disabled={busy}
                      onCheckedChange={(checked) => setNotify(checked === true)}
                    />
                    Avvisa il cliente
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {totalQ === null
                      ? "Non disponibile."
                      : `Quantità preparata: ${fmt(totalQ)} ${entryUnit}.`}{" "}
                    {notify
                      ? "Solo nella campanella, niente email o push."
                      : "Nessun avviso al cliente."}
                  </p>
                </div>
              )}
            </div>
          ) : line.state === "missing" || line.outcome === "finished" ? (
            <div className="space-y-3">
              <p>
                {line.state === "missing"
                  ? "Non disponibile"
                  : `Non ne ho altro · dati ${fmt(line.prepared)} ${line.unit}`}
              </p>
              <Button className="w-full" disabled={busy} onClick={onRestore}>
                Annulla «Non disponibile»
              </Button>
            </div>
          ) : mode === null ? (
            <div className="space-y-2">
              {originButton}
              <p className="font-medium">Vuoi modificare il dato inserito prima?</p>
              <Button className="w-full" onClick={() => setMode("correct")}>
                Correggi il dato
              </Button>
              <Button className="w-full" variant="secondary" onClick={() => setMode("add")}>
                Aggiungi quantità
              </Button>
              <Button className="w-full" variant="outline" onClick={onClose}>
                No, lascia com'è
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {line.requested === null && <p className="text-xs">Quantità ordinata non indicata</p>}
              {!unit && (
                <p className="text-xs">
                  Unità non indicata: puoi salvare, la card resta «Parziale».
                </p>
              )}
              {!orderUnit && (
                <div>
                  <label htmlFor="prep-unit" className="text-sm">
                    Unità di misura
                  </label>
                  <Input
                    id="prep-unit"
                    value={chosenUnit}
                    onChange={(e) => setChosenUnit(e.target.value)}
                    placeholder="Scrivi o scegli l'unità"
                  />
                  <div className="flex flex-wrap gap-1">
                    {units.map((code) => (
                      <Button
                        key={code}
                        size="sm"
                        variant="outline"
                        onClick={() => setChosenUnit(code)}
                      >
                        {code}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {hopperName && (
                <p className="flex gap-2 rounded-md bg-primary/10 px-2 py-1 text-xs">
                  <Lightbulb className="size-4 shrink-0" />
                  Tramoggia {hopperName} accesa sulla tua postazione: pesa lì e scrivi qui la
                  quantità.
                </p>
              )}
              {mode === "add" || accum.q > 0 ? (
                <p className="text-xs">
                  Aggiungi alla quantità precedente: totale {fmt(totalQ)} {entryUnit}
                </p>
              ) : mode === "correct" ? (
                <p className="text-xs">
                  Nuovo dato: sostituisce {fmt(line.prepared)} {line.unit}
                </p>
              ) : null}
              <div className="space-y-1 rounded-md border-2 border-primary p-1">
                <div className={cn("grid gap-1", kind === "count-weight" && "grid-cols-2")}>
                  {weightSuffices ? (
                    <div data-testid="prep-ordered" className="min-w-0 rounded-sm bg-primary/15 px-2 py-1 text-primary">
                      <span className="block text-xs font-semibold">Ordinato ({orderUnit || "—"})</span>
                      <span className="block break-words text-3xl font-bold leading-9">{fmt(line.requested)} <span className="text-base">{orderUnit || ""}</span></span>
                    </div>
                  ) : (
                  <button
                    type="button"
                    aria-label={`Quantità in ${entryUnit}`}
                    aria-pressed={field === "quantity"}
                    onClick={() => setField("quantity")}
                    className={fieldClass(field === "quantity" && kind === "count-weight")}
                  >
                    <span className="block truncate text-xs">
                      {kind === "weight"
                        ? net.tareKg > 0
                          ? "Peso lordo"
                          : "Peso"
                        : kind === "count-weight"
                          ? weightSuffices ? "Quantità facoltativa" : "Pezzi preparati"
                          : "Quanti dati"}{" "}
                      ({entryUnit || "—"})
                    </span>
                    <span
                      data-testid="prep-quantity"
                      className="block truncate text-3xl font-semibold leading-9"
                    >
                      {quantity || "0"}
                    </span>
                  </button>
                  )}
                  {kind === "count-weight" && (
                    <button
                      type="button"
                      aria-label="Peso in kg"
                      aria-pressed={field === "weight"}
                      onClick={() => setField("weight")}
                      className={fieldClass(field === "weight")}
                    >
                      <span className="block truncate text-xs">
                        {net.tareKg > 0 ? "Peso lordo totale (kg)" : "Peso totale (kg)"}
                      </span>
                      <span
                        data-testid="prep-weight"
                        className="block truncate text-3xl font-semibold leading-9"
                      >
                        {weight || "0"}
                      </span>
                    </button>
                  )}
                </div>
                {weighable &&
                  (netOk ? (
                    <p data-testid="prep-net" className="break-words px-2 text-[11px] leading-4">
                      Lordo {kg(grossEntered)} · Tara {kg(net.tareKg)} · Netto{" "}
                      {kg(grossEntered === null ? null : net.netKg)} kg
                    </p>
                  ) : (
                    <p
                      role="alert"
                      data-testid="prep-net"
                      className="px-2 text-[11px] font-semibold leading-4 text-destructive"
                    >
                      Lordo {kg(grossEntered)} · Tara {kg(net.tareKg)} · Netto zero o negativo:
                      controlla lordo e tara.
                    </p>
                  ))}
                {weightSuffices && (
                  <p className="break-words px-2 text-[11px] leading-4">Il peso netto basta per confermare; pezzi o casse sono facoltativi.</p>
                )}
                {kind === "count-weight" && totalW === null && (
                  <p className="break-words px-2 text-[11px] leading-4">
                    Senza peso puoi salvare: la card resta «Parziale».
                  </p>
                )}
              </div>
              {weighable && tareSummary.containers > 0 && <p data-testid="prep-tare-summary" className="text-xs break-words">
                {weighing.tares.filter((t) => (tareCounts[t.id] ?? 0) > 0).map((t) => `${t.name} ×${tareCounts[t.id]}`).concat((tareCounts["other"] ?? 0) > 0 ? [`Tara manuale ×${tareCounts["other"]}`] : []).join(" · ")} · Totale {kg(tareSummary.totalKg)} kg
              </p>}
              {originButton}
              <div className="grid gap-1">
                <div className="grid grid-cols-3 content-start gap-1" role="group" aria-label="Tastierino">
                  {KEYS.map((key) => (
                    <Button
                      key={key}
                      variant="outline"
                      className="h-14 text-3xl font-semibold"
                      aria-label={key === "back" ? "Cancella" : key === "," ? "Virgola" : key}
                      onClick={() => press(key)}
                    >
                      {key === "back" ? <Delete className="size-5" /> : key}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {!locked && !inEntry && (
            <div className="space-y-1">
              <label className="block text-xs" htmlFor="prep-note">
                Nota del preparatore (interna)
              </label>
              <Textarea
                id="prep-note"
                className="min-h-12"
                maxLength={2000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              {(mode === null || line.state === "missing" || line.outcome === "finished") &&
                stage === "entry" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => onSave("note", null, null, null, note, false, null)}
                  >
                    Salva nota
                  </Button>
                )}
            </div>
          )}
        </div>
        {!locked && stage === "short" && (
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <Button variant="outline" className="h-11" disabled={busy} onClick={onClose}>
              Annulla
            </Button>
            <Button
              className="h-11"
              disabled={busy || outcome === null}
              onClick={() => outcome && submit(outcome)}
            >
              Conferma esito
            </Button>
          </div>
        )}
        {inEntry && (
          <div className="grid shrink-0 grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1.5fr)] gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="relative size-11"
                  aria-label={note.trim() ? "Altre azioni · nota presente" : "Altre azioni"}
                >
                  <MoreHorizontal className="size-5" />
                  {note.trim() && (
                    <span
                      data-testid="prep-note-dot"
                      aria-hidden
                      className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary"
                    />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-60">
                <DropdownMenuItem
                  className="min-h-11 text-base"
                  disabled={busy}
                  onSelect={() => {
                    setOutcome("finish");
                    setStage("short");
                  }}
                >
                  Non disponibile
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-11 text-base"
                  disabled={busy}
                  onSelect={() => {
                    setOutcome("finish");
                    setStage("short");
                  }}
                >
                  Non ne ho altro
                </DropdownMenuItem>
                {weighable && (
                  <DropdownMenuItem className="min-h-11 text-base" onSelect={() => setSheet("tare")}>
                    Tara manuale
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="min-h-11 text-base" onSelect={() => setSheet("note")}>
                  Nota del preparatore{note.trim() ? " · scritta" : ""}
                </DropdownMenuItem>
                {line.added && onRemove && (
                  <DropdownMenuItem
                    className="min-h-11 text-base"
                    disabled={busy}
                    onSelect={onRemove}
                  >
                    Togli articolo aggiunto
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" className="h-11" onClick={onClose}>
              Annulla
            </Button>
            <Button className="h-11" disabled={busy || !valid} onClick={confirm}>
              Conferma
            </Button>
          </div>
        )}
        <Sheet open={sheet === "tare"} onOpenChange={(open) => !open && setSheet(null)}>
          <SheetContent side="bottom" className={sheetClass}>
            <SheetHeader className="space-y-1 pr-8 text-left">
              <SheetTitle>Tara</SheetTitle>
              <SheetDescription className="text-xs text-foreground">
                Scegli il contenitore: il netto si calcola da solo.
              </SheetDescription>
            </SheetHeader>
            <Button
              className="h-12 w-full"
              variant={tareSummary.containers === 0 ? "default" : "outline"}
              aria-pressed={tareSummary.containers === 0}
              onClick={() => {
                resetTares();
                setSheet(null);
              }}
            >
              Già tarata in bilancia
            </Button>
            {weighing.tares.length > 0 && (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tare salvate">
                {weighing.tares.map((t) => (
                  <Button
                    key={t.id}
                    className="h-auto min-h-12 min-w-0 flex-col gap-0 whitespace-normal px-2 py-1"
                    variant={(tareCounts[t.id] ?? 0) > 0 ? "default" : "outline"}
                    aria-pressed={(tareCounts[t.id] ?? 0) > 0}
                    onClick={() => {
                      pickTare(t.id);
                      setSheet(null);
                    }}
                  >
                    <span className="max-w-full truncate">{t.name}</span>
                    <span className="text-xs font-normal">
                      {kg(t.weightKg)} kg{t.id === defaultTareId ? " · abituale" : ""}
                    </span>
                  </Button>
                ))}
              </div>
            )}
            <Button
              className="h-11 w-full"
              variant={(tareCounts["other"] ?? 0) > 0 ? "default" : "outline"}
              aria-pressed={(tareCounts["other"] ?? 0) > 0}
              onClick={() => {
                setScaleTared(false);
                setTareChoice("other");
              }}
            >
              Altra tara…
            </Button>
            {tareChoice === "other" && (
              <div className="space-y-2 rounded-md border border-primary/40 p-2">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <Input
                    aria-label="Altra tara in kg"
                    placeholder="Peso in kg, es. 0,35"
                    inputMode="decimal"
                    className="h-11"
                    value={otherTare}
                    onChange={(e) => {
                      const value = e.target.value.replace(".", ",");
                      if (/^\d{0,4}(,\d{0,3})?$/.test(value)) setOtherTare(value);
                    }}
                  />
                  <Button
                    className="h-11"
                    disabled={!positive(parsePreparationQuantity(otherTare))}
                    onClick={() => {
                      setManualWeight(parsePreparationQuantity(otherTare) ?? 0);
                      setTareCounts((counts) => ({ ...counts, other: counts["other"] || 1 }));
                      setSheet(null);
                    }}
                  >
                    Usa
                  </Button>
                </div>
                {onSaveTare && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <Input
                      aria-label="Salva con un nome"
                      placeholder="Salva con un nome"
                      maxLength={30}
                      className="h-11"
                      value={tareName}
                      onChange={(e) => setTareName(e.target.value)}
                    />
                    <Button
                      variant="outline"
                      className="h-11"
                      disabled={
                        savingTare ||
                        !tareName.trim() ||
                        !positive(parsePreparationQuantity(otherTare))
                      }
                      onClick={() => void saveTare()}
                    >
                      Salva tara
                    </Button>
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1 text-sm">Contenitori</span>
              <Button
                size="icon"
                variant="outline"
                className="size-11"
                aria-label="Un contenitore in meno"
                disabled={containers <= 0}
                onClick={() => setContainers((n) => Math.max(0, n - 1))}
              >
                <Minus className="size-5" />
              </Button>
              <strong data-testid="prep-containers" className="w-8 text-center text-xl">
                {containers}
              </strong>
              <Button
                size="icon"
                variant="outline"
                className="size-11"
                aria-label="Un contenitore in più"
                onClick={() => setContainers((n) => Math.min(999, n + 1))}
              >
                <Plus className="size-5" />
              </Button>
            </div>
            {isAdmin &&
              onSetDefaultTare &&
              line.sellerProductId &&
              tareChoice !== "none" &&
              tareChoice !== "other" &&
              tareChoice !== defaultTareId && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-9 w-full underline"
                  onClick={() => onSetDefaultTare(tareChoice)}
                >
                  Usa come abituale
                </Button>
              )}
          </SheetContent>
        </Sheet>
        <Sheet open={sheet === "note"} onOpenChange={(open) => !open && setSheet(null)}>
          <SheetContent side="bottom" className={sheetClass}>
            <SheetHeader className="space-y-1 pr-8 text-left">
              <SheetTitle>Nota del preparatore</SheetTitle>
              <SheetDescription className="text-xs text-foreground">
                Interna: il cliente non la vede. Si salva con «Conferma».
              </SheetDescription>
            </SheetHeader>
            <Textarea
              aria-label="Nota del preparatore (interna)"
              className="min-h-20"
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button className="h-11 w-full" onClick={() => setSheet(null)}>
              Fatto
            </Button>
          </SheetContent>
        </Sheet>
        </div>
        {scaleRail}
        </div>
        {otherLines.length > 0 && (
          <section aria-label="Altri articoli da preparare" data-testid="preparation-remaining-lines" className="shrink-0 rounded-lg border bg-background p-2">
            <h3 className="mb-1 text-xs font-semibold">Altri articoli da preparare ({otherLines.length})</h3>
            <ul aria-label="Elenco articoli da preparare" tabIndex={0} className="grid max-h-36 grid-cols-2 gap-2 overflow-y-auto overscroll-contain pb-1 sm:grid-cols-3">
              {otherLines.map((item) => (
                <li key={item.id} className="min-w-0 rounded-md border bg-muted/40 px-3 py-2">
                  <p className="whitespace-normal break-words text-sm font-semibold leading-tight">{item.name ?? "Prodotto"}</p>
                  <p className="mt-1 text-xs">Ordinato: <strong>{fmt(item.requested)} {item.orderUnit === undefined ? item.unit : item.orderUnit}</strong></p>
                  {item.notes && <p className="mt-1 whitespace-normal break-words text-xs text-muted-foreground">{item.notes}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}
