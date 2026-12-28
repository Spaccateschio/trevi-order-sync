import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  CheckCheck,
  ChevronRight,
  FileDown,
  MoreHorizontal,
  History,
  Info,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Tags,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  closePreparationWithNotice,
  savePreparationTare,
  savePreparationOrigin,
  setPreparationProductTare,
  getPreparation,
  releasePreparation,
  saveAddedPreparationLine,
  savePreparation,
  takePreparation,
} from "@/lib/preparation.functions";
import { getProductImageUrls } from "@/lib/product-images.functions";
import {
  canClosePreparation,
  canReleasePreparation,
  preparationCloseRows,
  preparationIncompleteLines,
  preparationCardStatus,
  preparationPreviousValue,
  isPreparationMine,
  preparationTakeOnOpen,
  preparationDaneaLabel,
  preparationMatchesSearch,
  preparationStage,
  preparationSimulatedHost,
  preparationWeighingLabel,
  preparationOriginLines,
  preparationAddressLabel,
  preparationOriginsFromJson,
  preparationStatus,
  preparationToComplete,
  preparationToSendDanea,
  PREPARATION_STAGE_LABEL,
  PREPARATION_STAGE_TONE,
  splitPreparationOrders,
  type PreparationAddedLineCommand,
  type PreparationCloseCommand,
  type PreparationCommand,
  type PreparationOrder,
} from "@/lib/preparation";
import { scaleReadingFrom, type ScaleReading } from "@/lib/scales";
import {
  preparationCardDay,
  preparationDayGroups,
  preparationDaySummary,
  preparationDeliveryLine,
  preparationFutureTag,
  preparationIsFuture,
  preparationToday,
} from "@/lib/preparation-days";
import { supabase } from "@/integrations/supabase/client";
import { startPreparationGuide } from "@/lib/guides/preparation-guide";
import { cn } from "@/lib/utils";
import { printPreparation } from "./preparation-print";
import { PreparationOrderActions } from "./preparation-order-actions";
import { PreparationBoxLabelsSheet } from "./preparation-box-labels";
import { PreparationDaneaExportSheet, PreparationStamp } from "./preparation-danea-export";
import { daneaDownloadedLabel } from "@/lib/danea-manual-export";
import { useOrderItemHoppers } from "@/components/hoppers/hopper-light";
import { PreparationLineCard } from "./preparation-line-card";
import { PreparationLineDetail } from "./preparation-line-detail";
import { PreparationCloseNoticeDialog } from "./preparation-close-notice";
import { PreparationAddItemDialog } from "./preparation-add-item";
import { StationBar, useHopperStation } from "@/components/hoppers/station-bar";

export function RealPreparationGuideButton() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Aiuto su questa pagina">
          <Info className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => void startPreparationGuide(true)}>
          Guida completa
        </DropdownMenuItem>
        <DropdownMenuItem>Chiudi</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
const actions: Record<string, string> = {
  assign: "Preparatore assegnato",
  confirm: "Riga confermata",
  missing: "Non disponibile",
  unlock: "Riga sbloccata",
  correct: "Dato corretto",
  add: "Quantità aggiunta",
  restore: "«Non disponibile» annullato",
  ready: "Ordine pronto",
  take: "Ordine preso",
  release: "Ordine rilasciato",
  finish: "Non ne ho altro",
  resume: "Da riprendere",
  replace: "Da sostituire",
  note: "Nota interna",
  notify: "Cliente avvisato alla chiusura",
  added_create: "Articolo aggiunto",
  added_remove: "Articolo aggiunto tolto",
  lots: "Provenienza scelta",
  lots_auto: "Provenienza proposta in automatico",
  danea_file: "Scaricato per Danea (file)",
  order_change: "Consegna modificata",
};
const fmt = (value: number | null) =>
  value === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(value);

export function PreparationPanel({
  memberId,
  userId,
  initialLabelsOrderId,
  onLabelsClosed,
}: {
  memberId: string;
  userId: string;
  initialLabelsOrderId?: string | undefined;
  onLabelsClosed?: (() => void) | undefined;
}) {
  const read = useServerFn(getPreparation),
    write = useServerFn(savePreparation),
    take = useServerFn(takePreparation),
    release = useServerFn(releasePreparation),
    writeAdded = useServerFn(saveAddedPreparationLine),
    closeNotice = useServerFn(closePreparationWithNotice),
    saveTare = useServerFn(savePreparationTare),
    setDefaultTare = useServerFn(setPreparationProductTare),
    saveOrigin = useServerFn(savePreparationOrigin);
  // Lettura simulata di bilance e tramogge: solo in anteprima, mai sul sito pubblicato.
  const [simulated, setSimulated] = useState(false);
  useEffect(() => setSimulated(preparationSimulatedHost(window.location.hostname)), []);
  const getImages = useServerFn(getProductImageUrls);
  const cache = useQueryClient();
  const queryKey = ["preparation", userId, memberId];
  const query = useQuery({
    queryKey,
    queryFn: () => read({ data: { memberId } }),
    refetchInterval: 15000,
  });
  const [selected, setSelected] = useState<string | null>(initialLabelsOrderId ?? null);
  const [search, setSearch] = useState("");
  const [listTab, setListTab] = useState("working");
  const [showBacklog, setShowBacklog] = useState(false);
  const [printIds, setPrintIds] = useState<string[]>([]);
  const [readyPrintId, setReadyPrintId] = useState<string | null>(null);
  const [daneaSheet, setDaneaSheet] = useState(false);
  const [detailFromX, setDetailFromX] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [review, setReview] = useState(false),
    [history, setHistory] = useState(false),
    [notice, setNotice] = useState(false),
    [adding, setAdding] = useState(false);
  const [reviewSnapshot, setReviewSnapshot] = useState<{
    version: number;
    sourceSignature: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const orders = query.data?.orders ?? [];
  // Lampadina tramogge: sola lettura, non entra nei calcoli né nell'impronta delle righe.
  const hopperLights = useOrderItemHoppers(orders.map((o) => o.id));
  const members = query.data?.members ?? [];
  const order = orders.find((o) => o.id === selected);
  const readyPrintOrder = orders.find((o) => o.id === readyPrintId);
  const [labelsOrderId, setLabelsOrderId] = useState<string | null>(initialLabelsOrderId ?? null);
  const labelsOrder = orders.find((o) => o.id === labelsOrderId) ?? null;
  const closeLabels = () => {
    setLabelsOrderId(null);
    onLabelsClosed?.();
  };
  // Postazione tramogge scelta da questo dispositivo: riceve l'ordine solo mentre è aperto qui.
  const station = useHopperStation(query.data?.companyId, order ? order.id : null);
  const productIds = [
    ...new Set((order?.lines ?? []).flatMap((l) => (l.sellerProductId ? [l.sellerProductId] : []))),
  ];
  const images = useQuery({
    queryKey: ["preparation-images", userId, memberId, ...productIds],
    enabled: productIds.length > 0,
    queryFn: () => getImages({ data: { productIds: productIds.slice(0, 50), thumbnail: true } }),
    staleTime: 300000,
  });
  const mutation = useMutation({
    // Le righe «Aggiunto» hanno il loro comando: stesse azioni, archivio separato dagli articoli ordinati.
    mutationFn: (data: PreparationCommand) => {
      const added = orders
        .find((o) => o.id === data.orderId)
        ?.lines.find((l) => l.id === data.itemId)?.added;
      if (!added || !data.itemId) return write({ data });
      const { itemId, version: _version, assignedMemberId: _member, action, ...rest } = data;
      return writeAdded({
        data: { ...rest, action: action as PreparationAddedLineCommand["action"], lineId: itemId },
      });
    },
    onSuccess: async (_, data) => {
      setError(null);
      setDetailId(null);
      if (data.action === "ready" || data.action === "ready_incomplete") {
        setReview(false);
        setNotice(false);
      }
      await cache.invalidateQueries({ queryKey });
      if (data.action === "ready" || data.action === "ready_incomplete") {
        setSelected(null);
        setReviewSnapshot(null);
        setReadyPrintId(data.orderId);
      }
      toast.success(
        data.action === "ready" || data.action === "ready_incomplete"
          ? "Ordine pronto"
          : "Preparazione salvata",
      );
    },
    onError: (e: Error) => {
      setError(e.message);
      toast.error(e.message);
      void cache.invalidateQueries({ queryKey });
    },
  });
  const fail = (e: Error) => {
    setError(e.message);
    toast.error(e.message);
    void cache.invalidateQueries({ queryKey });
  };
  const noticeMutation = useMutation({
    mutationFn: (data: PreparationCloseCommand) => closeNotice({ data }),
    onSuccess: async (_, data) => {
      setError(null);
      setNotice(false);
      await cache.invalidateQueries({ queryKey });
      setReview(false);
      setReviewSnapshot(null);
      setSelected(null);
      setReadyPrintId(data.orderId);
      toast.success("Ordine pronto · cliente avvisato");
    },
    onError: fail,
  });
  const addedMutation = useMutation({
    mutationFn: (data: PreparationAddedLineCommand) => writeAdded({ data }),
    onSuccess: async (_, data) => {
      setError(null);
      setAdding(false);
      setDetailId(null);
      await cache.invalidateQueries({ queryKey });
      toast.success(data.action === "create" ? "Articolo aggiunto" : "Articolo aggiunto tolto");
    },
    onError: fail,
  });
  // Entrare in un ordine non ancora preso lo prende: la presa è atomica nel database, qui si mostra solo l'esito.
  const takeMutation = useMutation({
    mutationFn: (orderId: string) => take({ data: { orderId } }),
    onSuccess: async (result) => {
      await cache.invalidateQueries({ queryKey });
      await cache.invalidateQueries({ queryKey: ["order-item-hoppers"] });
      if (result.result === "taken") toast.success("Ordine preso: ora è in lavorazione a tuo nome");
      if (result.result === "taken_by_other")
        toast.info(`Preso da ${result.name ?? "un collega"}: puoi consultarlo ma non prepararlo`);
    },
    onError: (e: Error) => {
      toast.error(e.message);
      void cache.invalidateQueries({ queryKey });
    },
  });
  const releaseMutation = useMutation({
    mutationFn: (orderId: string) => release({ data: { orderId } }),
    onSuccess: async () => {
      setSelected(null);
      await cache.invalidateQueries({ queryKey });
      await cache.invalidateQueries({ queryKey: ["order-item-hoppers"] });
      toast.success("Ordine rilasciato");
    },
    onError: (e: Error) => {
      setError(e.message);
      toast.error(e.message);
      void cache.invalidateQueries({ queryKey });
    },
  });
  const command = (
    o: PreparationOrder,
    action: PreparationCommand["action"],
    extra: Partial<PreparationCommand> = {},
  ) => {
    setError(null);
    mutation.mutate({
      orderId: o.id,
      action,
      sourceSignature: o.sourceSignature,
      version: o.version,
      ...extra,
    });
  };
  const back = () => setSelected(null);
  // «Oggi» è il giorno dell'azienda, non quello del telefono.
  const today = preparationToday();
  // Aprire un ordine di oggi, in ritardo o senza data lo prende; uno futuro si guarda soltanto («Prepara adesso» lo prende).
  const openOrder = (o: PreparationOrder) => {
    setSelected(o.id);
    setError(null);
    if (preparationTakeOnOpen(o) && !preparationIsFuture(o, today)) takeMutation.mutate(o.id);
  };
  if (query.isPending)
    return (
      <p role="status" className="py-8 text-muted-foreground">
        Caricamento ordini…
      </p>
    );
  if (query.isError)
    return (
      <div role="alert" className="space-y-3">
        <p className="text-destructive">{query.error.message}</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          <RefreshCw className="size-4" />
          Riprova
        </Button>
      </div>
    );
  // Solo presentazione: gli ordini già consegnati (DDT «consegnato») restano nel filtro «Arretrati».
  const { current, backlog } = splitPreparationOrders(orders);
  const scope = showBacklog ? backlog : current;
  const unknown = scope.filter(
    (o) => preparationStage(o) === null && preparationMatchesSearch(o, search),
  );
  const visible = scope.filter(
    (o) =>
      preparationStage(o) !== null &&
      (listTab === "danea"
        ? preparationToSendDanea(o)
        : listTab === "ready"
          ? preparationStage(o) === "pronto"
          : preparationStage(o) !== "pronto") &&
      preparationMatchesSearch(o, search),
  );
  // La selezione vale per stampa ed esportazione; «Seleziona tutti» riguarda la scheda aperta.
  const visibleIds = visible.map((o) => o.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => printIds.includes(id));
  const selectedOrderIds = orders.filter((o) => printIds.includes(o.id)).map((o) => o.id);
  const actor = {
    actorMemberId: query.data?.actorMemberId ?? null,
    actorIsAdmin: query.data?.actorIsAdmin === true,
  };
  const selectedStage = order ? preparationStage(order) : null;
  // Un ordine scaricato in Danea resta modificabile: dopo la modifica risulta «Da riscaricare».
  const orderLocked = selectedStage === null || Boolean(order?.readyAt);
  const mine = order ? isPreparationMine(order, actor.actorMemberId) : false;
  // Righe e «Pronto» solo per chi ha preso l'ordine; gli altri consultano.
  const locked = orderLocked || !mine;
  const busy =
    mutation.isPending ||
    takeMutation.isPending ||
    releaseMutation.isPending ||
    noticeMutation.isPending ||
    addedMutation.isPending;
  const closeRows = order ? preparationCloseRows(order) : [];
  const reviewStale =
    !order ||
    reviewSnapshot?.version !== order.version ||
    reviewSnapshot?.sourceSignature !== order.sourceSignature;
  const incomplete = order ? preparationIncompleteLines(order) : [];
  const detailLine = order?.lines.find((l) => l.id === detailId) ?? null;
  const detailHopper = detailLine ? hopperLights.get(detailLine.id) : undefined;
  return (
    <Tabs value={listTab} onValueChange={setListTab} className="space-y-3">
      {!selected && (
        <>
          <StationBar station={station} />
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <TabsList className="grid h-11 min-w-0 flex-1 grid-cols-3">
              <TabsTrigger value="working" className="h-full min-w-0 gap-1 px-1 text-xs sm:gap-2 sm:px-2 sm:text-sm">
                Da lavorare
                <Badge variant="secondary">{scope.filter((o) => ["da_preparare", "in_lavorazione"].includes(preparationStage(o) ?? "")).length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="ready" className="h-full min-w-0 gap-1 px-1 text-xs sm:gap-2 sm:px-2 sm:text-sm">
                Pronti
                <Badge variant="secondary">{scope.filter((o) => preparationStage(o) === "pronto").length}</Badge>
              </TabsTrigger>
              <TabsTrigger
                value="danea"
                aria-label="Da inviare a Danea"
                className="h-full min-w-0 gap-1 whitespace-normal px-1 text-[11px] leading-tight sm:gap-2 sm:px-2 sm:text-sm"
              >
                <span className="min-w-0">Da inviare a Danea</span>
                <Badge variant="secondary" data-testid="prep-danea-count">{scope.filter(preparationToSendDanea).length}</Badge>
              </TabsTrigger>
            </TabsList>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ricarica ordini"
              title="Ricarica ordini"
              disabled={busy || query.isFetching}
              onClick={() => void query.refetch()}
            >
              <RefreshCw
                className={cn(
                  "size-4",
                  query.isFetching && "animate-spin motion-reduce:animate-none",
                )}
              />
            </Button>
          </div>
        </>
      )}
      {error && (
        <div role="alert" className="border-l-2 border-destructive pl-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {!selected ? (
        <TabsContent value={listTab} className="mt-0">
        <section data-tour="prep.elenco" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="font-semibold">
              {showBacklog ? "Ordini arretrati" : "Ordini per cliente"}{" "}
              <span className="text-muted-foreground">{visible.length}</span>
            </h2>
            <p className="text-sm font-semibold" data-testid="prep-day-summary" aria-label="Ordini da lavorare per giorno">
              {preparationDaySummary(scope, today)}
            </p>
          </div>
          <div data-tour="prep.filtri" className="flex gap-2">
            <div className="relative min-w-28 flex-1">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                aria-label="Cerca cliente o ordine"
                placeholder="Cliente, N. Danea o ORD"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant={showBacklog ? "default" : "outline"}
              aria-pressed={showBacklog}
              className="shrink-0 px-2 sm:px-4"
              title="Ordini già consegnati secondo il DDT"
              onClick={() => setShowBacklog((value) => !value)}
            >
              Arretrati
              <Badge variant="secondary" className="ml-1">
                {backlog.length}
              </Badge>
            </Button>
          </div>
          {unknown.length > 0 ? (
            <section
              aria-label="Stato non aggiornato"
              className="space-y-2 border-y border-border py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Stato non aggiornato ({unknown.length})</h3>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw className="size-4" />
                  Riprova
                </Button>
              </div>
              {unknown.map((o) => (
                <Button
                  key={o.id}
                  variant="outline"
                  className="h-auto w-full justify-between whitespace-normal text-left"
                  onClick={() => {
                    setSelected(o.id);
                    setError(null);
                  }}
                >
                  <span>
                    {o.number} · {o.customer}
                  </span>
                  <ChevronRight className="size-4 shrink-0" />
                </Button>
              ))}
            </section>
          ) : null}
          {visible.length > 0 && (
            <label className="flex min-h-9 w-fit cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                aria-label="Seleziona tutti"
                checked={allSelected}
                onCheckedChange={(checked) =>
                  setPrintIds((all) =>
                    checked
                      ? [...all.filter((id) => !visibleIds.includes(id)), ...visibleIds]
                      : all.filter((id) => !visibleIds.includes(id)),
                  )
                }
              />
              Seleziona tutti
            </label>
          )}
          <div className={cn("grid gap-2 sm:gap-4", listTab === "working" && "grid-cols-2")}>
            {(listTab === "working" ? ["da_preparare", "in_lavorazione"] as const : ["pronto"] as const).map((columnStage) => {
              // «Pronti» e «Da inviare a Danea» sono elenchi unici; le due colonne restano solo in «Da lavorare».
              const inColumn = (o: PreparationOrder) => listTab === "danea" || preparationStage(o) === columnStage;
              const columnLabel = listTab === "danea" ? "Da inviare a Danea" : columnStage === "in_lavorazione" ? "In preparazione" : PREPARATION_STAGE_LABEL[columnStage];
              return (
              <section key={columnStage} aria-label={columnLabel} className="min-w-0 space-y-2">
                <h3 className={cn("flex min-h-11 items-center justify-between gap-1 rounded-md border border-border border-l-4 px-2 text-xs font-semibold sm:text-sm", PREPARATION_STAGE_TONE[columnStage].tile)}>
                  {columnLabel}
                  <Badge variant="secondary" className="shrink-0 px-1.5">{visible.filter(inColumn).length}</Badge>
                </h3>
                {preparationDayGroups(visible.filter(inColumn), today).map((group) => (
                <div key={group.key} role="group" aria-label={`${columnLabel} · ${group.label}`} className="space-y-2">
                <h4
                  data-testid="prep-day-title"
                  className={cn(
                    "flex items-center justify-between gap-1 border-b-2 border-primary px-1 pb-0.5 text-xs font-bold sm:text-sm",
                    group.key === "late" && "border-destructive text-destructive",
                  )}
                >
                  {group.label}
                  <span className="font-semibold">{group.orders.length}</span>
                </h4>
                <div className={cn("grid gap-2 sm:gap-3", listTab !== "working" && "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")}>
            {group.orders.map((o) => {
              const stage = preparationStage(o);
              if (stage === null) return null;
              return (
                <div key={o.id} className="relative min-w-0 overflow-hidden rounded-lg border border-border" data-testid={`preparation-order-${o.id}`}>
                  <Checkbox
                    className="absolute left-2 top-3 sm:left-3 z-10 bg-background"
                    aria-label={`Seleziona ${o.number}`}
                    checked={printIds.includes(o.id)}
                    onCheckedChange={(checked) =>
                      setPrintIds((all) =>
                        checked
                          ? [...all.filter((id) => id !== o.id), o.id]
                          : all.filter((id) => id !== o.id),
                      )
                    }
                  />
                  <Button
                    variant="outline"
                    className={cn(
                      "h-auto min-h-36 w-full min-w-0 items-start justify-start whitespace-normal p-2 pl-8 text-left text-xs sm:p-4 sm:pl-10 sm:text-sm",
                      PREPARATION_STAGE_TONE[stage].card,
                    )}
                    onClick={() => openOrder(o)}
                  >
                    <div className="min-w-0 w-full space-y-2">
                      {preparationDaneaLabel(o) && (
                        <p className="break-words text-base font-bold leading-tight sm:text-lg">
                          {preparationDaneaLabel(o)}
                        </p>
                      )}
                      {preparationFutureTag(o, today) && (
                        <p data-testid="prep-future-tag" className="w-fit max-w-full break-words rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-bold text-accent-foreground sm:text-xs">
                          {preparationFutureTag(o, today)}
                        </p>
                      )}
                      <p data-testid="prep-card-day" className="break-words text-xs font-bold sm:text-sm">
                        {preparationCardDay(o, today)}
                      </p>
                      <p className="break-words text-[10px] text-muted-foreground sm:text-xs">{o.number}</p>
                      <p className="break-words font-semibold">{o.customer}</p>
                      {o.address && <p className="break-words text-[10px] sm:text-xs">{preparationAddressLabel(o)}</p>}
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className={cn("px-1 text-[10px] sm:px-2.5 sm:text-xs", PREPARATION_STAGE_TONE[stage].badge)}>
                          {preparationStatus(o)}
                        </Badge>
                        <ChevronRight className="hidden size-4 shrink-0 sm:block" />
                      </div>
                      <p className="break-words text-[10px] text-muted-foreground sm:text-xs">
                        {o.lines.filter((l) => l.state !== "pending" && !l.sourceChanged).length}/
                        {o.lines.length} articoli ·{" "}
                        {o.assignedMemberId
                          ? `Preso da ${members.find((m) => m.id === o.assignedMemberId)?.name ?? "un collega non più attivo"}`
                          : "Non assegnato"}
                      </p>
                      {o.hasDdt && !o.readyAt && (
                        <p className="break-words text-[10px] text-muted-foreground sm:text-xs">
                          Pronto: DDT presente in Incassi
                        </p>
                      )}
                      {preparationToComplete(o) && <PreparationStamp />}
                      {o.exportedAt && (
                        <p className="break-words text-[10px] font-medium sm:text-xs" data-testid="prep-danea-downloaded">
                          Scaricato in Danea · {daneaDownloadedLabel(o.exportedAt)}
                        </p>
                      )}
                      {o.daneaRedownload && (
                        <Badge variant="outline" className="border-warning bg-warning/15 px-1 text-[10px] text-warning-foreground sm:px-2.5 sm:text-xs">
                          Da riscaricare
                        </Badge>
                      )}
                    </div>
                  </Button>
                  <PreparationOrderActions order={o} userId={userId} onOpen={() => openOrder(o)} />
                </div>
              );
            })}
                </div>
                </div>
                ))}
                {!visible.some(inColumn) && (
                  <p className="px-1 py-4 text-xs text-muted-foreground">
                    {listTab === "danea" && !search ? "Nessun ordine da inviare a Danea." : `Nessun ordine${search ? " con questa ricerca" : ""}.`}
                  </p>
                )}
              </section>
              );
            })}
          </div>
          {!visible.length && !unknown.length && listTab !== "danea" && (
            <p className="py-8 text-sm text-muted-foreground">
              {showBacklog
                ? backlog.length
                  ? "Nessun ordine arretrato con questi filtri."
                  : "Nessun ordine arretrato."
                : current.length
                  ? "Nessun ordine con questi filtri."
                  : backlog.length
                    ? "Nessun ordine da preparare. Quelli già consegnati sono in «Arretrati»."
                    : "Nessun ordine ricevuto da preparare."}
            </p>
          )}
          {selectedOrderIds.length > 0 && (
            <div
              data-tour="prep.stampa"
              className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg border border-border bg-background/95 p-2 shadow-md backdrop-blur lg:bottom-2"
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="size-11" aria-label="Altre azioni sulla selezione">
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top">
                  <DropdownMenuItem
                    onSelect={() =>
                      printPreparation(
                        orders.filter((o) => printIds.includes(o.id)),
                        members,
                      )
                    }
                  >
                    <Printer className="size-4" />
                    Stampa selezionati
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setPrintIds([])}>Annulla selezione</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button className="h-11 min-w-0" onClick={() => setDaneaSheet(true)}>
                <FileDown className="size-4" />
                <span className="truncate">Esporta file Danea ({selectedOrderIds.length})</span>
              </Button>
            </div>
          )}
        </section>
        </TabsContent>
      ) : !order ? (
        <div className="space-y-3">
          <p>Ordine non più disponibile in Preparazione.</p>
          <Button variant="outline" onClick={() => setSelected(null)}>
            <ArrowLeft className="size-4" />
            Torna agli ordini
          </Button>
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" disabled={busy} onClick={back}>
              <ArrowLeft className="size-4" />
              Torna agli ordini
            </Button>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                aria-label="Etichette box"
                onClick={() => setLabelsOrderId(order.id)}
              >
                <Tags className="size-4" />
                <span className="hidden sm:inline">Etichette box</span>
              </Button>
              <Button
                data-tour="prep.stampa"
                variant="outline"
                size="sm"
                onClick={() => printPreparation([order], members)}
              >
                <Printer className="size-4" />
                Stampa ordine
              </Button>
            </div>
          </div>
          <header className="space-y-1.5 border-b border-border pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <h2
                className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-base"
                title={`${order.number} · ${order.customer}`}
              >
                {order.number} · {order.customer}
              </h2>
              <Badge
                className={cn(
                  "shrink-0",
                  selectedStage ? PREPARATION_STAGE_TONE[selectedStage].badge : "",
                )}
                variant="outline"
              >
                {preparationStatus(order)}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <p className="shrink-0 font-semibold text-foreground" data-testid="prep-detail-day">
                {preparationDeliveryLine(order, today)}
              </p>
              <p className="min-w-0 flex-1 break-words">{preparationAddressLabel(order)}</p>
            </div>
            {preparationFutureTag(order, today) && !order.readyAt && (
              <div className="flex items-center justify-between gap-2 rounded-md bg-accent px-2 py-1.5 text-accent-foreground">
                <p className="min-w-0 text-sm font-bold" data-testid="prep-future-tag">
                  {preparationFutureTag(order, today)}
                  {preparationTakeOnOpen(order) ? <span className="block text-xs font-normal">Lo stai solo guardando: non è stato preso.</span> : null}
                </p>
                {preparationTakeOnOpen(order) && (
                  <Button className="h-11 shrink-0" disabled={busy} onClick={() => takeMutation.mutate(order.id)}>
                    Prepara adesso
                  </Button>
                )}
              </div>
            )}
            {order.notes && (
              <p className="whitespace-pre-wrap break-words rounded-md border-2 border-primary bg-primary/5 p-2 text-xs text-foreground">
                <strong>Nota del cliente:</strong> {order.notes}
              </p>
            )}
            {selectedStage === null ? (
              <div role="status">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw className="size-4" />
                  Riprova
                </Button>
              </div>
            ) : null}
          </header>
          {(order.exportedAt || preparationToComplete(order)) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {preparationToComplete(order) && <PreparationStamp />}
              {order.exportedAt && (
                <p className="break-words text-xs font-medium" data-testid="prep-danea-downloaded">
                  Scaricato in Danea · {daneaDownloadedLabel(order.exportedAt)}
                </p>
              )}
              {order.daneaRedownload && (
                <Badge variant="outline" className="border-warning bg-warning/15 text-warning-foreground">
                  Da riscaricare
                </Badge>
              )}
            </div>
          )}
          <div className="flex items-end gap-2">
            <div data-tour="prep.preparatore" className="min-w-0 flex-1 space-y-1">
              <Label className="text-xs">Preparatore</Label>
              {actor.actorIsAdmin ? (
                <Select
                  disabled={orderLocked || busy}
                  value={order.assignedMemberId ?? "none"}
                  onValueChange={(id) =>
                    command(order, "assign", { assignedMemberId: id === "none" ? null : id })
                  }
                >
                  <SelectTrigger aria-label="Preparatore" className="h-8 min-w-0 text-xs">
                    <SelectValue placeholder="Non assegnato" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non assegnato</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="flex h-8 items-center truncate text-xs font-medium">
                  {order.assignedMemberId
                    ? `Preso da ${members.find((m) => m.id === order.assignedMemberId)?.name ?? "un collega non più attivo"}`
                    : "Non ancora preso"}
                </p>
              )}
            </div>
            {canReleasePreparation(order, actor) && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 shrink-0 px-2 text-xs"
                disabled={busy}
                onClick={() => releaseMutation.mutate(order.id)}
              >
                Rilascia
              </Button>
            )}
            <Button
              data-tour="prep.storico"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 px-2 text-xs"
              onClick={() => setHistory(true)}
            >
              <History className="size-3.5" />
              Storico
            </Button>
          </div>
          {order.assignedMemberId && !mine && !order.readyAt && (
            <p role="status" className="border-l-2 border-stage-working pl-3 text-sm">
              Preso da {members.find((m) => m.id === order.assignedMemberId)?.name ?? "un collega"}:
              puoi consultarlo ma non prepararlo. Può rilasciarlo chi l'ha preso o un
              amministratore.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {order.lines.length - incomplete.length} di {order.lines.length} prodotti completati o
            non disponibili
          </p>
          <div
            aria-label="Legenda stati"
            className="grid grid-cols-4 gap-2 text-[10px] font-medium leading-3 text-foreground"
          >
            {(
              [
                ["Da completare", "bg-stage-working"],
                ["Parziale", "bg-warning"],
                ["Completato", "bg-success"],
                ["Non disponibile", "border border-dashed border-muted-foreground bg-muted"],
              ] as const
            ).map(([label, color]) => (
              <span key={label} className="flex min-w-0 items-center gap-1.5">
                <span className={cn("size-2.5 shrink-0 rounded-full", color)} aria-hidden />
                <span>{label}</span>
              </span>
            ))}
          </div>
          <div
            data-tour="prep.righe"
            className="grid grid-cols-3 gap-2 md:grid-cols-5 xl:grid-cols-6"
          >
            {order.lines.map((l, index) => (
              <PreparationLineCard
                key={l.id}
                line={l}
                priority={index === 0}
                photoUrl={images.data?.find((p) => p.productId === l.sellerProductId)?.url ?? null}
                hopper={hopperLights.get(l.id)}
                previous={preparationPreviousValue(order, l.id)}
                locked={locked}
                busy={busy}
                onOpen={() => {
                  setDetailFromX(false);
                  setDetailId(l.id);
                }}
                onToggleUnavailable={() => {
                  if (l.state === "missing" || l.outcome === "finished")
                    command(order, "restore", { itemId: l.id, lineVersion: l.version });
                  else {
                    setDetailFromX(true);
                    setDetailId(l.id);
                  }
                }}
              />
            ))}
          </div>
          {!locked && (
            <Button
              variant="outline"
              className="w-full border-2 border-dashed border-primary"
              disabled={busy}
              onClick={() => setAdding(true)}
            >
              <Plus className="size-4" />
              Aggiungi articolo
            </Button>
          )}
          <div data-tour="prep.pronto" className="space-y-3 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              {order.lines.filter((l) => l.state === "missing").length} non disponibili ·{" "}
              {incomplete.length} da completare
            </p>
            <Button
              className="w-full"
              disabled={locked || busy || !canClosePreparation(order, members)}
              onClick={() => {
                // Tutto completo o non disponibile: chiude subito. Altrimenti elenco e seconda conferma.
                if (!incomplete.length) return command(order, "ready");
                setReviewSnapshot({
                  version: order.version,
                  sourceSignature: order.sourceSignature,
                });
                setReview(true);
              }}
            >
              <CheckCheck className="size-4" />
              Ordine pronto
            </Button>
          </div>
        </section>
      )}
      {order && detailLine && (
        <PreparationLineDetail
          key={detailLine.id}
          line={detailLine}
          remainingLines={incomplete.map((item) => item.line)}
          photoUrl={images.data?.find((p) => p.productId === detailLine.sellerProductId)?.url ?? null}
          fromX={detailFromX}
          locked={locked}
          busy={busy}
          hopperName={
            station.mine && detailHopper?.active && !detailHopper.manualReason
              ? detailHopper.hopperName
              : null
          }
          onClose={() => setDetailId(null)}
          units={query.data?.units ?? []}
          {...(query.data?.weighing ? { weighing: query.data.weighing } : {})}
          simulated={simulated}
          readScales={async () => {
            const memberId = query.data?.actorMemberId;
            if (!memberId) return {};
            const { data, error } = await supabase.rpc("preparation_scale_readings", { _member_id: memberId });
            if (error) throw new Error(error.message);
            const out: Record<string, ScaleReading | null> = {};
            for (const [id, raw] of Object.entries((data ?? {}) as Record<string, unknown>)) out[id] = scaleReadingFrom(raw);
            return out;
          }}
          isAdmin={actor.actorIsAdmin}
          onSaveTare={async (name, weightKg) => {
            try {
              const { id } = await saveTare({ data: { orderId: order.id, name, weightKg } });
              await cache.invalidateQueries({ queryKey });
              toast.success("Tara salvata");
              return id;
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Tara non salvata");
              return null;
            }
          }}
          onSetDefaultTare={(tareId) => {
            const companyId = query.data?.companyId;
            if (!companyId || !detailLine.sellerProductId) return;
            setDefaultTare({ data: { companyId, productId: detailLine.sellerProductId, tareId } })
              .then(async () => {
                await cache.invalidateQueries({ queryKey });
                toast.success("Tara abituale del prodotto salvata");
              })
              .catch((e: Error) => toast.error(e.message));
          }}
          lots={
            detailLine.sellerProductId
              ? (query.data?.origin?.lots[detailLine.sellerProductId] ?? [])
              : []
          }
          suggestedSuppliers={
            detailLine.sellerProductId
              ? (query.data?.origin?.suppliers[detailLine.sellerProductId] ?? [])
              : []
          }
          allSuppliers={query.data?.origin?.allSuppliers ?? []}
          onSaveOrigin={async (lots) => {
            try {
              await saveOrigin({
                data: { orderId: order.id, lineId: detailLine.id, added: !!detailLine.added, lots },
              });
              await cache.invalidateQueries({ queryKey });
              toast.success(lots.length ? "Provenienza salvata" : "Provenienza tolta");
              return true;
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Provenienza non salvata");
              return false;
            }
          }}
          onSave={(action, quantity, weightKg, unitCode, preparerNote, notifyCustomer, weighing) =>
            command(order, action, {
              itemId: detailLine.id,
              lineVersion: detailLine.version,
              quantity,
              weightKg,
              unitCode,
              preparerNote,
              notifyCustomer,
              ...(weighing ?? {}),
            })
          }
          onRestore={() =>
            command(order, "restore", { itemId: detailLine.id, lineVersion: detailLine.version })
          }
          onRemove={() =>
            addedMutation.mutate({
              orderId: order.id,
              action: "remove",
              sourceSignature: order.sourceSignature,
              lineId: detailLine.id,
              lineVersion: detailLine.version,
            })
          }
        />
      )}
      {order && adding && !locked && (
        <PreparationAddItemDialog
          orderId={order.id}
          units={query.data?.units ?? []}
          busy={busy}
          onClose={() => setAdding(false)}
          onAdd={(productId, quantity, unitCode) =>
            addedMutation.mutate({
              orderId: order.id,
              action: "create",
              sourceSignature: order.sourceSignature,
              productId,
              quantity,
              unitCode,
            })
          }
        />
      )}
      {order && notice && reviewSnapshot && (
        <PreparationCloseNoticeDialog
          title={`${order.number ?? "Ordine"} · ${order.customer}`}
          rows={closeRows}
          busy={busy}
          disabled={selectedStage === null || !canClosePreparation(order, members) || reviewStale}
          onBack={() => setNotice(false)}
          onSkip={() => command(order, "ready_incomplete", reviewSnapshot)}
          onConfirm={(notices, message) =>
            noticeMutation.mutate({ orderId: order.id, ...reviewSnapshot, notices, message })
          }
        />
      )}
      <Dialog
        open={readyPrintId !== null}
        onOpenChange={(open) => { if (!open) setReadyPrintId(null); }}
      >
        <DialogContent className="max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Vuoi stampare l’ordine?</DialogTitle>
            <DialogDescription>
              Ordine pronto. {readyPrintOrder?.number} · {readyPrintOrder?.customer}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setReadyPrintId(null)}>
              Non ora
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              disabled={!readyPrintOrder}
              onClick={() => { if (readyPrintOrder) setLabelsOrderId(readyPrintOrder.id); }}
            >
              <Tags className="size-4" />
              Etichette box
            </Button>
            <Button
              className="min-h-11"
              disabled={!readyPrintOrder}
              onClick={() => {
                if (!readyPrintOrder) return;
                printPreparation([readyPrintOrder], members);
                setReadyPrintId(null);
              }}
            >
              <Printer className="size-4" />
              Stampa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PreparationBoxLabelsSheet order={labelsOrder} onClose={closeLabels} />
      <PreparationDaneaExportSheet
        orderIds={selectedOrderIds}
        open={daneaSheet && selectedOrderIds.length > 0}
        onClose={() => setDaneaSheet(false)}
        onExported={(ids) => {
          setDaneaSheet(false);
          setPrintIds((all) => all.filter((id) => !ids.includes(id)));
          void cache.invalidateQueries({ queryKey });
        }}
      />
      <Dialog open={review} onOpenChange={setReview}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto border-2 border-primary">
          <DialogHeader>
            <DialogTitle>Prodotti non completati</DialogTitle>
            <DialogDescription className="text-foreground">
              {order?.number} · {order?.customer}. Puoi chiudere comunque: restano registrati come
              non completati.
            </DialogDescription>
          </DialogHeader>
          <ul className="divide-y divide-border" aria-label="Prodotti non completati">
            {incomplete.map(({ line: l, missing, changed }) => (
              <li key={l.id} className="py-3">
                <p className="break-words font-medium">{l.name ?? "Prodotto"}</p>
                <p className="text-sm text-warning-foreground">
                  {changed
                    ? "Ordine del cliente cambiato: da ricontrollare"
                    : l.outcome || l.requested === null || missing === 0
                      ? preparationCardStatus(l)
                      : `Mancano ${fmt(missing)} ${l.orderUnit ?? l.unit ?? ""} su ${fmt(l.requested)} ordinati`}
                </p>
              </li>
            ))}
          </ul>
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={busy} onClick={() => setReview(false)}>
              Torna alla preparazione
            </Button>
            <Button
              disabled={
                busy ||
                selectedStage === null ||
                !order ||
                !canClosePreparation(order, members) ||
                reviewSnapshot?.version !== order.version ||
                reviewSnapshot?.sourceSignature !== order.sourceSignature
              }
              onClick={() => {
                // La chiusura avviene nel popup successivo: «Chiudi e avvisa» o «Chiudi senza avvisare».
                setReview(false);
                setNotice(true);
              }}
            >
              Chiudi comunque l'ordine
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={history} onOpenChange={setHistory}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Storico preparazione</DialogTitle>
            <DialogDescription>
              {order?.number} · {order?.customer}
            </DialogDescription>
          </DialogHeader>
          {!order?.events.length && (
            <p className="text-sm text-muted-foreground">Nessuna operazione registrata.</p>
          )}
          <ol className="divide-y divide-border">
            {order?.events.map((e) => (
              <li className="space-y-1 py-3" key={e.id}>
                <p className="font-medium">
                  {actions[e.action] ?? e.action}
                  {e.itemId
                    ? ` · ${order.lines.find((l) => l.id === e.itemId)?.name ?? (typeof e.after["product_name"] === "string" ? e.after["product_name"] : "Articolo")}`
                    : ""}
                </p>
                <p className="text-sm text-muted-foreground">
                  {e.actor} · {new Date(e.at).toLocaleString("it-IT")}
                </p>
                {e.action === "order_change" && <p className="break-words text-sm">{String(e.after["label"] ?? "Consegna")}: Prima: {String(e.before?.["value"] ?? "—")} → {String(e.after["value"] ?? "—")}</p>}
                {(e.action === "correct" || e.action === "add") && (
                  <p className="text-sm">
                    Prima: {String(e.before?.["prepared_quantity"] ?? "—")} →{" "}
                    {String(e.after["prepared_quantity"] ?? "—")}{" "}
                    {String(e.after["unit_code"] ?? "")}
                  </p>
                )}
                {e.action === "notify" && (
                  <p className="whitespace-pre-line break-words text-sm">
                    {[
                      ...(Array.isArray(e.after["lines"]) ? e.after["lines"] : []).flatMap((l) =>
                        l && typeof l === "object" && !Array.isArray(l) && typeof l["line"] === "string"
                          ? [l["line"]]
                          : [],
                      ),
                      ...(typeof e.after["message"] === "string"
                        ? [`Messaggio: ${e.after["message"]}`]
                        : []),
                    ].join("\n")}
                  </p>
                )}
                {(e.action === "lots" || e.action === "lots_auto") && (
                  <p className="break-words text-sm" data-testid="prep-history-origin">
                    {e.action === "lots" &&
                      `Prima: ${preparationOriginLines(preparationOriginsFromJson(e.before?.["lots"])).join("; ") || "—"} → `}
                    {preparationOriginLines(preparationOriginsFromJson(e.after["lots"])).join("; ") ||
                      "nessuna"}
                  </p>
                )}
                {e.action === "danea_file" && (
                  <p className="text-sm">
                    {[
                      typeof e.after["danea_number"] === "number" ? `N. Danea ${e.after["danea_number"]}` : null,
                      e.after["redownload"] === true ? "riscarico" : null,
                      e.after["incomplete"] === true ? "ordine da completare" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {e.action === "ready" && e.after["closed_incomplete"] === true && (
                  <p className="text-sm">Chiuso con prodotti non completati</p>
                )}
                {["confirm", "correct", "add", "finish", "resume", "replace"].includes(e.action) &&
                  typeof e.after["gross_weight_kg"] === "number" && (
                    <p className="text-sm">
                      {preparationWeighingLabel(
                        {
                          grossKg: e.after["gross_weight_kg"],
                          tareKg:
                            typeof e.after["tare_weight_kg"] === "number"
                              ? e.after["tare_weight_kg"]
                              : 0,
                        },
                        typeof e.after["effective_weight_kg"] === "number"
                          ? e.after["effective_weight_kg"]
                          : null,
                      )}
                      {typeof e.after["weight_source_name"] === "string"
                        ? ` · Peso letto da ${e.after["weight_source_name"]}${e.after["weight_source_edited"] === true ? ", poi corretto a mano" : ""}`
                        : ""}
                    </p>
                  )}
                {e.action === "confirm" && (
                  <p className="text-sm">
                    {String(e.after["prepared_quantity"] ?? "—")}{" "}
                    {String(e.after["unit_code"] ?? "")} · Peso:{" "}
                    {String(e.after["effective_weight_kg"] ?? "—")} kg
                  </p>
                )}
                {e.assignedMemberId && (
                  <p className="text-xs text-muted-foreground">
                    Preparatore:{" "}
                    {members.find((m) => m.id === e.assignedMemberId)?.name ?? "Non più attivo"}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
