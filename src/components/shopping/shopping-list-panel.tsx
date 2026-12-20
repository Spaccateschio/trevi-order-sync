import { CardOrderArrows, CardOrderButton, useCompanyCardOrder } from "./company-card-order";
import { catalogLimitForAllProducts, catalogLimitForMissingReveal, matchesShoppingFilters, shoppingFiltersForMissingReveal, shoppingSortKey, visibleWhenFilteringMissing, type FilterFlag, type ProductFilterFacts, type SortKey } from "./shopping-list-filters";
import { hasEnteredQuantity, selectShoppingPrintRows, type ShoppingPrintRow } from "./shopping-list-print-data";
import { ShoppingListPrintPreview } from "./shopping-list-print-preview";
import { ShoppingToolbarButton } from "./toolbar-button";
import { confirmationQuantity, quantityHasDraft, createConfirmationGuard } from "./shopping-quantity-state";
import { finishMobileCard, toggleMobileCard, unlockSelectedProduct } from "./shopping-mobile-card-state";
import { canClearShoppingQuantities, clearCatalogQuantityDrafts, canLeaveShoppingDrafts, resolveOrdinaryList, shoppingListAcceptsDrafts, shoppingReadyState } from "./shopping-list-ready-state";
import { NEXT_PURCHASE, initialPurchaseSelection, purchaseSelectionKey, selectShoppingList, shoppingListDownloaded } from "./shopping-list-selection";
import { parseShoppingCurrent, shoppingCurrentOpensList } from "@/lib/shopping-current";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Grip,
  AlarmClock,
  AlertTriangle,
  CheckCheck,
  MoreHorizontal,
  Plus,
  LayoutGrid,
  Printer,
  Rows3,
  Search,
  SlidersHorizontal,
  Eye,
  FilePlus2,
  FilePenLine,
  FileX2,
  Star,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CopyToOwnProductsFlow, type B2BOrigin } from "./copy-to-own-products";
import { toast } from "sonner";

import { AddProductsDialog, Thumb } from "./add-products-dialog";
import { CatalogProductCard, useCatalogActions, useCatalogEntries, useCatalogImages, type CatalogEntry } from "./catalog-entries";
import { CYCLE_QUERY_KEY, EvaluationDecision, InventoryEvaluation, useEvaluationRows, useInventoryCountedRows, useSaveEvaluation, type CountedRow } from "./inventory-to-evaluate";
import { statusFromQuantity, type EvaluationStatus } from "@/lib/inventory-evaluation";
import { menuDisplayFields, useCardDisplay } from "./card-display";
import { DensityContext, useDisplayDensity } from "./use-display-density";
import { COMPACT_GRID_CLASS, DENSITY_LABEL, withoutPriceFields, type DisplayDensity } from "@/lib/display-density";
import { dragScrollX, dragScrollY } from "@/lib/drag-scroll";
import { ShoppingListCard, type StockInfo } from "./shopping-list-card";
import { MemoCatalogProductCard, MemoShoppingListCard } from "./memo-cards";
import { useStableCallbacks } from "@/lib/stable-props";
import { trackPlatformUsageClick } from "@/lib/platform-usage-tracking";
import { SupplierSplitDialog } from "./supplier-split-dialog";
import { CloseListDialog } from "./close-list-dialog";
import { GenerateOrdersDialog } from "./generate-orders-dialog";
import { MissingQuantitiesDialog } from "./missing-quantities-dialog";
import { missingQuantities, hasEmptyCompletionQuantity, catalogQuantityReview, catalogProductRequiresQuantity, type CatalogReviewProduct } from "./missing-quantities";
import { manageListExclusion } from "@/lib/order-generation.functions";
import { ListDeliveryDate, listDateLabel, useProposeListDate } from "./list-delivery-date";
import { shoppingListStatusMessage, type ShoppingListOrderStatus } from "./shopping-list-status";
import { getCompanyHasFavorites, getFavoriteProductIds, manageCompanyProductFavorite } from "@/lib/inventory-count.functions";
import { useShoppingListExtras, type RowExtras } from "./use-shopping-list-extras";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { supplierUnitIdForCode } from "@/lib/product-purchase-units";
import { dateTimeShort, parseQuantity, qty } from "@/lib/inventory";
import { addDays, localToday, useDeliveryPreferences } from "@/lib/delivery-preferences";
import { getInventoryCycleStatus, manageInventoryEvaluation } from "@/lib/inventory-cycle.functions";
import {
  ITEM_STATUS_LABEL,
  type OverviewRow,
  type ShoppingListRow,
} from "@/lib/shopping-list";
import { describeOperationalSchedule, hasTodayOverride, type OperationalScheduleRow } from "@/lib/operational-schedule";
import { TimeWheelPicker } from "@/components/company/time-wheel";
import { hasRole, useIdentity } from "@/hooks/use-identity";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  addShoppingListItems,
  assignShoppingListSupplier,
  confirmShoppingListProduct,
  manageShoppingList,
  removeShoppingListItem,
  setShoppingListItemQuantity,
  commitShoppingListItemQuantity,
  setShoppingListDirectQuota,
  setShoppingListItemNotes,
  setShoppingListItemQuantityLock,
  setShoppingCartAddedOrder,
} from "@/lib/shopping-list.functions";
import { autoAssignOverrides, parseCatalogDestination, quotaCartError, type CatalogDestination } from "@/lib/catalog-destination";
import { autoAssignItem, ITEM_COLUMNS, readMemories, type AutoAssignItemRow, type PlannedWrite } from "@/lib/shopping-auto-assign";
import { createKeyedChain, createRefreshBatcher, patchLock, patchRowQuantity } from "@/lib/shopping-optimistic";
import { shoppingInventoryTotals, type ShoppingCountRow } from "@/lib/shopping-inventory-total";
import { chooseListDestinations, createLatestQueue, deselectedFor, proposedSupplierNames } from "@/lib/supplier-memory";
import { readCardBundle, readCardDirectQuota, readCardPreference } from "@/lib/shopping-card-reads";
import { pickFromCardReads } from "@/lib/supplier-brief";
import { factsFromRow, listCounters, quotaSaveError, rowLabel, summarizeRows } from "@/lib/supplier-selection";
import { EntryCartDock } from "@/components/entry-cart/entry-cart-dock";
import { SupplierOrdersDialog } from "@/components/shopping/supplier-orders-dialog";
import { SupplierLegend, SupplierTintFrame, useSupplierColors } from "@/components/suppliers/supplier-color";
import type { ProductSupplierTone } from "@/lib/supplier-color";
import { cartKeepsSavedRow, clearEntryCartDraft, entryCartStorageKey, shoppingCardQuantityLocked, sortCartByAdded, syncCartAddedAt, readEntryCartDraft, saveEntryCartInGroups, writeEntryCartDraft, type EntryCartLine, type EntryCartMissing, type EntryCartProgress } from "@/lib/local-entry-cart";

/** Prodotto contato non ancora in Lista, mostrato con la stessa card: nessun dato della Lista inventato. */
function pendingOverviewRow(row: CountedRow): OverviewRow {
  return {
    item_id: `pending:${row.product_id}`,
    product_id: row.product_id,
    code: row.code,
    description: row.description,
    unit_code: row.unit,
    suggested_quantity: null,
    decided_quantity: null,
    change_reason: null,
    origin: "manuale",
    snapshot_available: null,
    snapshot_needed: null,
    snapshot_min_stock: null,
    snapshot_raw_need: null,
    snapshot_order_multiple: null,
    current_available: null,
    current_min_stock: null,
    current_order_multiple: null,
    current_suggested: null,
    assigned: 0,
    remaining: null,
    status: "da_assegnare",
    untranslatable: 0,
    under_minimum: 0,
    suppliers_available: 0,
    created_at: "",
  };
}

type Entry = { kind: "list" | "pending"; row: OverviewRow; extra: RowExtras | undefined; stock: StockInfo | undefined };

type Archive = { id: string; name: string; is_default: boolean };
/** «Filtra card»: decide quali prodotti si vedono. */
const FILTER_GROUPS: [string, [FilterFlag, string][]][] = [
  ["Prodotto", [["preferiti", "★ Preferiti"], ["b2b", "B2B"], ["non_b2b", "Non B2B"]]],
  ["Quantità", [["con_quantita", "Con quantità da acquistare"], ["da_controllare", "Da controllare"], ["da_confermare", "Quantità da confermare"], ["confermati", "Quantità confermata"]]],
  [
    "Fornitore / assegnazione",
    [["senza_fornitore", "Nessun fornitore assegnato / collegato"], ["da_assegnare", "Da assegnare"], ["parziale", "Parzialmente assegnati"], ["assegnata", "Assegnati"]],
  ],
  ["Ordine", [["da_ordinare", "Da ordinare"], ["in_ordine", "Già in ordine"]]],
];

function B2BBadge() {
  return (
    <span className="shrink-0 rounded border border-primary/50 bg-primary/10 px-1 text-[9px] font-semibold leading-4 text-foreground">
      B2B
    </span>
  );
}

/** Lista della Spesa operativa: suggerito e deciso separati, residuo sempre visibile. */
const EMPTY_SET = new Set<string>();

/** Bozza di una card «Non in lista»: quantità, U.M. e (facoltativa) destinazione scelta. */
type CatalogDraftValue = { raw: string; unit: string | null; dest?: CatalogDestination };

type ShoppingLocalDraft = {
  edits: Record<string, string>;
  unitEdits: Record<string, { unitId: string | null; unitCode: string | null }>;
  evalValues: Record<string, string>;
  catalogValues: Record<string, CatalogDraftValue>;
  catalogNotBuying: string[];
  errors: Record<string, string>;
  /** Momento di aggiunta al carrello per riga (millisecondi); assente nelle bozze più vecchie. */
  addedAt?: Record<string, number>;
};

function numberRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1])));
}

function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function parseShoppingLocalDraft(value: unknown): ShoppingLocalDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const units: ShoppingLocalDraft["unitEdits"] = {};
  if (raw["unitEdits"] && typeof raw["unitEdits"] === "object" && !Array.isArray(raw["unitEdits"])) {
    for (const [key, entry] of Object.entries(raw["unitEdits"])) {
      if (!entry || typeof entry !== "object") continue;
      const unit = entry as Record<string, unknown>;
      units[key] = { unitId: typeof unit["unitId"] === "string" ? unit["unitId"] : null, unitCode: typeof unit["unitCode"] === "string" ? unit["unitCode"] : null };
    }
  }
  const catalogValues: ShoppingLocalDraft["catalogValues"] = {};
  if (raw["catalogValues"] && typeof raw["catalogValues"] === "object" && !Array.isArray(raw["catalogValues"])) {
    for (const [key, entry] of Object.entries(raw["catalogValues"])) {
      if (!entry || typeof entry !== "object") continue;
      const draft = entry as Record<string, unknown>;
      if (typeof draft["raw"] !== "string") continue;
      const dest = parseCatalogDestination(draft["dest"]);
      catalogValues[key] = { raw: draft["raw"], unit: typeof draft["unit"] === "string" ? draft["unit"] : null, ...(dest ? { dest } : {}) };
    }
  }
  return {
    edits: stringRecord(raw["edits"]), unitEdits: units, evalValues: stringRecord(raw["evalValues"]), catalogValues,
    catalogNotBuying: Array.isArray(raw["catalogNotBuying"]) ? raw["catalogNotBuying"].filter((key): key is string => typeof key === "string") : [],
    errors: stringRecord(raw["errors"]), addedAt: numberRecord(raw["addedAt"]),
  };
}

type ShoppingListPanelProps = {
  companyId: string;
  initialListId?: string | null;
  /** Arrivo dal carrello in alto: filtro «Con quantità» già attivo (solo a schermo). */
  onlyWithQuantity?: boolean;
  /** Densità proposta finché l'utente non sceglie: nelle pagine vere resta «Normale». */
  defaultDensity?: DisplayDensity;
  /** Collaboratore senza prezzi: prezzo nascosto sulle card e nel menu «Visualizza dati» (solo a schermo). */
  hidePrices?: boolean;
  /** Solo a schermo: mostra soltanto questi prodotti (luoghi assegnati). null = tutti, come sempre. */
  onlyProductIds?: ReadonlySet<string> | null;
};

/** La densità scelta arriva alle card dal contesto: senza scelta e senza `defaultDensity` tutto resta come prima. */
export function ShoppingListPanel(props: ShoppingListPanelProps) {
  const { density, setDensity } = useDisplayDensity(props.defaultDensity ?? "normal");
  return (
    <DensityContext.Provider value={density}>
      <ShoppingListPanelInner {...props} density={density} setDensity={setDensity} />
    </DensityContext.Provider>
  );
}

function ShoppingListPanelInner({ companyId, initialListId = null, onlyWithQuantity = false, hidePrices = false, onlyProductIds = null, density, setDensity }: ShoppingListPanelProps & { density: DisplayDensity; setDensity: (next: DisplayDensity) => void }) {
  const cardOrder = useCompanyCardOrder(companyId);
  const queryClient = useQueryClient();
  const runList = useServerFn(manageShoppingList);
  const proposeListDate = useProposeListDate(companyId);
  const deliveryPreferences = useDeliveryPreferences(companyId);
  const [closeOpen, setCloseOpen] = useState(false);
  const [missingOpen, setMissingOpen] = useState(false);
  const [bulkCompletionBusy, setBulkCompletionBusy] = useState(false);
  const bulkCompletionRunning = useRef(false);
  const [completionContinueRequested, setCompletionContinueRequested] = useState(false);
  const runExclusion = useServerFn(manageListExclusion);
  // «Genera ordini» sostituisce «Conferma lista»; resta montato per conservare le modifiche non salvate.
  const [genOpen, setGenOpen] = useState<null | "genera" | "bozze">(null);
  const [genMounted, setGenMounted] = useState<string | null>(null);
  const [reviewCatalog, setReviewCatalog] = useState<CatalogReviewProduct[]>([]);
  const [newListOpen, setNewListOpen] = useState(false);
  const [draftLeave, setDraftLeave] = useState<{ message: string; onDiscard: () => void } | null>(null);
  const runQuantity = useServerFn(setShoppingListItemQuantity);
  const runRemove = useServerFn(removeShoppingListItem);
  const runLock = useServerFn(setShoppingListItemQuantityLock);
  const runCartOrder = useServerFn(setShoppingCartAddedOrder);
  const runItemNotes = useServerFn(setShoppingListItemNotes);
  // Note libere del prodotto: solo Liste aperte; nessun tocco a quantità, quote o ordini.
  const itemNotesMutation = useMutation({
    mutationFn: async (input: { itemId: string; notes: string | null; remember: boolean }) => {
      await runItemNotes({ data: { companyId, itemId: input.itemId, notes: input.notes, remember: input.remember } });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["shopping-extras-locks"] });
      void queryClient.invalidateQueries({ queryKey: ["product-note-preferences", companyId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Nota non salvata"),
  });
  const runConfirm = useServerFn(confirmShoppingListProduct);
  const readCycle = useServerFn(getInventoryCycleStatus);
  const runFavorite = useServerFn(manageCompanyProductFavorite);
  const readFavorites = useServerFn(getFavoriteProductIds);
  const runEvaluation = useServerFn(manageInventoryEvaluation);
  const creatingRef = useRef<Promise<string | null> | null>(null);

  const [listId, setSelectedListId] = useState<string | null>(null);
  const [selectionReady, setSelectionReady] = useState(false);
  const setListId = (id: string | null) => {
    setSelectedListId(id);
    if (identity?.userId) {
      try { window.localStorage.setItem(purchaseSelectionKey(identity.userId, companyId), id ?? NEXT_PURCHASE); } catch { /* Storage may be unavailable. */ }
    }
  };
  const [search, setSearch] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [catalogValues, setCatalogValues] = useState<Record<string, CatalogDraftValue>>({});
  const [category, setCategory] = useState("all");
  const [subcategory, setSubcategory] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [flags, setFlags] = useState<Set<FilterFlag>>(() => new Set<FilterFlag>(onlyWithQuantity ? ["con_quantita"] : []));
  useEffect(() => {
    if (onlyWithQuantity) setFlags((prev) => (prev.has("con_quantita") ? prev : new Set(prev).add("con_quantita")));
  }, [onlyWithQuantity]);
  const [sortBy] = useState<SortKey>("description");
  const [addOpen, setAddOpen] = useState(false);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [unitEdits, setUnitEdits] = useState<Record<string, { unitId: string | null; unitCode: string | null }>>({});
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
  const [mobileOpenId, setMobileOpenId] = useState<string | null>(null);
  const confirmationGuard = useRef(createConfirmationGuard());
  const [catalogDrafts, setCatalogDrafts] = useState<Set<string>>(new Set());
  // «Non acquistare» deciso con 0 + Conferma sulle card di catalogo: solo di pagina, riparte con ogni lista.
  const [catalogNotBuying, setCatalogNotBuying] = useState<Set<string>>(new Set());
  const [splitItem, setSplitItem] = useState<OverviewRow | null>(null);
  // Quantità scritte sui prodotti «Da valutare», non ancora aggiunte alla Lista.
  const [evalValues, setEvalValues] = useState<Record<string, string>>({});
  const [onlyMissing, setOnlyMissing] = useState(false);
  // Scorrendo, le icone in alto escono dallo schermo: la barra fissa offre un tasto per riaverle.
  const commandsRef = useRef<HTMLDivElement>(null);
  const [commandsOffScreen, setCommandsOffScreen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  useEffect(() => {
    const node = commandsRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      // display:none (schermi grandi) non conta come «uscito dallo schermo».
      const hidden = node.offsetParent === null;
      const inView = entry?.isIntersecting ?? true;
      setCommandsOffScreen(!hidden && !inView);
      if (hidden || inView) setCommandsOpen(false);
    }, { rootMargin: "-60px 0px 0px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  });
  const [cartErrors, setCartErrors] = useState<Record<string, string>>({});
  // Ordine di aggiunta al carrello: solo sul dispositivo finché non si conferma.
  const [cartAddedAt, setCartAddedAt] = useState<Record<string, number>>({});
  const [cartSaving, setCartSaving] = useState(false);
  const [cartProgress, setCartProgress] = useState<EntryCartProgress>(null);
  const [cartReviewSignal] = useState(0);
  const [supplierOrdersOpen, setSupplierOrdersOpen] = useState(false);
  /** Cresce a ogni «Torna indietro»: riapre «Cosa confermi» nel Carrello. */
  const [cartBackSignal, setCartBackSignal] = useState(0);
  // Card / Righe: scelta solo visuale, ricordata sul dispositivo.
  const [viewMode, setViewMode] = useState<"card" | "row">("card");
  const display = useCardDisplay(viewMode);
  // Prezzi spenti per chi guarda: il campo prezzo non arriva alle card, qualunque sia la scelta salvata.
  const shownPrefs = useMemo(() => (hidePrices ? { ...display.prefs, price: false } : display.prefs), [display.prefs, hidePrices]);
  const densityControl = (
    <div className="mb-1 grid grid-cols-2 rounded-md border border-border p-0.5" role="group" aria-label="Densità delle card">
      {(["normal", "compact"] as const).map((value) => (
        <Button key={value} type="button" size="sm" variant={density === value ? "default" : "ghost"} className="h-7 text-xs" aria-pressed={density === value} onClick={() => setDensity(value)}>
          {DENSITY_LABEL[value]}
        </Button>
      ))}
    </div>
  );
  const displayTarget = viewMode === "row" ? "righe" : "card";
  useEffect(() => {
    if (window.localStorage.getItem("shopping-list-view-mode") === "row") setViewMode("row");
  }, []);
  const changeViewMode = (mode: "card" | "row") => {
    setViewMode(mode);
    window.localStorage.setItem("shopping-list-view-mode", mode);
  };

  const archivesQuery = useQuery({
    queryKey: ["inventory-archives", companyId],
    queryFn: async (): Promise<Archive[]> => {
      const { data, error } = await supabase
        .from("danea_archives")
        .select("id, name, is_default")
        .eq("company_id", companyId)
        .eq("status", "attivo")
        .order("is_default", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Archive[];
    },
  });

  const listsQuery = useQuery({
    queryKey: ["shopping-lists", companyId],
    queryFn: async (): Promise<(ShoppingListRow & Parameters<typeof shoppingListDownloaded>[0])[]> => {
      const { data, error } = await supabase
        .from("shopping_lists")
        .select("id, name, number, status, archive_id, notes, created_at, confirmed_at, closed_at, delivery_date, purchase_orders(status, danea_exported_at, purchase_order_items(source_assignment_id)), shopping_list_items(excluded_at, decided_quantity, decided_unit_id, decided_unit_code, manual_purchase_quantity, manual_purchase_done_at, shopping_list_item_suppliers(id, deselected_at, assigned_quantity))")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as (ShoppingListRow & Parameters<typeof shoppingListDownloaded>[0])[];
    },
  });

  // Pending receipts affect only the optional inventory panel, never new purchases.
  const pendingPickupQuery = useQuery({
    queryKey: ["purchase-orders-pending-pickup", companyId],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from("purchase_orders")
        .select("id")
        .eq("company_id", companyId)
        .in("status", ["inviato", "parzialmente_consegnato"])
        .limit(1);
      if (error) throw new Error(error.message);
      return (data?.length ?? 0) > 0;
    },
  });
  // Finché la lettura non è conclusa trattiamo l'ordine come pendente: niente lampeggi di «Nuova lista».
  const pendingPickup = pendingPickupQuery.isPending ? true : (pendingPickupQuery.data ?? false);
  const [showInventoryEvaluation, setShowInventoryEvaluation] = useState(false);

  // Keep the unfiltered read available for reference cleanup; history uses its own query.
  const lists = useMemo(() => (listsQuery.data ?? []).filter((row) => !shoppingListDownloaded(row)), [listsQuery.data]);
  const cycleQuery = useQuery({
    queryKey: [CYCLE_QUERY_KEY, companyId],
    queryFn: () => readCycle({ data: { companyId } }),
  });
  const cycle = cycleQuery.data;

  // Regola aziendale del promemoria: letta e basta, si modifica solo in Azienda → Preferenze.
  const scheduleKey = ["operational-schedule", companyId, "shopping_list"];
  const scheduleQuery = useQuery({
    queryKey: scheduleKey,
    queryFn: async (): Promise<OperationalScheduleRow | null> => {
      const { data, error } = await supabase
        .from("company_operational_schedules")
        .select("schedule_type, enabled, reminder_time, override_date, override_time, monday, tuesday, wednesday, thursday, friday, saturday, sunday")
        .eq("company_id", companyId)
        .eq("schedule_type", "shopping_list")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data ?? null) as OperationalScheduleRow | null;
    },
  });

  // Eccezione «solo oggi»: solo gli amministratori, la regola standard resta in Azienda → Preferenze.
  const { data: identity } = useIdentity();
  const isAdmin = hasRole(identity, "amministratore");
  const imageEditable = isAdmin || hasRole(identity, "operatore");
  // La lista da aprire la dice il server, con la stessa regola della card Home: non dipende dal dispositivo.
  const currentListQuery = useQuery({
    queryKey: ["shopping-current-list", companyId],
    staleTime: 0, refetchOnMount: "always", retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("shopping_current_list", { _company_id: companyId });
      if (error) throw new Error(error.message);
      return parseShoppingCurrent(data);
    },
  });
  const entrySelectionRef = useRef<string | null>(null);
  useEffect(() => {
    if (!identity?.userId) return;
    const settled = Boolean(initialListId) || (currentListQuery.isFetched && !currentListQuery.isFetching) || currentListQuery.isError;
    if (!settled) return;
    // Una sola scelta per ingresso: i ricarichi successivi non spostano chi sta lavorando.
    const entryKey = `${identity.userId}:${companyId}:${initialListId ?? ""}`;
    if (entrySelectionRef.current === entryKey) return;
    entrySelectionRef.current = entryKey;
    const key = purchaseSelectionKey(identity.userId, companyId);
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(key); } catch { /* Storage may be unavailable. */ }
    const selected = initialPurchaseSelection({
      explicitId: initialListId, serverListId: shoppingCurrentOpensList(currentListQuery.data ?? null),
      serverFailed: currentListQuery.isError || (currentListQuery.data ?? null) === null, storedId: stored,
    });
    setSelectedListId(selected);
    try { window.localStorage.setItem(key, selected); } catch { /* Storage may be unavailable. */ }
    setSelectionReady(true);
  }, [identity?.userId, companyId, initialListId, currentListQuery.isFetched, currentListQuery.isFetching, currentListQuery.isError, currentListQuery.data]);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideTime, setOverrideTime] = useState("09:30");
  const overrideMutation = useMutation({
    mutationFn: async (time: string | null) => {
      const { error } = await supabase.rpc("set_shopping_list_schedule_override", {
        _company_id: companyId,
        _time: time as string,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scheduleKey });
      setOverrideOpen(false);
      toast.success("Promemoria di oggi aggiornato");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Errore nel salvataggio"),
  });

  const evaluating = Boolean(cycle?.color === "rosso" && cycle.session_id && !cycle.evaluated_at);
  // Lista già collegata all'inventario in valutazione (se ancora in lavorazione).
  const linkedList =
    lists.find((row) => row.id === cycle?.list_id && (row.status === "aperta" || row.status === "confermata")) ?? null;
  // Anteprima: inventario da valutare senza Lista collegata. Aprire la pagina non crea nulla.
  const previewMode = evaluating && !linkedList;
  const list = useMemo(
    // Un inventario precedente pendente non nasconde gli acquisti già in lavorazione.
    () => selectionReady ? selectShoppingList(lists, listId, linkedList, previewMode, listsQuery.data ?? lists) : null,
    [lists, listId, linkedList, previewMode, selectionReady, listsQuery.data],
  );
  // Una lista già scaricata da Danea si apre solo in lettura, anche se lo stato è ancora «aperta».
  const listDownloaded = Boolean(list && listsQuery.data?.some((row) => row.id === list.id && shoppingListDownloaded(row)));
  // Bozza solo sul dispositivo: una chiave distinta per persona, azienda e Lista (o prossimo acquisto).
  const draftStorageKey = identity?.userId ? entryCartStorageKey({ userId: identity.userId, companyId, area: "lista", referenceId: list?.id ?? NEXT_PURCHASE }) : null;
  const editable = list?.status === "aperta" && !listDownloaded;
  const acceptsDrafts = !listDownloaded && shoppingListAcceptsDrafts(list);
  const loadedDraftKey = useRef<string | null>(null);
  const skipDraftWriteRef = useRef(false);
  const skipAddedSyncRef = useRef(false);
  const clearShoppingDraft = useCallback(() => {
    skipDraftWriteRef.current = true;
    if (draftStorageKey) clearEntryCartDraft(window.localStorage, draftStorageKey);
    setEdits({});
    setUnitEdits({});
    setEvalValues({});
    setCatalogValues({});
    setCatalogDrafts(new Set());
    setCatalogNotBuying(new Set());
    setCartErrors({});
    setCartAddedAt({});
    setUnlockedIds(new Set());
  }, [draftStorageKey]);
  useEffect(() => {
    if (!draftStorageKey) return;
    loadedDraftKey.current = draftStorageKey;
    skipDraftWriteRef.current = true;
    skipAddedSyncRef.current = true;
    if (!acceptsDrafts) {
      clearShoppingDraft();
      return;
    }
    const restored = readEntryCartDraft(window.localStorage, draftStorageKey, parseShoppingLocalDraft);
    setEdits(restored?.edits ?? {});
    setUnitEdits(restored?.unitEdits ?? {});
    setEvalValues(restored?.evalValues ?? {});
    setCatalogValues(restored?.catalogValues ?? {});
    setCatalogNotBuying(new Set(restored?.catalogNotBuying ?? []));
    setCartErrors(restored?.errors ?? {});
    setCartAddedAt(restored?.addedAt ?? {});
    setOnlyMissing(false);
  }, [draftStorageKey, acceptsDrafts, clearShoppingDraft]);
  useEffect(() => {
    if (!acceptsDrafts || !draftStorageKey || loadedDraftKey.current !== draftStorageKey) return;
    if (skipDraftWriteRef.current) { skipDraftWriteRef.current = false; return; }
    writeEntryCartDraft<ShoppingLocalDraft>(window.localStorage, draftStorageKey, {
      edits, unitEdits, evalValues, catalogValues, catalogNotBuying: [...catalogNotBuying], errors: cartErrors, addedAt: cartAddedAt,
    });
  }, [acceptsDrafts, draftStorageKey, edits, unitEdits, evalValues, catalogValues, catalogNotBuying, cartErrors, cartAddedAt]);
  // Chi riceve ora una quantità si accoda in fondo; cambiare solo il numero non sposta la riga.
  useEffect(() => {
    const active = [
      ...Object.entries(edits).filter(([, raw]) => raw.trim()).map(([id]) => `list:${id}`),
      ...Object.entries(evalValues).filter(([, raw]) => raw.trim()).map(([id]) => `pending:${id}`),
      ...Object.entries(catalogValues).filter(([key, draft]) => draft.raw.trim() && !catalogNotBuying.has(key)).map(([key]) => `catalog:${key}`),
    ];
    // Nel passaggio in cui la bozza viene riletta i valori sono ancora quelli vecchi: si aspetta il successivo.
    if (skipAddedSyncRef.current) { skipAddedSyncRef.current = false; return; }
    setCartAddedAt((current) => syncCartAddedAt(current, active, Date.now()));
  }, [edits, evalValues, catalogValues, catalogNotBuying, draftStorageKey, acceptsDrafts, clearShoppingDraft]);
  const currentList =
    linkedList ?? lists.find((row) => row.status === "aperta") ?? lists.find((row) => row.status === "confermata") ?? null;
  const ready = shoppingReadyState(list, selectionReady ? list?.archive_id ?? archivesQuery.data?.[0]?.id ?? "" : "");
  const ordinaryCreatingRef = useRef<Promise<string | null> | null>(null);
  const ordinaryIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (listId === NEXT_PURCHASE || listsQuery.data?.some((row) => row.id === listId && shoppingListDownloaded(row))) ordinaryIdRef.current = null;
    else if (list) ordinaryIdRef.current = list.status === "aperta" ? list.id : null;
    // Keep an explicitly created id while the lists query is refreshing.
  }, [listId, list?.id, list?.status, listsQuery.data]);

  const overviewQuery = useQuery({
    queryKey: ["shopping-list-overview", list?.id],
    enabled: Boolean(list?.id),
    queryFn: async (): Promise<OverviewRow[]> => {
      const { data, error } = await supabase.rpc("shopping_list_overview", { _list_id: list!.id });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as OverviewRow[];
    },
  });

  const listOrdersQuery = useQuery({
    queryKey: ["shopping-list-status-orders", list?.id],
    enabled: Boolean(list?.id),
    queryFn: async (): Promise<ShoppingListOrderStatus[]> => {
      const { data, error } = await supabase
        .from("purchase_orders")
        .select("id, status, sent_at, seen_by_supplier_at")
        .eq("shopping_list_id", list!.id)
        .neq("status", "annullato");
      if (error) throw new Error(error.message);
      return (data ?? []) as ShoppingListOrderStatus[];
    },
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["shopping-lists", companyId] }),
      queryClient.invalidateQueries({ queryKey: ["shopping-list-overview"] }),
      queryClient.invalidateQueries({ queryKey: ["shopping-list-status-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["shopping-extras-assignments"] }),
      queryClient.invalidateQueries({ queryKey: [CYCLE_QUERY_KEY, companyId] }),
    ]);
  };

  /**
   * Unico punto che crea la Lista dall'inventario: alla prima azione che salva, crea la Lista
   * e la prende in carico (funzioni esistenti), poi restituisce l'id. Doppi clic condividono la stessa promessa.
   */
  const ensureInventoryList = (): Promise<string | null> => {
    if (linkedList) return Promise.resolve(linkedList.id);
    if (!cycle?.session_id) return Promise.resolve(null);
    if (!creatingRef.current) {
      const sessionId = cycle.session_id;
      creatingRef.current = (async () => {
        try {
          const opened = await runList({
            data: {
              companyId,
              action: "open",
              listId: null,
              archiveId: archivesQuery.data?.[0]?.id ?? null,
              name: null,
              notes: null,
            },
          });
          await proposeListDate(opened.id);
          await runEvaluation({ data: { companyId, sessionId, action: "take", listId: opened.id } });
          await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ["shopping-list-origins", companyId] })]);
          setListId(opened.id);
          return opened.id as string;
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Lista della Spesa non creata");
          return null;
        } finally {
          creatingRef.current = null;
        }
      })();
    }
    return creatingRef.current;
  };

  // Ordinary purchases never take ownership of an inventory session.
  const ensureOrdinaryList = () => resolveOrdinaryList(
    list?.status === "aperta" ? list.id : ordinaryIdRef.current,
    ordinaryCreatingRef,
    async () => {
      const archiveId = archivesQuery.data?.[0]?.id;
      if (!archiveId) throw new Error("Nessun archivio attivo");
      const opened = await runList({ data: { companyId, action: "open", listId: null, archiveId, name: null, notes: null } });
      ordinaryIdRef.current = opened.id;
      setListId(opened.id);
      await proposeListDate(opened.id);
      await refresh();
      return opened.id;
    },
  );
  const resolvePurchaseList = () => ready.ordinaryPreview ? ensureOrdinaryList() : ensureInventoryList();

  const listMutation = useMutation({
    mutationFn: (action: "open" | "confirm" | "close" | "cancel") =>
      runList({
        data: {
          companyId,
          action,
          listId: action === "open" ? null : (list?.id ?? null),
          archiveId: action === "open" ? (archivesQuery.data?.[0]?.id ?? null) : null,
          name: null,
          notes: null,
        },
      }),
    onSuccess: async (result, action) => {
      if (action === "open") await proposeListDate(result.id);
      else clearShoppingDraft();
      await refresh();
      if (action === "open") setListId(result.id);
      toast.success(
        action === "open"
          ? "Lista aperta"
          : action === "confirm"
            ? "Lista confermata"
            : action === "close"
              ? "Lista chiusa"
              : "Lista annullata",
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });

  /**
   * Nuova Lista straordinaria con riempimento iniziale a scelta:
   * «preferiti» / «tutti» aggiungono i prodotti con quantità vuota e origine «manuale»;
   * «vuota» lascia la lista vuota come prima. La data proposta resta quella delle preferenze.
   */
  const runAddItems = useServerFn(addShoppingListItems);
  const createListMutation = useMutation({
    mutationFn: async (mode: "preferiti" | "tutti" | "vuota") => {
      const archiveId = archivesQuery.data?.[0]?.id ?? null;
      const opened = await runList({
        data: { companyId, action: "open", listId: null, archiveId, name: null, notes: null },
      });
      await proposeListDate(opened.id);
      if (mode !== "vuota") {
        let productIds: string[] = [];
        if (mode === "preferiti") {
          const { data, error } = await supabase
            .from("company_product_favorites")
            .select("product_id")
            .eq("company_id", companyId);
          if (error) throw new Error(error.message);
          productIds = ((data ?? []) as { product_id: string }[]).map((row) => row.product_id);
        } else {
          if (!archiveId) throw new Error("Nessun archivio attivo");
          const { data, error } = await supabase
            .from("products")
            .select("id")
            .eq("company_id", companyId)
            .eq("archive_id", archiveId)
            .order("code");
          if (error) throw new Error(error.message);
          productIds = ((data ?? []) as { id: string }[]).map((row) => row.id);
        }
        // La funzione accetta al massimo 500 righe per chiamata: suddivido in blocchi.
        for (let i = 0; i < productIds.length; i += 500) {
          await runAddItems({
            data: {
              companyId,
              listId: opened.id,
              items: productIds.slice(i, i + 500).map((product_id) => ({ product_id, origin: "manuale" as const })),
              replaceExisting: false,
            },
          });
        }
      }
      return { id: opened.id as string, mode };
    },
    onSuccess: async (result) => {
      setNewListOpen(false);
      await refresh();
      setListId(result.id);
      toast.success(
        result.mode === "vuota"
          ? "Lista aperta"
          : result.mode === "preferiti"
            ? "Lista aperta con i prodotti preferiti"
            : "Lista aperta con tutti i prodotti",
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const quantityMutation = useMutation({
    mutationFn: (input: { itemId: string; quantity: number | null; unitId?: string | null; unitCode?: string | null }) => {
      // Se non indicata, resta la U.M. già scelta: la quantità non cambia mai U.M. da sola.
      const current = extras.get(input.itemId);
      const unitId = input.unitId !== undefined ? input.unitId : (current?.decidedUnitId ?? null);
      const unitCode = input.unitCode !== undefined ? input.unitCode : (current?.decidedUnitCode ?? null);
      return runQuantity({
        data: {
          companyId,
          itemId: input.itemId,
          decidedQuantity: input.quantity,
          reason: "Modifica manuale dell'operatore",
          notes: null,
          decidedUnitId: unitId,
          decidedUnitCode: unitCode,
        },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["shopping-extras-locks"] });
      await refresh();
      toast.success("Quantità aggiornata: il suggerito resta registrato");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeMutation = useMutation({
    mutationFn: (itemId: string) => runRemove({ data: { companyId, itemId } }),
    onSuccess: async () => {
      await refresh();
      toast.success("Riga rimossa");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const allRows = list ? overviewQuery.data ?? [] : [];

  // Memoria «Come l'ultima volta»: ultima Lista chiusa della stessa azienda, sola lettura (mai quantità).
  const memoryProductIds = useMemo(() => [...new Set(allRows.map((r) => r.product_id))].sort(), [allRows]);
  const memoryQuery = useQuery({
    queryKey: ["shopping-supplier-memory", companyId, memoryProductIds],
    enabled: memoryProductIds.length > 0,
    queryFn: () => readMemories(companyId, memoryProductIds),
    staleTime: 60_000,
  });


  // Ultimo conteggio e giacenza per le card: sola lettura, stessa fonte dell'Inventario.
  const listStockProductIds = useMemo(() => [...new Set(allRows.map((row) => row.product_id))].sort(), [allRows]);

  // «Copia nei miei prodotti»: solo amministratori e solo card nate da un articolo B2B (created_from_product_id).
  const b2bOriginQuery = useQuery({
    queryKey: ["shopping-b2b-origin", companyId, listStockProductIds],
    enabled: isAdmin && listStockProductIds.length > 0,
    queryFn: async () => {
      const map = new Map<string, B2BOrigin>();
      for (let i = 0; i < listStockProductIds.length; i += 300) {
        const { data, error } = await supabase
          .from("products")
          .select("id, created_from_product_id, created_from_company_id")
          .in("id", listStockProductIds.slice(i, i + 300))
          .not("created_from_product_id", "is", null);
        if (error) throw new Error(error.message);
        for (const p of data ?? []) {
          if (p.created_from_product_id && p.created_from_company_id) {
            map.set(p.id, { sellerProductId: p.created_from_product_id, sellerCompanyId: p.created_from_company_id });
          }
        }
      }
      return map;
    },
  });
  const [copyOrigin, setCopyOrigin] = useState<B2BOrigin | null>(null);
  const closeCopy = useCallback(() => setCopyOrigin(null), []);
  const copyHandler = (productId: string) => {
    const origin = isAdmin ? b2bOriginQuery.data?.get(productId) : undefined;
    return origin ? () => setCopyOrigin(origin) : undefined;
  };

  const favoriteMutation = useMutation({
    mutationFn: (input: { productId: string; favorite: boolean }) =>
      runFavorite({ data: { companyId, productId: input.productId, favorite: input.favorite } }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shopping-extras-favorites", companyId] }),
        queryClient.invalidateQueries({ queryKey: ["inventario-preferiti-prodotti"] }),
        queryClient.invalidateQueries({ queryKey: ["catalogo-preferiti"] }),
        queryClient.invalidateQueries({ queryKey: ["company-has-favorites", companyId] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  // Con almeno un preferito la Lista si apre filtrata sui preferiti; il filtro resta disattivabile.
  const readHasFavorites = useServerFn(getCompanyHasFavorites);
  const hasFavoritesQuery = useQuery({
    queryKey: ["company-has-favorites", companyId],
    staleTime: 60 * 1000,
    queryFn: () => readHasFavorites({ data: { companyId } }),
  });
  const favoritesDefaultedRef = useRef(false);
  useEffect(() => {
    if (hasFavoritesQuery.data === true && !favoritesDefaultedRef.current) {
      favoritesDefaultedRef.current = true;
      setFlags((prev) => new Set(prev).add("preferiti"));
    }
  }, [hasFavoritesQuery.data]);
  const { extras, b2bSupplierIds } = useShoppingListExtras(companyId, list?.id ?? null, allRows);
  // Righe sbloccate da una modifica all'inventario: la Lista si apre su «Da controllare» al posto dei Preferiti.
  const recheckCount = useMemo(
    () => [...extras.values()].filter((e) => e.inventoryChangedAt && e.orderState !== "ordinato").length,
    [extras],
  );
  const recheckDefaultedRef = useRef(false);
  useEffect(() => {
    if (recheckCount > 0 && !recheckDefaultedRef.current) {
      recheckDefaultedRef.current = true;
      setFlags((prev) => {
        const next = new Set(prev);
        next.delete("preferiti");
        next.add("da_controllare");
        return next;
      });
    }
  }, [recheckCount]);
  // Raccolta unica: i prodotti contati non ancora in Lista compaiono una sola volta, con la stessa card.
  const showPending = Boolean(
    selectionReady && listId !== NEXT_PURCHASE && evaluating && cycle && !cycle.evaluated_at && (!list || list.id === linkedList?.id) &&
      (!pendingPickup || showInventoryEvaluation),
  );
  const { allCounted, images: countedImages } = useInventoryCountedRows(companyId, showPending ? (cycle?.session_id ?? null) : null);
  const savedEvaluations = useEvaluationRows(showPending ? (cycle?.session_id ?? null) : null);
  const saveEvaluation = useSaveEvaluation(cycle?.session_id ?? null);
  const listProductIds = useMemo(
    () => new Set(linkedList && list?.id === linkedList.id ? allRows.map((row) => row.product_id) : []),
    [allRows, linkedList, list?.id],
  );
  const pendingProductIds = useMemo(
    () => (showPending ? [...new Set(allCounted.map((row) => row.product_id))].sort() : []),
    [showPending, allCounted],
  );
  // Stesso Preferito dell'Inventario anche per i prodotti «Da valutare».
  const pendingFavoritesQuery = useQuery({
    queryKey: ["shopping-extras-favorites", companyId, "pending", pendingProductIds],
    enabled: pendingProductIds.length > 0,
    queryFn: async () => new Set(await readFavorites({ data: { companyId, productIds: pendingProductIds } })),
  });
  const pendingFavorites = pendingFavoritesQuery.data ?? EMPTY_SET;
  // Tutta l'anagrafica fornitori e, per prodotto, i fornitori associati (per il filtro).
  const supplierRecordsQuery = useQuery({
    queryKey: ["shopping-filter-suppliers", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("supplier_records")
        .select("id, legal_name")
        .eq("buyer_company_id", companyId)
        .order("legal_name");
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; legal_name: string }[];
    },
  });
  const productLinksQuery = useQuery({
    queryKey: ["shopping-filter-links", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_supplier_links")
        .select("product_id, supplier_record_id")
        .eq("company_id", companyId)
        .eq("is_active", true);
      if (error) throw new Error(error.message);
      const map = new Map<string, Set<string>>();
      for (const link of data ?? []) {
        const set = map.get(link.product_id as string) ?? new Set<string>();
        set.add(link.supplier_record_id as string);
        map.set(link.product_id as string, set);
      }
      return map;
    },
  });
  const pendingEntries = useMemo<Entry[]>(
    () =>
      showPending
        ? allCounted
            .filter((row) => !listProductIds.has(row.product_id))
            .map((row) => ({
              kind: "pending" as const,
              row: pendingOverviewRow(row),
              extra: {
                category: row.category,
                imageUrl: countedImages.get(row.product_id) ?? null,
                isFavorite: pendingFavorites.has(row.product_id),
                suppliers: [], deselectedLinks: [],
                orderState: null as unknown as RowExtras["orderState"],
                orderSent: false,
                orderNumbers: [],
                lockedAt: null,
                inventoryChangedAt: null,
                inventoryPreviousQuantity: null,
                decidedUnitId: null,
                decidedUnitCode: null,
                itemNotes: null,
              },
              stock: { lastQuantity: row.counted, lastUnit: row.unit, lastAt: null, stock: row.stock, stockUnit: row.stockUnit },
            }))
        : [],
    [showPending, allCounted, listProductIds, countedImages, pendingFavorites],
  );
  const supplierOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const record of supplierRecordsQuery.data ?? []) map.set(record.id, record.legal_name);
    for (const row of extras.values()) for (const supplier of row.suppliers) map.set(supplier.supplierRecordId, supplier.name);
    return [...map.entries()].sort((left, right) => left[1].localeCompare(right[1], "it"));
  }, [extras, supplierRecordsQuery.data]);

  const excludedQuery = useQuery({
    queryKey: ["shopping-list-excluded", list?.id ?? null],
    enabled: Boolean(list?.id),
    queryFn: async () => {
      if (!list) return new Set<string>();
      const { data, error } = await supabase.from("shopping_list_items").select("id").eq("list_id", list.id).not("excluded_at", "is", null);
      if (error) throw new Error(error.message);
      return new Set((data ?? []).map((r) => r.id as string));
    },
  });
  const filters = { search, category, subcategory, supplier: supplierFilter, flags };
  const entryFacts = ({ row, kind, extra }: Entry): ProductFilterFacts => {
    const linked = catalog.entries.find((p) => p.ownProductId === row.product_id);
    const suppliers = extra?.suppliers ?? [];
    const nonPurchase = kind === "pending" ? savedEvaluations.get(row.product_id)?.status === "non_acquistare" : excludedQuery.data?.has(row.item_id) ?? false;
    const draft = kind === "pending" ? Boolean(evalValues[row.product_id]?.trim()) : unlockedIds.has(row.item_id) || Boolean(unitEdits[row.item_id]) || quantityHasDraft(edits[row.item_id], row.decided_quantity === null ? null : Number(row.decided_quantity));
    const raw = kind === "pending" ? evalValues[row.product_id] : edits[row.item_id];
    return {
      quantity: raw !== undefined ? parseQuantity(raw) : row.decided_quantity === null ? null : Number(row.decided_quantity),
      id: row.item_id, code: row.code, description: row.description, category: extra?.category ?? linked?.category ?? null,
      subcategory: extra?.subcategory ?? linked?.subcategory ?? null,
      supplierIds: [...new Set([...suppliers.map((p) => p.supplierRecordId), ...(linked?.supplierRecordIds ?? []), ...(productLinksQuery.data?.get(row.product_id) ?? [])])],
      supplierNames: [...new Set([...suppliers.map((p) => p.name), ...(linked?.supplierNames ?? [])])],
      favorite: Boolean(extra?.isFavorite), b2b: Boolean(linked?.hasB2b || suppliers.some((p) => p.isB2B)),
      nonB2b: Boolean(linked?.hasNonB2b || suppliers.some((p) => !p.isB2B)),
      assignment: kind === "list" && !nonPurchase ? row.status : null,
      ordered: extra?.orderState === "ordinato", confirmed: Boolean(extra?.lockedAt) && !draft,
      needsCheck: Boolean(extra?.inventoryChangedAt), nonPurchase,
    };
  };
  const catalogFacts = (p: CatalogEntry): ProductFilterFacts => ({
    quantity: parseQuantity(catalogValues[p.key]?.raw ?? ""),
    id: p.key, code: p.code, description: p.description, category: p.category, subcategory: p.subcategory,
    supplierIds: p.supplierRecordIds, supplierNames: p.supplierNames,
    favorite: Boolean(p.ownProductId && catalog.favorites.has(p.ownProductId)),
    b2b: p.hasB2b, nonB2b: p.hasNonB2b, assignment: null, ordered: false,
    confirmed: false, needsCheck: false, nonPurchase: catalogNotBuying.has(p.key),
  });
  // ★ Preferiti spento: stessa vista, alimentata anche dai prodotti propri e dai cataloghi B2B (sola lettura).
  const catalogArchiveId = list?.archive_id ?? archivesQuery.data?.[0]?.id ?? "";
  const showCatalog = ready.showProducts;
  // Caricato anche con ★ Preferiti attivo: serve al contatore «Prodotti» (le card restano nascoste).
  const catalog = useCatalogEntries({ companyId, archiveId: catalogArchiveId, enabled: ready.showProducts });
  const stockProductIds = useMemo(() => [...new Set([...allRows.map((row) => row.product_id), ...catalog.entries.flatMap((entry) => entry.ownProductId ? [entry.ownProductId] : [])])].sort(), [allRows, catalog.entries]);
  const stockQuery = useQuery({
    queryKey: ["shopping-card-stock", companyId, catalogArchiveId, stockProductIds],
    enabled: Boolean(catalogArchiveId) && stockProductIds.length > 0,
    queryFn: async () => {
      const result = new Map<string, StockInfo>();
      const { data: counts, error } = await supabase
        .from("inventory_counts")
        .select("product_id, session_id, location_id, counted_quantity, unit_code, counted_at")
        .eq("company_id", companyId)
        .in("product_id", stockProductIds)
        .order("counted_at", { ascending: false });
      if (error) throw new Error(error.message);
      const locations = new Set<string>();
      const countRows: ShoppingCountRow[] = [];
      for (const count of (counts ?? []) as { product_id: string; session_id: string; location_id: string; counted_quantity: number | null; unit_code: string | null; counted_at: string }[]) {
        locations.add(count.location_id);
        countRows.push({ product_id: count.product_id, session_id: count.session_id, location_id: count.location_id, counted_quantity: count.counted_quantity, unit_code: count.unit_code, counted_at: count.counted_at });
        if (result.has(count.product_id)) continue;
        result.set(count.product_id, {
          lastQuantity: Number(count.counted_quantity),
          lastUnit: count.unit_code,
          lastAt: count.counted_at,
          stock: null,
          stockUnit: null,
        });
      }
      // Totale contato del prodotto, con la stessa regola dell'intestazione dell'Inventario: sola presentazione.
      for (const [productId, total] of shoppingInventoryTotals(countRows)) {
        const info = result.get(productId);
        if (!info) continue;
        info.total = total.total;
        info.totalUnit = total.unit;
        info.totalReason = total.reason;
        info.totalCards = total.countedCards;
      }
      // U.M. di magazzino del prodotto: la giacenza di inventory_location_stock_list è sempre espressa in questa.
      const { data: prods, error: productError } = await supabase.from("products").select("id, stock_unit_id").in("id", stockProductIds);
      if (productError) throw new Error(productError.message);
      const unitIds = new Set<string>();
      for (const product of (prods ?? []) as { id: string; stock_unit_id: string | null }[]) {
        if (product.stock_unit_id) unitIds.add(product.stock_unit_id);
      }
      const unitCodes = new Map<string, string>();
      if (unitIds.size > 0) {
        const { data: units, error: unitError } = await supabase.from("units_of_measure").select("id, code").in("id", [...unitIds]);
        if (unitError) throw new Error(unitError.message);
        for (const unit of (units ?? []) as { id: string; code: string }[]) unitCodes.set(unit.id, unit.code);
      }
      for (const product of (prods ?? []) as { id: string; stock_unit_id: string | null }[]) {
        const info = result.get(product.id);
        if (info) info.stockUnit = product.stock_unit_id ? unitCodes.get(product.stock_unit_id) ?? null : null;
      }
      const stockLists = await Promise.all([...locations].map(async (locationId) => {
        const { data, error } = await supabase.rpc("inventory_location_stock_list", {
          _company_id: companyId,
          _archive_id: catalogArchiveId,
          _location_id: locationId,
        });
        if (error) throw new Error(error.message);
        return data ?? [];
      }));
      for (const stock of stockLists) {
        for (const entry of stock as { product_id: string; has_count: boolean; quantity: number }[]) {
          const info = result.get(entry.product_id);
          if (info && entry.has_count) info.stock = (info.stock ?? 0) + Number(entry.quantity);
        }
      }
      return result;
    },
  });

  const catalogActions = useCatalogActions({ companyId, listId: list?.id ?? null, resolveListId: resolvePurchaseList });
  const [catalogLimit, setCatalogLimit] = useState(60);
  const categories = [...new Set([...extras.values()].map((r) => r.category).concat(pendingEntries.map((p) => p.extra?.category ?? null), catalog.entries.map((p) => p.category)).filter((c): c is string => Boolean(c)))].sort((a, b) => a.localeCompare(b, "it"));
  const allEntries: Entry[] = [...allRows.map((row) => ({ kind: "list" as const, row, extra: extras.get(row.item_id), stock: stockQuery.data?.get(row.product_id) })), ...pendingEntries];
  const shown = new Set([...allRows.map((r) => r.product_id), ...pendingEntries.map((p) => p.row.product_id)]);
  // Menu «cosa vedere»: solo voci che hanno effetto sui prodotti a schermo.
  const displayFields = withoutPriceFields(menuDisplayFields(viewMode, { listCards: allEntries.length > 0, readOnlyCards: !(editable || previewMode) }), hidePrices, ["price"]);
  const availableCatalog = showCatalog ? catalog.entries.filter((p) => !p.ownProductId || !shown.has(p.ownProductId)) : [];
  const isEntryMissing = (entry: Entry) => {
    if (entry.kind === "list" && (excludedQuery.data?.has(entry.row.item_id) || entry.row.decided_quantity !== null)) return false;
    if (entry.kind === "pending") {
      const evaluation = savedEvaluations.get(entry.row.product_id);
      if (evaluation?.status === "non_acquistare" || evaluation?.decided_quantity !== null && evaluation?.decided_quantity !== undefined) return false;
    }
    const raw = entry.kind === "pending" ? evalValues[entry.row.product_id] : edits[entry.row.item_id];
    return raw === undefined || !raw.trim() || parseQuantity(raw) === null;
  };
  const isCatalogMissing = (entry: CatalogEntry) => {
    if (catalogNotBuying.has(entry.key)) return false;
    const raw = catalogValues[entry.key]?.raw;
    return raw === undefined || !raw.trim() || parseQuantity(raw) === null;
  };
  const missingEntries = allEntries.filter(isEntryMissing);
  const requiredCatalog = availableCatalog.filter((entry) => catalogProductRequiresQuantity(entry, catalog.favorites));
  const missingCatalog = requiredCatalog.filter(isCatalogMissing);
  const missingEntryIds = new Set(missingEntries.map((entry) => entry.row.item_id));
  const missingCatalogKeys = new Set(missingCatalog.map((entry) => entry.key));
  const entries = allEntries.filter((entry) => {
    const hasLocalDraft = entry.kind === "pending"
      ? evalValues[entry.row.product_id] !== undefined
      : edits[entry.row.item_id] !== undefined || Boolean(unitEdits[entry.row.item_id]);
    return matchesShoppingFilters(entryFacts(entry), filters)
      && visibleWhenFilteringMissing(onlyMissing, missingEntryIds.has(entry.row.item_id), hasLocalDraft);
  });
  const subcategories = [...new Set([...allEntries.map((entry) => entryFacts(entry)), ...availableCatalog.map(catalogFacts)].filter((p) => category === "all" || p.category === category).flatMap((p) => p.subcategory ? [p.subcategory] : []))].sort((a, b) => a.localeCompare(b, "it"));
  const catalogFiltered = availableCatalog.filter((entry) => matchesShoppingFilters(catalogFacts(entry), filters)
    && visibleWhenFilteringMissing(onlyMissing, missingCatalogKeys.has(entry.key), catalogValues[entry.key] !== undefined));
  // Exclusions must be read before filtering (also used by print); no writes.
  // Un solo ordinamento per card della Lista e prodotti non in lista: la stella non sposta nulla.
  const merged = (() => {
    type Item = { kind: "entry"; value: Entry; sortKey: string } | { kind: "catalog"; value: CatalogEntry; sortKey: string };
    const entryKey = (e: Entry) => shoppingSortKey(entryFacts(e), sortBy);
    const catKey = (p: CatalogEntry) => shoppingSortKey(catalogFacts(p), sortBy);
    const items: Item[] = [
      ...entries.map((value) => ({ kind: "entry" as const, value, sortKey: entryKey(value) })),
      ...catalogFiltered.map((value) => ({ kind: "catalog" as const, value, sortKey: catKey(value) })),
    ];
    const ordered = cardOrder.sort(items, (item) => {
      const facts = item.kind === "entry" ? entryFacts(item.value) : catalogFacts(item.value);
      return { id: item.kind === "entry" ? item.value.row.product_id : item.value.ownProductId ?? item.value.key, name: facts.description ?? facts.code, category: facts.category ?? "Senza categoria", sector: "", supplier: facts.supplierNames.join(" · ") || "Acquisto diretto" };
    });
    // Limite solo sui prodotti non in lista: le card della Lista si vedono sempre tutte.
    let count = 0;
    return ordered.filter((item) => item.kind === "entry" || ++count <= catalogLimit);
  })();
  const catalogHidden = Math.max(0, catalogFiltered.length - catalogLimit);
  // Colore fornitore: solo presentazione, letture condivise per pagina.
  const supplierColors = useSupplierColors(companyId);
  const [supplierTintFilter, setSupplierTintFilter] = useState<string | null>(null);
  const itemDirectPurchase = (item: (typeof merged)[number]): boolean => item.kind === "catalog"
    ? Boolean(catalogValues[item.value.key]?.dest?.direct) || (supplierColors.ready && itemTones(item).length === 0)
    : Number(item.value.extra?.directPurchaseQuantity ?? 0) > 0 || (supplierColors.ready && item.value.row.suppliers_available === 0);
  const itemTones = (item: (typeof merged)[number]): ProductSupplierTone[] => {
    if (item.kind === "catalog") {
      const destination = catalogValues[item.value.key]?.dest;
      if (destination?.direct && !destination.labels.some((name) => name !== "Acquisto diretto")) return [];
      const own = supplierColors.tonesFor(item.value.ownProductId);
      if (own.length) return own;
      const byName = supplierColors.toneByName(item.value.supplierNames[0]);
      return byName ? [byName] : [];
    }
    if (Number(item.value.extra?.directPurchaseQuantity ?? 0) > 0 && !item.value.extra?.suppliers.length) return [];
    return supplierColors.tonesFor(item.value.row.product_id, (item.value.extra?.suppliers ?? []).map((s) => ({ recordId: s.supplierRecordId, quantity: s.purchaseQuantity ?? s.quantity })));
  };
  const legendTones = (() => {
    const seen = new Map<string, ProductSupplierTone>();
    for (const item of merged) for (const t of itemTones(item)) seen.set(t.recordId, t);
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "it"));
  })();
  // Luoghi assegnati (solo a schermo): fuori dall'elenco il prodotto non si vede; nessuna riga viene toccata.
  const scopedItems = onlyProductIds
    ? merged.filter((item) => onlyProductIds.has(item.kind === "catalog" ? (item.value.ownProductId ?? "") : item.value.row.product_id))
    : merged;
  const shownItems = supplierTintFilter ? scopedItems.filter((item) => itemTones(item).some((t) => t.recordId === supplierTintFilter)) : scopedItems;
  const catalogImages = useCatalogImages(merged.filter((i) => i.kind === "catalog").map((i) => i.value as CatalogEntry));

  const allPrintRows: ShoppingPrintRow[] = [
    ...allEntries.map((e): ShoppingPrintRow => {
      const f = entryFacts(e); const raw = e.kind === "pending" ? evalValues[e.row.product_id] : edits[e.row.item_id];
      return { ...f, stock: e.stock?.stock ?? null, stockUnit: e.stock?.stockUnit ?? null,
        quantity: raw !== undefined ? parseQuantity(raw) : e.row.decided_quantity === null ? null : Number(e.row.decided_quantity),
        quantityUnit: unitEdits[e.row.item_id]?.unitCode ?? e.extra?.decidedUnitCode ?? e.row.unit_code,
        draft: !f.nonPurchase && (e.kind === "pending" ? Boolean(raw?.trim()) : quantityHasDraft(raw, e.row.decided_quantity === null ? null : Number(e.row.decided_quantity)) || unlockedIds.has(e.row.item_id) || Boolean(unitEdits[e.row.item_id])),
        state: f.nonPurchase ? "Non acquistare" : e.kind === "pending" ? "Da valutare" : `${ITEM_STATUS_LABEL[e.row.status]}${f.ordered ? " · Già in ordine" : ""}`,
        splits: (e.extra?.suppliers ?? []).map((p) => `${p.name} · ${p.purchaseQuantity === null ? "—" : qty(p.purchaseQuantity)} ${p.purchaseUnitCode ?? ""}`),
      };
    }),
    ...availableCatalog.map((p): ShoppingPrintRow => ({ ...catalogFacts(p), stock: null, stockUnit: null,
      quantity: parseQuantity(catalogValues[p.key]?.raw ?? ""), quantityUnit: catalogValues[p.key]?.unit ?? p.defaultUnit ?? p.unitCodes[0] ?? null,
      draft: Boolean(catalogValues[p.key]?.raw.trim()) && !catalogNotBuying.has(p.key),
      state: catalogNotBuying.has(p.key) ? "Non acquistare" : "Non in lista", splits: [],
    })),
  ];
  const printRows = selectShoppingPrintRows(allPrintRows, filters, sortBy);
  /** «Solo con quantità inserite» ignora i filtri (anche Preferiti): tutti i prodotti con quantità scritta. */
  const quantityPrintRows = selectShoppingPrintRows(allPrintRows.filter(hasEnteredQuantity), { search: "", category: "all", supplier: "all", flags: new Set() }, sortBy);
  const printFilterLabels = [
    ...FILTER_GROUPS.flatMap(([, group]) => group).filter(([flag]) => flags.has(flag)).map(([, label]) => label),
    ...(subcategory !== "all" ? [`Sottocategoria: ${subcategory}`] : []),
    ...(search.trim() ? [`Ricerca: ${search.trim()}`] : []), ...(category !== "all" ? [`Categoria: ${category}`] : []),
    ...(supplierFilter !== "all" ? [`Fornitore: ${supplierOptions.find(([id]) => id === supplierFilter)?.[1] ?? "—"}`] : []),
  ];

  // Riepilogo sull'intera Lista (mai sui filtri): ogni prodotto in un solo stato; esclusi a parte.
  const summary = useMemo(() => {
    const s = summarizeRows(
      allRows.map((row) => factsFromRow(row, Boolean(extras.get(row.item_id)?.lockedAt), excludedQuery.data?.has(row.item_id) ?? false)),
    );
    return { ...s, open: s.toFix, visible: entries.length };
  }, [allRows, extras, excludedQuery.data, entries.length]);
  // Preferiti dell'azienda (tutti, indipendenti dal filtro): stessa chiave invalidata quando cambia una stella prodotto.
  const allFavoritesQuery = useQuery({
    queryKey: ["shopping-extras-favorites", companyId, "all-counter"],
    queryFn: async () => {
      const { data, error } = await supabase.from("company_product_favorites").select("product_id").eq("company_id", companyId);
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => r.product_id as string);
    },
  });
  const counters = useMemo(() => {
    const productIds = new Set<string>(allRows.map((r) => r.product_id));
    for (const e of catalog.entries) productIds.add(e.ownProductId ?? `cat:${e.key}`);
    return listCounters({
      catalogTotal: productIds.size,
      favoriteIds: allFavoritesQuery.data ?? [],
      rows: allRows.map((r) => ({
        productId: r.product_id,
        quantity: r.decided_quantity === null ? null : Number(r.decided_quantity),
        excluded: excludedQuery.data?.has(r.item_id) ?? false,
      })),
    });
  }, [allRows, catalog.entries, allFavoritesQuery.data, excludedQuery.data]);
  // La Lista si conferma solo con ogni prodotto ripartito: prima si spiega, poi il database verifica comunque.
  const confirmBlocked = summary.open > 0;
  const confirmBlockedTitle = confirmBlocked
    ? `${summary.open} prodott${summary.open === 1 ? "o" : "i"} senza fornitore, quantità e U.M. d'acquisto`
    : undefined;
  const activeFilters = flags.size + (subcategory !== "all" ? 1 : 0) + (category !== "all" ? 1 : 0) + (supplierFilter !== "all" ? 1 : 0);
  const hiddenFields = display.changed;
  const resetFilters = () => {
    setOnlyMissing(false);
    setFlags(new Set());
    setCategory("all");
    setSubcategory("all");
    setSupplierFilter("all");
    setSearch("");
  };
  const toggleFlag = (flag: FilterFlag, checked: boolean) =>
    setFlags((current) => {
      const next = new Set(current);
      if (checked) next.add(flag);
      else next.delete(flag);
      return next;
    });

  const suppliersCell = (row: OverviewRow) => {
    const suppliers = extras.get(row.item_id)?.suppliers ?? [];
    if (!suppliers.length) return <span className="text-muted-foreground">Nessun fornitore</span>;
    return (
      <span className="flex flex-col leading-tight">
        {suppliers.map((supplier) => (
          <span key={supplier.linkId} className="flex items-center gap-1 truncate">
            <span className="truncate">{supplier.name}</span>
            <span className="shrink-0 text-muted-foreground">
              · {supplier.quantity === null
                ? `${supplier.purchaseQuantity === null ? "—" : qty(supplier.purchaseQuantity)} ${supplier.purchaseUnitCode ?? ""}`
                : `${qty(supplier.quantity)} ${row.unit_code ?? ""}`}
            </span>
            {supplier.isB2B ? <B2BBadge /> : null}
          </span>
        ))}
      </span>
    );
  };
  const notesOf = (row: OverviewRow) =>
    (extras.get(row.item_id)?.suppliers ?? []).map((s) => s.notes).filter(Boolean).join(" · ");
  const orderBadge = (row: OverviewRow) => {
    const state = extras.get(row.item_id)?.orderState;
    if (state === "ordinato") return <Badge variant="default" className="px-1 py-0 text-[10px]">In ordine</Badge>;
    if (state === "in_parte") return <Badge variant="secondary" className="px-1 py-0 text-[10px]">In parte in ordine</Badge>;
    return null;
  };
  // Conferma automatica: uscendo dal campo, con Invio o con i tasti rapidi la quantità si salva e si conferma.
  const commitRaw = (row: OverviewRow, raw: string | undefined) => {
    if (raw === undefined) return;
    if (raw.trim() === "") return commitQuantity(row.item_id, { quantity: null });
    const value = parseQuantity(raw);
    if (value === null || value < 0) {
      toast.error("Quantità non valida");
      return;
    }
    return commitQuantity(row.item_id, { quantity: value > 0 ? value : null });
  };
  const stable = useStableCallbacks();
  const quantityInput = (row: OverviewRow, className: string) => (
    <Input
      className={className}
      inputMode="decimal"
      disabled={!editable || savingIds.has(row.item_id)}
      value={edits[row.item_id] ?? (row.decided_quantity === null ? "" : String(row.decided_quantity))}
      aria-label={`Quantità decisa ${row.code}`}
      onFocus={stable(`${row.item_id}:qi:onFocus`, (event) => event.currentTarget.select())}
      onClick={stable(`${row.item_id}:qi:onClick`, (event) => event.currentTarget.select())}
      onChange={stable(`${row.item_id}:qi:onChange`, (event) => setEdits((current) => ({ ...current, [row.item_id]: event.target.value })))}
      onKeyDown={stable(`${row.item_id}:qi:onKeyDown`, (event) => {
        if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
      })}
    />
  );

  // «Da valutare»: la quantità viene salvata nel database uscendo dal campo (decisione persistente).
  const persistPending = (productId: string, raw: string) => {
    const text = raw.trim();
    const quantity = text ? parseQuantity(text) : null;
    if (text && (quantity === null || quantity <= 0)) return;
    const current = savedEvaluations.get(productId);
    if (!text && current?.status === "non_acquistare") return;
    const next = statusFromQuantity(quantity);
    if ((current?.status ?? "da_valutare") === next.status && (current?.decided_quantity ?? null) === next.quantity) return;
    saveEvaluation.mutate({ productId, ...next });
  };
  const decidePending = (productId: string, status: EvaluationStatus) => {
    setEvalValues((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
    saveEvaluation.mutate({ productId, status, quantity: null });
  };
  const pendingInput = (row: OverviewRow) => (
    <span className="flex min-w-0 flex-1 items-center gap-1">
    {savedEvaluations.get(row.product_id)?.status === "non_acquistare" ? null : (
    <Input
      onKeyDown={stable(`${row.product_id}:pi:onKeyDown`, (event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } })}
      className="h-9 max-md:h-8 min-w-0 flex-1 text-right text-base max-md:text-sm font-bold"
      inputMode="decimal"
      placeholder="—"
      disabled={!(editable || previewMode)}
      value={evalValues[row.product_id] ?? ""}
      aria-label={`Da acquistare ${row.code}`}
      onFocus={stable(`${row.product_id}:pi:onFocus`, (event) => event.currentTarget.select())}
      onClick={stable(`${row.product_id}:pi:onClick`, (event) => event.currentTarget.select())}
      onChange={stable(`${row.product_id}:pi:onChange`, (event) => setEvalValues((current) => ({ ...current, [row.product_id]: event.target.value })))}
    />
    )}
    <EvaluationDecision
      status={savedEvaluations.get(row.product_id)?.status}
      disabled={!(editable || previewMode) || saveEvaluation.isPending}
      onDecide={stable(`${row.product_id}:pi:onDecide`, (status) => decidePending(row.product_id, status))}
    />
    </span>
  );
  const pendingQuickAdd = (row: OverviewRow, step: number) => {
    const base = parseQuantity(evalValues[row.product_id] ?? "") ?? 0;
    const value = String(Math.round((base + step) * 1000) / 1000);
    setEvalValues((current) => ({ ...current, [row.product_id]: value }));
  };

  // Tasti rapidi: cambiano solo la quantità totale da acquistare, mai le ripartizioni. Nessuna conversione.
  const quickAdd = (row: OverviewRow, step: number) => {
    const raw = edits[row.item_id];
    const base = raw !== undefined ? (parseQuantity(raw) ?? 0) : Number(row.decided_quantity ?? 0);
    const next = Math.round((base + step) * 1000) / 1000;
    setEdits((current) => ({ ...current, [row.item_id]: String(next) }));
  };

  const lockMutation = useMutation({
    mutationFn: (input: { itemId: string; locked: boolean }) => runLock({ data: input }),
    onSuccess: async (_r, input) => {
      await queryClient.invalidateQueries({ queryKey: ["shopping-extras-locks"] });
      toast.success(input.locked ? "Quantità confermata" : "Quantità sbloccata");
      if (input.locked) await proposeSupplier(input.itemId);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  // Proposta automatica solo nel momento della conferma e solo su righe senza quote (mai sopra scelte manuali).
  const runAssignAuto = useServerFn(assignShoppingListSupplier);
  const runDirect = useServerFn(setShoppingListDirectQuota);
  const runCommit = useServerFn(commitShoppingListItemQuantity);
  // Prodotti «Non in lista» confermati e in salvataggio in sottofondo (solo presentazione).
  const catalogChain = useMemo(() => createKeyedChain(), []);
  const [catalogSaving, setCatalogSaving] = useState<Record<string, { quantity: number; unitCode: string | null }>>({});
  const proposeSupplier = async (itemId: string, previousQuantity?: number | null, onlyLinkId?: string) => {
    const res = await autoAssignItem(runAssignAuto, companyId, itemId, { previousQuantity: previousQuantity ?? null, direct: runDirect, ...(onlyLinkId ? { onlyLinkId } : {}) });
    if (res.kind === "assegnato" || res.kind === "aggiornato") {
      toast.success(res.kind === "assegnato" ? `Assegnato a ${res.supplierName}` : `Quota di ${res.supplierName} aggiornata`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shopping-list-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["shopping-extras-assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["shopping-list-assignments", itemId] }),
      ]);
    } else if (res.kind === "saltato") {
      toast.error(res.reason);
      await queryClient.invalidateQueries({ queryKey: ["shopping-extras-assignments"] });
    } else if (res.kind === "verifica" || res.kind === "da_scegliere") toast.info(res.reason);
    if (res.kind === "assegnato" || res.kind === "aggiornato")
      await queryClient.invalidateQueries({ queryKey: ["shopping-extras-direct"] });
  };

  // «Sistema» su una riga già salvata e senza quote: un solo fornitore riceve tutta la quantità;
  // senza fornitori viene salvato l'acquisto diretto. Mai su ripartizioni o scelte multiple.
  const assignAutomaticDestinationOnFix = async (itemId: string) => {
    const row = allRows.find((r) => r.item_id === itemId);
    if (!row || row.status !== "da_assegnare" || Number(row.decided_quantity ?? 0) <= 0 || (extras.get(itemId)?.suppliers.length ?? 0) > 0) return;
    if (row.suppliers_available === 0) {
      await proposeSupplier(itemId);
      return;
    }
    if (row.suppliers_available !== 1) return;
    const { data, error } = await supabase.rpc("product_supplier_overview", { _product_id: row.product_id });
    if (error) {
      toast.error("Fornitore non disponibile: apri la card e riprova");
      return;
    }
    const active = ((data ?? []) as unknown as { link_id: string; is_active: boolean }[]).filter((s) => s.is_active);
    if (active.length === 1) await proposeSupplier(itemId, null, active[0]!.link_id);
  };
  // Aprendo «Ordini per fornitore» le righe già salvate senza destinazione vengono sistemate da sole
  // con la stessa regola di «Sistema» (unico fornitore oppure acquisto diretto), una volta per apertura.
  const autoFixRef = useRef(assignAutomaticDestinationOnFix);
  autoFixRef.current = assignAutomaticDestinationOnFix;
  const pendingAutoFixIds = allRows
    .filter((r) => r.status === "da_assegnare" && Number(r.decided_quantity ?? 0) > 0 && r.suppliers_available <= 1)
    .map((r) => r.item_id)
    .join(",");
  const pendingAutoFixRef = useRef(pendingAutoFixIds);
  pendingAutoFixRef.current = pendingAutoFixIds;
  const fixPendingDestinations = async (skip: ReadonlySet<string> = new Set()) => {
    const ids = pendingAutoFixRef.current.split(",").filter((id) => id && !skip.has(id));
    if (!ids.length) return;
    for (const id of ids) await autoFixRef.current(id);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["supplier-orders-preview"] }),
      queryClient.invalidateQueries({ queryKey: ["generation-preview"] }),
    ]);
  };
  const fixPendingRef = useRef(fixPendingDestinations);
  fixPendingRef.current = fixPendingDestinations;
  useEffect(() => {
    if (supplierOrdersOpen) void fixPendingRef.current();
  }, [supplierOrdersOpen]);

  // Una sola scrittura alla volta per riga, vince sempre l'ultimo valore inserito.
  // Riusa le funzioni esistenti: sblocco (se serve) → quantità → conferma → proposta fornitore.
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  type Commit = { quantity: number | null; unitId?: string | null; unitCode?: string | null; dest?: CatalogDestination };
  const workerRef = useRef<(itemId: string, c: Commit) => Promise<void>>(async () => undefined);
  const commitErrors = useRef(new Map<string, string>());
  // U.M. del fornitore proposta dalla card per la prima quantità (usata solo se la riga non ha ancora quantità né U.M.).
  const proposedUnits = useRef(new Map<string, { unitId: string; code: string }>());
  // Ricarica unica in sottofondo, non attesa, quando non resta nessun salvataggio in corso.
  const refreshBatcher = useMemo(
    () =>
      createRefreshBatcher((itemIds, wide) => {
        void queryClient.invalidateQueries({ queryKey: ["shopping-list-overview"] });
        void queryClient.invalidateQueries({ queryKey: ["shopping-extras-assignments"] });
        void queryClient.invalidateQueries({ queryKey: ["shopping-extras-locks"] });
        for (const id of itemIds) void queryClient.invalidateQueries({ queryKey: ["shopping-list-assignments", id] });
        if (wide) {
          void queryClient.invalidateQueries({ queryKey: ["shopping-lists", companyId] });
          void queryClient.invalidateQueries({ queryKey: [CYCLE_QUERY_KEY, companyId] });
        }
      }),
    [queryClient, companyId],
  );
  // Valori della riga prima della conferma ottimistica: servono solo a ripristinarla se il salvataggio fallisce.
  const optimisticBackup = useRef(new Map<string, { quantity: number | string | null; lock: { lockedAt: string | null } | null }>());
  const patchCachedRow = (itemId: string, quantity: number | string | null, lock: Partial<{ lockedAt: string | null; unitId: string | null; unitCode: string | null }>) => {
    queryClient.setQueriesData<OverviewRow[]>({ queryKey: ["shopping-list-overview"] }, (rows) => patchRowQuantity(rows, itemId, quantity));
    queryClient.setQueriesData<Map<string, { lockedAt: string | null; unitId: string | null; unitCode: string | null }>>({ queryKey: ["shopping-extras-locks"] }, (m) => patchLock(m, itemId, lock));
  };
  const applyOptimistic = (row: OverviewRow, quantity: number, unit?: { unitId?: string | null; unitCode?: string | null }) => {
    const extra = extras.get(row.item_id);
    if (!optimisticBackup.current.has(row.item_id))
      optimisticBackup.current.set(row.item_id, {
        quantity: row.decided_quantity,
        lock: extra ? { lockedAt: extra.lockedAt ?? null } : null,
      });
    patchCachedRow(row.item_id, quantity, {
      lockedAt: extra?.lockedAt ?? new Date().toISOString(),
      ...(unit?.unitId !== undefined ? { unitId: unit.unitId } : {}),
      ...(unit?.unitCode !== undefined ? { unitCode: unit.unitCode } : {}),
    });
  };
  const restoreOptimistic = (itemId: string) => {
    const backup = optimisticBackup.current.get(itemId);
    optimisticBackup.current.delete(itemId);
    if (backup) patchCachedRow(itemId, backup.quantity, backup.lock ?? {});
  };
  workerRef.current = async (itemId, c) => {
    commitErrors.current.delete(itemId);
    setSavingIds((cur) => new Set(cur).add(itemId));
    refreshBatcher.begin();
    let refreshWide = false;
    let saved = false;
    try {
      // Riga e versione delle quote: letture indipendenti, in parallelo.
      const [{ data: item, error }, { data: quotaRows, error: quotaErr }] = await Promise.all([
        supabase.from("shopping_list_items").select(ITEM_COLUMNS).eq("id", itemId).maybeSingle(),
        supabase.from("shopping_list_item_suppliers").select("updated_at").eq("item_id", itemId),
      ]);
      if (error || !item) throw new Error(error?.message ?? "Riga non trovata");
      const prev = item.decided_quantity === null ? null : Number(item.decided_quantity);
      const locked = Boolean(item.quantity_locked_at);
      const proposed =
        c.unitId === undefined && prev === null && !item.decided_unit_id && !item.decided_unit_code && c.quantity !== null
          ? proposedUnits.current.get(itemId)
          : undefined;
      const unitId = proposed ? proposed.unitId : c.unitId !== undefined ? c.unitId : ((item.decided_unit_id as string | null) ?? null);
      const unitCode = proposed ? proposed.code : c.unitCode !== undefined ? c.unitCode : ((item.decided_unit_code as string | null) ?? null);
      const unitChanged = unitId !== item.decided_unit_id || unitCode !== item.decided_unit_code;
      const changed = prev !== c.quantity || unitChanged;
      if (!changed && (c.quantity === null || (locked && !unlockedIds.has(itemId)))) {
        // Nessuna modifica (doppio evento di uscita): nessuna scrittura.
      } else {
        // Versione delle quote letta ora: il database rifiuta se cambiano prima del salvataggio.
        if (quotaErr) throw new Error(quotaErr.message);
        const expectedAssignCount = quotaRows?.length ?? 0;
        const expectedAssignAt = (quotaRows ?? []).map((r) => r.updated_at as string).sort().at(-1) ?? null;
        // Quote automatiche calcolate con le regole di sempre (memoria, unico idoneo/★, conversioni), non ancora scritte.
        const planned: PlannedWrite[] = [];
        let plannedResult: Awaited<ReturnType<typeof autoAssignItem>> | null = null;
        if (c.quantity !== null && commitQueue.isLatest(itemId)) {
          plannedResult = await autoAssignItem(runAssignAuto, companyId, itemId, {
            collect: planned, quantity: c.quantity, unitId, unitCode, previousQuantity: changed ? prev : null, direct: runDirect,
            item: item as unknown as AutoAssignItemRow,
            ...autoAssignOverrides(c.dest),
          });
        }
        const send = (withQuotas: boolean) =>
          runCommit({
            data: {
              companyId, itemId, quantity: c.quantity, unitId, unitCode,
              expectedQuantity: prev, expectedAssignCount, expectedAssignAt,
              quotas: withQuotas
                ? planned.flatMap((w) => (w.kind === "fornitore" ? [{ link_id: w.linkId, assignment_id: w.assignmentId, purchase_quantity: w.purchaseQuantity, purchase_unit_id: w.purchaseUnitId, manual_unit_code: w.manualUnitCode }] : []))
                : [],
              direct: withQuotas ? (planned.flatMap((w) => (w.kind === "diretto" ? [{ quantity: w.quantity, unit_id: w.unitId, unit_code: w.unitCode }] : []))[0] ?? null) : null,
            },
          });
        try {
          await send(true);
          if (planned.length && plannedResult && (plannedResult.kind === "assegnato" || plannedResult.kind === "aggiornato"))
            toast.success(plannedResult.kind === "assegnato" ? `Assegnato a ${plannedResult.supplierName}` : `Quota di ${plannedResult.supplierName} aggiornata`);
          else if (plannedResult && (plannedResult.kind === "verifica" || plannedResult.kind === "da_scegliere")) toast.info(plannedResult.reason);
        } catch (e) {
          if (!planned.length) throw e;
          // La quota proposta non è valida: tutto annullato dal database; si salva la sola quantità (sempre in un'unica operazione).
          await send(false);
          toast.error(quotaSaveError("la ripartizione", (e as Error).message));
        }
        if (c.quantity === null) {
          const hasQuotas = (extras.get(itemId)?.suppliers.length ?? 0) > 0 || item.manual_purchase_quantity !== null;
          if (hasQuotas && prev !== null) toast.warning("Quantità tolta: le quote già salvate restano. Sistemale dalla card.");
        }
        saved = true;
        // Elenco liste e stato del ciclo cambiano solo quando la riga passa da vuota a compilata o viceversa.
        refreshWide = prev === null || c.quantity === null;
      }
      if (commitQueue.isLatest(itemId)) optimisticBackup.current.delete(itemId);
      setEdits((current) => {
        const raw = current[itemId];
        if (raw === undefined || !commitQueue.isLatest(itemId)) return current;
        const parsed = raw.trim() === "" ? null : parseQuantity(raw);
        if ((parsed && parsed > 0 ? parsed : null) !== c.quantity) return current;
        const next = { ...current };
        delete next[itemId];
        return next;
      });
    } catch (e) {
      // Il valore scritto resta nel campo: si può riprovare uscendo di nuovo dal campo.
      commitErrors.current.set(itemId, (e as Error).message);
      toast.error(`Quantità non salvata: ${(e as Error).message}`);
      // La riga torna com'era; la bozza resta nel campo per riprovare.
      if (commitQueue.isLatest(itemId)) restoreOptimistic(itemId);
      throw e;
    } finally {
      refreshBatcher.end(itemId, refreshWide || !saved);
      if (commitQueue.isLatest(itemId))
        setSavingIds((cur) => {
          const next = new Set(cur);
          next.delete(itemId);
          return next;
        });
    }
  };
  const commitQueue = useMemo(() => createLatestQueue<Commit>((itemId, c) => workerRef.current(itemId, c)), []);
  const commitQuantity = (itemId: string, c: Commit) => commitQueue.push(itemId, c);
  /** Prodotto appena aggiunto dalla card: la U.M. scelta (es. pezzo, mazzo) va salvata col suo id, letto dai fornitori della riga. */
  const addedItemUnitId = async (itemId: string, unitCode: string | null | undefined) => {
    if (!unitCode) return null;
    const { data, error } = await supabase.rpc("shopping_item_supplier_units", { _item_id: itemId });
    if (error) throw new Error(error.message);
    return supplierUnitIdForCode(data, unitCode);
  };
  // Explicit confirmation uses the existing atomic quantity + confirmation + quota queue.
  const toggleLock = async (row: OverviewRow) => {
    const locked = shoppingCardQuantityLocked({ lockedAt: extras.get(row.item_id)?.lockedAt, orderState: extras.get(row.item_id)?.orderState, unlocked: unlockedIds.has(row.item_id) });
    if (locked) {
      setUnlockedIds((current) => new Set(current).add(row.item_id));
      return;
    }
    const value = confirmationQuantity(edits[row.item_id], row.decided_quantity === null ? null : Number(row.decided_quantity));
    if (value === null) { toast.error("Inserisci una quantità valida prima di confermare"); return; }
    if (!confirmationGuard.current.start(row.item_id)) return;
    trackPlatformUsageClick("lista-spesa", "confirm-quantity");
    try {
      if (value === 0) {
        await excludeItem(row.item_id, "exclude");
      } else {
        // Conferma ottimistica: la riga si aggiorna subito, il salvataggio prosegue in coda (vince l'ultimo valore).
        const unit = unitEdits[row.item_id];
        applyOptimistic(row, value, unit);
        void commitQuantity(row.item_id, { quantity: value, ...unit });
      }
      setUnitEdits((current) => { const next = { ...current }; delete next[row.item_id]; return next; });
      setUnlockedIds((current) => { const next = new Set(current); next.delete(row.item_id); return next; });
      setMobileOpenId((current) => finishMobileCard(current, row.item_id, true));
    } catch { /* Keep the draft visible for retry. */ }
    finally { confirmationGuard.current.finish(row.item_id); }
  };
  const isDraftRow = (row: OverviewRow) => !excludedQuery.data?.has(row.item_id) && (unlockedIds.has(row.item_id) || Boolean(unitEdits[row.item_id]) || quantityHasDraft(edits[row.item_id], row.decided_quantity === null ? null : Number(row.decided_quantity)));
  // Solo quantità valide di prodotti contati non ancora in Lista: valori rimasti di prodotti già aggiunti non bloccano.
  const evalPending = evaluating && Object.entries(evalValues).some(([productId, value]) => {
    const quantity = value.trim() ? parseQuantity(value) : null;
    return quantity !== null && quantity > 0 && !listProductIds.has(productId);
  });
  const hasUnconfirmed = allRows.some(isDraftRow)
    || evalPending || catalogDrafts.size > 0 || Object.values(catalogValues).some((v) => v.raw.trim() !== "");
  // Porta l'utente alla card da confermare: la apre (cellulare), la scorre al centro e la evidenzia.
  const revealItem = (itemId: string, retry = true) => {
    window.setTimeout(() => {
      const el = document.getElementById(`item-${itemId}`);
      if (!el) { if (retry) { resetFilters(); revealItem(itemId, false); } return; }
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-4", "ring-destructive", "rounded-lg");
      window.setTimeout(() => el.classList.remove("ring-4", "ring-destructive", "rounded-lg"), 3000);
    }, 150);
  };
  const canLeaveDrafts = (onDiscard: () => void) => {
    if (canLeaveShoppingDrafts(list, hasUnconfirmed)) return true;
    let message = "Ci sono quantità scritte su prodotti del catalogo non ancora confermate.";
    const draft = allRows.find(isDraftRow);
    if (draft) {
      const others = allRows.filter(isDraftRow).length - 1;
      message = `Quantità non confermata: ${draft.description ?? draft.code}${others > 0 ? ` (e altre ${others})` : ""}.`;
      setMobileOpenId(draft.item_id);
      revealItem(draft.item_id);
    } else if (evalPending) {
      message = "Ci sono quantità scritte in «Da inventario» non ancora aggiunte.";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setDraftLeave({ message, onDiscard });
    return false;
  };
  const openGeneration = () => {
    if (!list) return;
    // Quantità scritte e non ancora salvate: «Invia ordini per fornitore» le conferma da solo e prosegue.
    if (hasUnconfirmed) { void saveShoppingCart(true); return; }
    setSupplierOrdersOpen(true);
  };
  const requestNewList = () => {
    const proceed = () => {
      if (!archivesQuery.data?.length) {
        toast.error(archivesQuery.isLoading ? "Attendi il caricamento degli archivi attivi" : "Nessun archivio attivo: configura un archivio prima di creare una lista");
        return;
      }
      setNewListOpen(true);
    };
    if (canLeaveDrafts(proceed)) proceed();
  };

  // «Da valutare» → Conferma: una sola operazione nel database (Lista + prodotto + quantità + blocco).
  const [confirmingIds, setConfirmingIds] = useState<Set<string>>(new Set());
  const confirmingRef = useRef<Set<string>>(new Set());
  const confirmPending = async (row: OverviewRow, explicitQuantity?: number, rethrow = false) => {
    const quantity = explicitQuantity ?? parseQuantity(evalValues[row.product_id] ?? "");
    if (quantity === null || quantity < 0) {
      toast.error("Inserisci una quantità prima di confermare");
      return;
    }
    if (confirmingRef.current.has(row.product_id)) return;
    confirmingRef.current.add(row.product_id);
    setConfirmingIds(new Set(confirmingRef.current));
    try {
      if (quantity === 0) {
        await saveEvaluation.mutateAsync({ productId: row.product_id, status: "non_acquistare", quantity: null });
        setEvalValues((current) => { const next = { ...current }; delete next[row.product_id]; return next; });
        setMobileOpenId((current) => finishMobileCard(current, row.item_id, true));
        return;
      }
      const result = await runConfirm({
        data: {
          companyId,
          productId: row.product_id,
          quantity,
          listId: linkedList?.id ?? null,
          sessionId: linkedList ? null : (cycle?.session_id ?? null),
          archiveId: archivesQuery.data?.[0]?.id ?? null,
        },
      });
      setEvalValues((current) => {
        const next = { ...current };
        delete next[row.product_id];
        return next;
      });
      if (!linkedList) setListId(result.list_id);
      if (result.item_id) void proposeSupplier(result.item_id);
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({ queryKey: ["shopping-extras-locks"] }),
        queryClient.invalidateQueries({ queryKey: ["shopping-list-origins", companyId] }),
      ]);
      toast.success("Quantità confermata");
      setMobileOpenId((current) => finishMobileCard(current, row.item_id, true));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Conferma non riuscita");
      if (rethrow) throw error;
    } finally {
      confirmingRef.current.delete(row.product_id);
      setConfirmingIds(new Set(confirmingRef.current));
    }
  };

  const exclusionMutation = useMutation({
    mutationFn: async ({ itemId, action }: { itemId: string; action: "exclude" | "restore" }) => {
      if (!list) throw new Error("Lista non disponibile");
      return runExclusion({ data: { listId: list.id, itemIds: [itemId], action, reason: action === "exclude" ? "Non acquistare" : null } });
    },
    onSuccess: async (result, input) => {
      setEdits((current) => { const next = { ...current }; delete next[input.itemId]; return next; });
      setUnitEdits((current) => { const next = { ...current }; delete next[input.itemId]; return next; });
      setUnlockedIds((current) => { const next = new Set(current); next.delete(input.itemId); return next; });
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ["shopping-list-excluded"] }), queryClient.invalidateQueries({ queryKey: ["generation-facts"] }), queryClient.invalidateQueries({ queryKey: ["generation-preview"] })]);
      if (result.list_closed) { setMissingOpen(false); setGenOpen(null); }
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const excludeItem = (itemId: string, action: "exclude" | "restore") => exclusionMutation.mutateAsync({ itemId, action });
  const completionEntries = missingQuantities([
    ...allRows.map((row) => ({ id: row.item_id, row, quantity: row.decided_quantity === null ? null : Number(row.decided_quantity), locked: Boolean(extras.get(row.item_id)?.lockedAt) && !unlockedIds.has(row.item_id), excluded: excludedQuery.data?.has(row.item_id), draft: edits[row.item_id], unitChanged: Boolean(unitEdits[row.item_id]), pending: false, stock: stockQuery.data?.get(row.product_id) })),
    ...pendingEntries.map((entry) => ({ id: entry.row.item_id, row: entry.row, quantity: null, locked: false, nonPurchase: savedEvaluations.get(entry.row.product_id)?.status === "non_acquistare", draft: evalValues[entry.row.product_id], pending: true, stock: entry.stock })),
  ]).sort((a, b) => (a.row.description ?? a.row.code).localeCompare(b.row.description ?? b.row.code, "it"));
  const completionEditor = (id: string) => {
    const entry = completionEntries.find((item) => item.id === id);
    if (!entry) return null;
    const row = entry.row;
    const extra = extras.get(id);
    const unitDraft = unitEdits[id];
    const busy = bulkCompletionBusy || (entry.pending ? confirmingIds.has(row.product_id) || saveEvaluation.isPending : savingIds.has(id) || exclusionMutation.isPending);
    return <ShoppingListCard quantityOnly companyId={companyId} row={row} stock={entry.stock} pending={entry.pending}
      extra={unitDraft && extra ? { ...extra, decidedUnitId: unitDraft.unitId, decidedUnitCode: unitDraft.unitCode } : extra}
      editable={Boolean(editable)} quantityLocked={false} lockPending={busy} saving={busy}
      quantityInput={<Input className="h-9 min-w-0 flex-1 text-right font-bold" inputMode="decimal" value={entry.pending ? evalValues[row.product_id] ?? "" : edits[id] ?? (row.decided_quantity === null ? "" : String(row.decided_quantity))}
        disabled={busy} aria-label={`Quantità da acquistare ${row.description ?? row.code}`}
        onFocus={(event) => event.currentTarget.select()}
        onClick={(event) => event.currentTarget.select()}
        onChange={(e) => entry.pending ? setEvalValues((current) => ({ ...current, [row.product_id]: e.target.value })) : setEdits((current) => ({ ...current, [id]: e.target.value }))}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void (entry.pending ? confirmPending(row) : confirmCompletion(row)); } }} />}
      draftQuantity={confirmationQuantity(edits[id], row.decided_quantity === null ? null : Number(row.decided_quantity))}
      pendingQuantity={parseQuantity(evalValues[row.product_id] ?? "")}
      onToggleLock={() => void (entry.pending ? confirmPending(row) : confirmCompletion(row))}
      onNonPurchase={() => { if (entry.pending) void confirmPending(row, 0); else void excludeItem(id, "exclude").catch(() => undefined); }}
      onUnitChange={(unitId, unitCode) => setUnitEdits((current) => ({ ...current, [id]: { unitId, unitCode } }))}
      onProposeUnit={(unit) => { if (unit) proposedUnits.current.set(id, unit); else proposedUnits.current.delete(id); }}
      onQuickAdd={() => undefined} onToggleFavorite={() => undefined} favoritePending={false} onOpenSuppliers={() => undefined} onRemove={() => undefined} />;
  };
  const confirmCompletion = async (row: OverviewRow) => {
    const value = confirmationQuantity(edits[row.item_id], row.decided_quantity === null ? null : Number(row.decided_quantity));
    if (value === null) { toast.error("Inserisci una quantità valida"); return; }
    if (!confirmationGuard.current.start(row.item_id)) return;
    try {
      if (value === 0) await excludeItem(row.item_id, "exclude");
      else {
        await commitQuantity(row.item_id, { quantity: value, ...unitEdits[row.item_id] });
        setUnitEdits((current) => { const next = { ...current }; delete next[row.item_id]; return next; });
        setUnlockedIds((current) => { const next = new Set(current); next.delete(row.item_id); return next; });
      }
    } catch { /* Draft stays available for retry. */ }
    finally { confirmationGuard.current.finish(row.item_id); }
  };

  const excludeEmptyCompletion = async (ids: string[]) => {
    if (bulkCompletionRunning.current) throw new Error("Operazione già in corso");
    const selectedIds = new Set(ids);
    const emptyEntries = completionEntries.filter((entry) => selectedIds.has(entry.id) && hasEmptyCompletionQuantity(entry));
    bulkCompletionRunning.current = true;
    setBulkCompletionBusy(true);
    try {
      for (const entry of emptyEntries) {
        if (entry.pending) {
          // Existing evaluation command, awaited directly so failures cannot be swallowed.
          await saveEvaluation.mutateAsync({ productId: entry.row.product_id, status: "non_acquistare", quantity: null });
          setEvalValues((current) => { const next = { ...current }; delete next[entry.row.product_id]; return next; });
        } else await excludeItem(entry.id, "exclude");
      }
      setCompletionContinueRequested(true);
    } finally {
      bulkCompletionRunning.current = false;
      setBulkCompletionBusy(false);
    }
  };
  // Continue only from the refreshed rows, never from the pre-save closure.
  useEffect(() => {
    if (!completionContinueRequested || bulkCompletionBusy || overviewQuery.isFetching || excludedQuery.isFetching) return;
    setCompletionContinueRequested(false);
    if (!list || list.status !== "aperta") { setMissingOpen(false); return; }
    if (completionEntries.length) {
      toast.info("Conferma le quantità già inserite prima di continuare.");
      return;
    }
    setMissingOpen(false);
    openGeneration();
  }, [completionContinueRequested, bulkCompletionBusy, overviewQuery.isFetching, excludedQuery.isFetching, completionEntries, list?.id]);

  const statusBadge = (row: OverviewRow) => (
    <Badge
      variant={
        row.status === "assegnata" ? "default" : row.status === "parziale" ? "secondary" : "outline"
      }
    >
      {rowLabel(factsFromRow(row, Boolean(extras.get(row.item_id)?.lockedAt)))}
      {row.status === "parziale" && row.remaining !== null ? ` · ${qty(row.remaining)} da assegnare` : ""}
    </Badge>
  );

  const statusBadgeSmall = (row: OverviewRow) => (
    <Badge
      variant={row.status === "assegnata" ? "default" : row.status === "parziale" ? "secondary" : "outline"}
      className="shrink-0 px-1 py-0 text-[10px]"
    >
      {rowLabel(factsFromRow(row, Boolean(extras.get(row.item_id)?.lockedAt)))}
      {row.status === "parziale" && row.remaining !== null ? ` · ${qty(row.remaining)} da assegnare` : ""}
    </Badge>
  );

  const detail = (row: OverviewRow) => (
    <>
      {row.suggested_quantity !== null && row.decided_quantity !== null && Number(row.suggested_quantity) !== Number(row.decided_quantity) ? (
        <span className="text-muted-foreground">
          suggerito all'inserimento {qty(row.suggested_quantity)}
        </span>
      ) : null}
      {row.current_suggested !== null &&
      row.suggested_quantity !== null &&
      Number(row.current_suggested) !== Number(row.suggested_quantity) ? (
        <span className="text-muted-foreground"> · oggi {qty(row.current_suggested)}</span>
      ) : null}
      {row.untranslatable > 0 ? (
        <span className="flex items-center gap-1 font-medium text-destructive">
          <AlertTriangle className="size-3.5" aria-hidden="true" />
          conversione mancante su {row.untranslatable} fornitore/i
        </span>
      ) : null}
      {row.under_minimum > 0 ? (
        <span className="text-amber-600 dark:text-amber-400">
          sotto il minimo di {row.under_minimum} fornitore/i
        </span>
      ) : null}
      {row.remaining !== null && row.remaining < 0 ? (
        <span className="font-medium text-destructive">
          assegnati {qty(row.assigned)} su {qty(row.decided_quantity)}
        </span>
      ) : null}
    </>
  );

  // Fornitore proposto per le righe senza quote: stesse letture raggruppate e stessa scelta della card (nessuna scrittura).
  const proposalItemIds = useMemo(() => allRows.filter((row) =>
    (Object.prototype.hasOwnProperty.call(edits, row.item_id) || unitEdits[row.item_id] || (row.status === "da_assegnare" && Number(row.decided_quantity ?? 0) > 0)) && !(extras.get(row.item_id)?.suppliers.length),
  ).map((row) => row.item_id).sort(), [allRows, edits, unitEdits, extras]);
  const cartProposalQuery = useQuery({
    queryKey: ["shopping-cart-supplier-proposal", companyId, proposalItemIds, memoryQuery.dataUpdatedAt],
    enabled: proposalItemIds.length > 0 && Boolean(companyId),
    staleTime: 60_000,
    queryFn: async () => {
      const map = new Map<string, { names: string[]; reason: string | null }>();
      await Promise.all(proposalItemIds.map(async (itemId) => {
        const row = allRows.find((r) => r.item_id === itemId);
        if (!row) return;
        const [bundle, preference, directQuota] = await Promise.all([
          readCardBundle(`${companyId}:${itemId}`), readCardPreference(`${companyId}:${row.product_id}`), readCardDirectQuota(itemId),
        ]);
        if (directQuota) { map.set(itemId, { names: ["Acquisto diretto"], reason: null }); return; }
        if (!bundle || !preference) return;
        const pool = pickFromCardReads(bundle.overview, bundle.b2b_options, bundle.supplier_units);
        const deselected = new Set([...(extras.get(itemId)?.deselectedLinks ?? []), ...deselectedFor(itemId)]);
        const choice = chooseListDestinations({
          suppliers: pool, deselected, memory: memoryQuery.data?.get(row.product_id) ?? null,
          manualStarAt: preference.manualStarAt, inventoryStarLinks: preference.stars, directStarred: preference.directStar,
        });
        map.set(itemId, proposedSupplierNames(pool, choice, deselected));
      }));
      return map;
    },
  });

  // Momento della prima quantità salvata (dal database): una riga già salvata non cambia posizione se la si modifica.
  const savedAddedAt = (itemId: string) => {
    const at = extras.get(itemId)?.quantitySetAt;
    const time = at ? Date.parse(at) : NaN;
    return Number.isFinite(time) ? time : null;
  };
  const cartLines = useMemo<EntryCartLine[]>(() => {
    const result: EntryCartLine[] = [];
    for (const row of allRows) {
      const hasQuantity = Object.prototype.hasOwnProperty.call(edits, row.item_id);
      if (!hasQuantity && !unitEdits[row.item_id]) continue;
      const raw = hasQuantity ? edits[row.item_id]! : row.decided_quantity === null ? "" : String(row.decided_quantity);
      if (!raw.trim() && row.decided_quantity === null && !unitEdits[row.item_id]) continue;
      result.push({
        id: `list:${row.item_id}`, productId: row.product_id, label: row.description ?? row.code,
        detail: row.code, quantity: raw,
        // Una riga già salvata che cambia solo numero resta dov'è.
        addedAt: savedAddedAt(row.item_id) ?? (Number(row.decided_quantity ?? 0) > 0 ? null : cartAddedAt[`list:${row.item_id}`] ?? null),
        unitCode: unitEdits[row.item_id]?.unitCode ?? extras.get(row.item_id)?.decidedUnitCode ?? row.unit_code,
        ...(() => {
          const saved = (extras.get(row.item_id)?.suppliers ?? []).map((supplier) => supplier.name);
          if (saved.length) return { supplierNames: saved };
          const proposal = cartProposalQuery.data?.get(row.item_id);
          return { supplierNames: proposal?.names ?? [], noSupplierReason: proposal ? proposal.reason : "in verifica" };
        })(),
      });
    }
    for (const entry of pendingEntries) {
      const raw = evalValues[entry.row.product_id];
      if (raw === undefined || !raw.trim()) continue;
      result.push({ id: `pending:${entry.row.product_id}`, addedAt: cartAddedAt[`pending:${entry.row.product_id}`] ?? null, productId: entry.row.product_id, label: entry.row.description ?? entry.row.code, detail: entry.row.code, quantity: raw, unitCode: entry.row.unit_code,
        supplierNames: catalog.entries.find((p) => p.ownProductId === entry.row.product_id)?.supplierNames ?? [], noSupplierReason: "nessun fornitore collegato" });
    }
    for (const entry of availableCatalog) {
      const draft = catalogValues[entry.key];
      if (!draft?.raw.trim() || catalogNotBuying.has(entry.key)) continue;
      result.push({ id: `catalog:${entry.key}`, addedAt: cartAddedAt[`catalog:${entry.key}`] ?? null, productId: entry.ownProductId ?? entry.key, label: entry.description ?? entry.code, detail: entry.code, quantity: draft.raw, unitCode: draft.unit ?? entry.defaultUnit ?? entry.unitCodes[0] ?? null,
        ...(draft.dest ? { supplierNames: draft.dest.labels, noSupplierReason: draft.dest.labels.length ? null : "nessun fornitore spuntato" } : { supplierNames: entry.supplierNames }) });
    }
    return sortCartByAdded(result);
  }, [allRows, edits, unitEdits, extras, pendingEntries, evalValues, availableCatalog, catalogValues, catalogNotBuying, cartProposalQuery.data, catalog.entries, cartAddedAt]);
  // Quote divise nella bozza: somma diversa o quota vuota bloccano solo quel prodotto.
  const quotaErrors = new Map(cartLines.flatMap((line) => {
    if (!line.id.startsWith("catalog:")) return [];
    const message = quotaCartError(catalogValues[line.id.slice(8)]?.dest, parseQuantity(line.quantity), line.unitCode);
    return message ? [[line.id, message] as const] : [];
  }));
  const invalidCartIds = new Set([...cartLines.filter((line) => !line.quantity.trim() ? !line.id.startsWith("list:") : parseQuantity(line.quantity) === null).map((line) => line.id), ...quotaErrors.keys()]);
  const displayedCartLines = cartLines.map((line) => ({ ...line, error: cartErrors[line.id] ?? quotaErrors.get(line.id) ?? (invalidCartIds.has(line.id) ? "Quantità non valida" : null) }));
  // Carrello = solo ciò che è ancora da inviare: le righe già in ordini inviati restano in lista con «Già ordinato».
  const confirmedCartLines = useMemo<EntryCartLine[]>(() => sortCartByAdded(allRows.filter((row) =>
    cartKeepsSavedRow({ decidedQuantity: row.decided_quantity, excluded: Boolean(excludedQuery.data?.has(row.item_id)), orderSent: Boolean(extras.get(row.item_id)?.orderSent) }),
  ).map((row) => {
    const suppliers = extras.get(row.item_id)?.suppliers ?? [];
    return {
      id: `list:${row.item_id}`, productId: row.product_id, label: row.description ?? row.code, detail: row.code,
      quantity: qty(Number(row.decided_quantity)), unitCode: extras.get(row.item_id)?.decidedUnitCode ?? row.unit_code,
      ...(suppliers.length ? { supplierNames: suppliers.map((supplier) => supplier.name) } : (() => {
        const proposal = cartProposalQuery.data?.get(row.item_id);
        return { supplierNames: proposal?.names ?? [], noSupplierReason: proposal ? proposal.reason : "in verifica" };
      })()),
      supplierDetails: suppliers.map((supplier) => `${supplier.name} · ${supplier.purchaseQuantity === null ? "—" : qty(supplier.purchaseQuantity)} ${supplier.purchaseUnitCode ?? ""}`),
      ordered: (extras.get(row.item_id)?.orderState ?? "da_ordinare") !== "da_ordinare",
      addedAt: savedAddedAt(row.item_id),
    };
  })), [allRows, extras, excludedQuery.data, cartProposalQuery.data]);
  const cartMissing = useMemo<EntryCartMissing[]>(() => [
    ...missingEntries.map((entry) => ({
      id: entry.row.item_id, label: entry.row.description ?? entry.row.code, detail: entry.row.code,
      cartId: entry.kind === "pending" ? `pending:${entry.row.product_id}` : `list:${entry.row.item_id}`,
      unitCode: entry.kind === "pending" ? entry.row.unit_code : extras.get(entry.row.item_id)?.decidedUnitCode ?? entry.row.unit_code,
      favorite: Boolean(entry.extra?.isFavorite),
    })),
    // Fuori lista sono «mancanti» solo i preferiti (catalogProductRequiresQuantity).
    ...missingCatalog.map((entry) => ({ id: `catalog:${entry.key}`, label: entry.description ?? entry.code, detail: entry.code, cartId: `catalog:${entry.key}`, unitCode: entry.defaultUnit ?? entry.unitCodes[0] ?? null, favorite: true })),
  ], [missingEntries, missingCatalog, extras]);
  const changeCartQuantity = (id: string, quantity: string) => {
    setCartErrors((current) => { const next = { ...current }; delete next[id]; return next; });
    if (id.startsWith("list:")) {
      const itemId = id.slice(5);
      setEdits((current) => ({ ...current, [itemId]: quantity }));
    } else if (id.startsWith("pending:")) {
      const productId = id.slice(8);
      setEvalValues((current) => ({ ...current, [productId]: quantity }));
    } else if (id.startsWith("catalog:")) {
      const key = id.slice(8);
      setCatalogValues((current) => ({ ...current, [key]: { ...current[key], raw: quantity, unit: current[key]?.unit ?? null } }));
    }
  };
  const removeCartLine = (id: string) => {
    setCartErrors((current) => { const next = { ...current }; delete next[id]; return next; });
    if (id.startsWith("list:")) {
      const itemId = id.slice(5);
      setEdits((current) => { const next = { ...current }; delete next[itemId]; return next; });
      setUnitEdits((current) => { const next = { ...current }; delete next[itemId]; return next; });
    } else if (id.startsWith("pending:")) {
      const productId = id.slice(8);
      setEvalValues((current) => { const next = { ...current }; delete next[productId]; return next; });
    } else if (id.startsWith("catalog:")) {
      const key = id.slice(8);
      setCatalogValues((current) => { const next = { ...current }; delete next[key]; return next; });
    }
  };
  const revealMissing = (id: string) => {
    const isCatalog = id.startsWith("catalog:");
    const key = isCatalog ? id.slice(8) : id;
    const catalogEntry = isCatalog ? availableCatalog.find((entry) => entry.key === key) : undefined;
    const listEntry = isCatalog ? undefined : allEntries.find((entry) => entry.row.item_id === id);
    const facts = catalogEntry ? catalogFacts(catalogEntry) : listEntry ? entryFacts(listEntry) : null;
    const nextFilters = facts ? shoppingFiltersForMissingReveal(facts, filters) : filters;
    setOnlyMissing(true);
    setSearch(nextFilters.search);
    setCategory(nextFilters.category);
    setSubcategory(nextFilters.subcategory ?? "all");
    setSupplierFilter(nextFilters.supplier);
    setFlags(new Set(nextFilters.flags));
    setViewMode("card");
    if (catalogEntry) {
      const required = missingCatalog.map((entry) => ({ key: entry.key, code: entry.code, facts: catalogFacts(entry) }));
      setCatalogLimit((current) => catalogLimitForMissingReveal(required, key, nextFilters, sortBy, current));
    }
    setMobileOpenId(key);
    window.setTimeout(() => {
      const target = document.getElementById(isCatalog ? `review-catalog-${key}` : `item-${key}`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.classList.add("ring-4", "ring-primary", "rounded-md");
      window.setTimeout(() => target?.classList.remove("ring-4", "ring-primary", "rounded-md"), 2000);
    }, 150);
  };
  const saveShoppingCart = async (thenOpenOrders = false) => {
    if (cartSaving) return;
    if (!acceptsDrafts) {
      clearShoppingDraft();
      toast.info("Questa lista non è modificabile: la bozza locale è stata scartata");
      return;
    }
    const initialErrors = Object.fromEntries([...invalidCartIds].map((id) => [id, quotaErrors.get(id) ?? "Quantità non valida"]));
    const lines = cartLines.filter((line) => !invalidCartIds.has(line.id));
    setCartErrors(initialErrors);
    // Le righe già salvate senza destinazione (unico fornitore o nessuno) si sistemano con lo stesso Conferma.
    const draftItemIds = new Set(lines.filter((line) => line.id.startsWith("list:")).map((line) => line.id.slice(5)));
    if (!lines.length) {
      await fixPendingDestinations(draftItemIds);
      if (thenOpenOrders && !Object.keys(initialErrors).length) { setSupplierOrdersOpen(true); return; }
      toast.info(Object.keys(initialErrors).length ? "Correggi le quantità non valide nel Carrello" : "Nessuna nuova quantità da salvare");
      return;
    }
    setCartSaving(true);
    setCartProgress({ done: 0, total: lines.length });
    trackPlatformUsageClick("lista-spesa", "confirm-cart");
    const addedOrder: { itemId: string; addedAt: string }[] = [];
    try {
      const errors = await saveEntryCartInGroups({
        lines, keyOf: (line) => line.id, groupSize: 4,
        onProgress: (done, total) => setCartProgress({ done, total }),
        worker: async (line) => {
          const raw = line.quantity.trim();
          const quantity = raw ? parseQuantity(raw) : null;
          if (raw && quantity === null) throw new Error("Quantità non valida");
          if (line.id.startsWith("list:")) {
            const itemId = line.id.slice(5);
            if (quantity === 0) { await excludeItem(itemId, "exclude"); return; }
            await commitQuantity(itemId, { quantity, ...unitEdits[itemId] });
            const error = commitErrors.current.get(itemId);
            if (error) throw new Error(error);
            if (savedAddedAt(itemId) === null && line.addedAt) addedOrder.push({ itemId, addedAt: new Date(line.addedAt).toISOString() });
            setUnitEdits((current) => { const next = { ...current }; delete next[itemId]; return next; });
            return;
          }
          if (line.id.startsWith("pending:")) {
            const productId = line.id.slice(8);
            const row = pendingEntries.find((entry) => entry.row.product_id === productId)?.row;
            if (!row || quantity === null) throw new Error("Prodotto da valutare non trovato");
            await confirmPending(row, quantity, true);
            return;
          }
          const key = line.id.slice(8);
          const entry = availableCatalog.find((item) => item.key === key);
          if (!entry) throw new Error("Prodotto del catalogo non trovato");
          if (quantity === 0) { setCatalogNotBuying((current) => new Set(current).add(key)); return; }
          if (quantity === null) throw new Error("Quantità non valida");
          await catalogChain.run(key, async () => {
            const added = await catalogActions.add.mutateAsync({ entry, quantity, unitCode: line.unitCode });
            const dest = catalogValues[key]?.dest;
            await commitQuantity(added.itemId, { quantity, unitId: await addedItemUnitId(added.itemId, line.unitCode), unitCode: line.unitCode, ...(dest ? { dest } : {}) });
            const error = commitErrors.current.get(added.itemId);
            if (error) throw new Error(error);
            if (line.addedAt) addedOrder.push({ itemId: added.itemId, addedAt: new Date(line.addedAt).toISOString() });
          });
        },
      });
      // L'ordine di aggiunta vale anche sugli altri dispositivi; se non si riesce a scriverlo il salvataggio resta valido.
      if (addedOrder.length) await runCartOrder({ data: { items: addedOrder } }).catch(() => undefined);
      const nextErrors = { ...initialErrors, ...errors };
      setCartErrors(nextErrors);
      const successfulCatalog = lines.filter((line) => line.id.startsWith("catalog:") && !nextErrors[line.id]).map((line) => line.id.slice(8));
      if (successfulCatalog.length) setCatalogValues((current) => {
        const next = { ...current };
        for (const key of successfulCatalog) delete next[key];
        return next;
      });
      await fixPendingDestinations(draftItemIds);
      await refresh();
      const failed = Object.keys(nextErrors).length;
      if (failed) toast.warning(`${failed} ${failed === 1 ? "riga resta" : "righe restano"} nel Carrello con il suo errore`);
      else toast.success("Quantità confermate: nessun ordine è ancora stato inviato");
      // I fornitori dei prodotti salvati si vedono subito; le righe con errore restano nel Carrello.
      if (Object.keys(errors).length < lines.length) setSupplierOrdersOpen(true);
    } finally {
      setCartSaving(false);
      setCartProgress(null);
    }
  };

  const proposedDeliveryDate = addDays(localToday(deliveryPreferences.data?.timezone ?? "Europe/Rome"), deliveryPreferences.data?.day === "domani" ? 1 : 0);
  const statusDateLabel = listDateLabel(list?.delivery_date ?? proposedDeliveryDate);
  const statusMessage = shoppingListStatusMessage({
    hasList: Boolean(list), productCount: allRows.length, orders: listOrdersQuery.data ?? [], proposedDateLabel: statusDateLabel,
  });

  // «Svuota quantità» sta accanto alla scelta Card/Righe, vicino ai prodotti a cui si riferisce.
  const clearQuantitiesControl = canClearShoppingQuantities(list, ready.showProducts || previewMode) ? (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <ShoppingToolbarButton label="Svuota quantità" icon={Trash2} variant="outline" disabled={cartSaving} />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Svuotare tutte le quantità?</AlertDialogTitle>
          <AlertDialogDescription>Le quantità di tutte le card tornano vuote, così compili la Lista da capo. U.M., fornitori e prodotti già in un ordine non cambiano. Niente viene salvato finché non premi Conferma nel Carrello.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annulla</AlertDialogCancel>
          <AlertDialogAction onClick={() => {
            const ids = allRows.filter((row) => extras.get(row.item_id)?.orderState !== "ordinato" && !excludedQuery.data?.has(row.item_id)).map((row) => row.item_id);
            setEdits((current) => { const next = { ...current }; for (const id of ids) next[id] = ""; return next; });
            setUnlockedIds((current) => { const next = new Set(current); for (const id of ids) next.add(id); return next; });
            setCatalogValues((current) => clearCatalogQuantityDrafts(current));
            setCatalogDrafts(new Set());
            setEvalValues((current) => Object.fromEntries(Object.keys(current).map((id) => [id, ""])));
            setCartErrors({});
            toast.success("Quantità svuotate");
          }}>Svuota</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : null;

  // Stessi comandi in alto e, scorrendo, nella barra fissa: una sola definizione.
  const listCommands = (
    <>
          {clearQuantitiesControl}
          <div className="grid grid-cols-2 rounded-md border border-border p-0.5" role="group" aria-label="Visualizzazione prodotti">
            <ShoppingToolbarButton label="Card" icon={LayoutGrid} variant={viewMode === "card" ? "default" : "ghost"} aria-pressed={viewMode === "card"} onClick={() => changeViewMode("card")} />
            <ShoppingToolbarButton label="Righe" icon={Rows3} variant={viewMode === "row" ? "default" : "ghost"} aria-pressed={viewMode === "row"} onClick={() => changeViewMode("row")} />
          </div>
          <Button type="button" size="icon" variant="outline" className="size-9" aria-label="Stampa risultati" onClick={() => setPrintOpen(true)}><Printer aria-hidden="true" /></Button>
          {editable ? (
            <ShoppingToolbarButton label="Bozze" icon={FilePenLine} variant="outline" disabled={listMutation.isPending} onClick={() => { setGenMounted(list?.id ?? null); setGenOpen("bozze"); }} />
          ) : null}
          {list && list.status === "confermata" ? (
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" disabled={listMutation.isPending} onClick={() => listMutation.mutate("close")}>
              Chiudi lista
            </Button>
          ) : null}
          {list?.number ? (
            <>
              <Button asChild type="button" size="sm" variant="outline" className="h-7 text-xs">
                <Link to="/acquisti/lista-spesa/stampa/$listId" params={{ listId: list.id }} search={{ tipo: "completa" }}>Visualizza / Stampa</Link>
              </Button>
              <Button asChild type="button" size="sm" variant="outline" className="h-7 text-xs">
                <Link to="/acquisti/lista-spesa/stampa/$listId" params={{ listId: list.id }} search={{ tipo: "diretti" }}>Stampa diretti</Link>
              </Button>
            </>
          ) : null}
          {list ? (
            <ShoppingToolbarButton label="Nuova lista" icon={FilePlus2}
              type="button"
              size="sm"
              variant="outline"
              disabled={listMutation.isPending || createListMutation.isPending}
              onClick={requestNewList}
            />
          ) : null}
          {editable ? (
            <ShoppingToolbarButton label="Annulla lista" icon={FileX2} variant="destructive" disabled={listMutation.isPending} onClick={() => listMutation.mutate("cancel")} />
          ) : null}
    </>
  );

  return (
    <div className="space-y-4 pb-32 max-md:-mt-2 max-md:space-y-2 lg:pb-24">
      <ShoppingListPrintPreview open={printOpen} onOpenChange={setPrintOpen} rows={printRows} quantityRows={quantityPrintRows} filters={printFilterLabels} title={list?.number ? `Lista della Spesa · ${list.number}` : "Lista della Spesa"} />
      <section aria-label="Stato della Lista" data-list-status className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            {list ? <ListDeliveryDate companyId={companyId} list={list} editable={editable} /> : null}
            <p className="text-sm font-semibold">{statusMessage}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild type="button" size="sm" variant="outline">
              <Link to="/acquisti/lista-spesa/storico">Tutte le liste</Link>
            </Button>
          </div>
        </div>
      </section>
      {/* Schermi piccoli: un'unica riga scorrevole, con gli stessi comandi. */}
      <div className="space-y-1.5">
        <div ref={(node) => { commandsRef.current = node; dragScrollX(node); }} role="toolbar" aria-label="Comandi della Lista" className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto py-1 lg:hidden [&>*]:shrink-0">
          {listCommands}
        </div>
      </div>
      <div className="hidden flex-wrap items-center justify-end gap-2 lg:flex">
        <div className="flex flex-wrap gap-2">
          {editable ? (
            <>
              <ShoppingToolbarButton label="Annulla lista" icon={FileX2}
                type="button"
                size="sm"
                variant="destructive"
                data-tour="spesa.annulla"
                disabled={listMutation.isPending}
                onClick={() => listMutation.mutate("cancel")}
              />
              <ShoppingToolbarButton label="Bozze" icon={FilePenLine} variant="outline" data-tour="spesa.bozze" disabled={listMutation.isPending} onClick={() => { setGenMounted(list?.id ?? null); setGenOpen("bozze"); }} />
              <Button type="button" size="sm" disabled={listMutation.isPending} onClick={openGeneration}>
                Invia ordini per fornitore
              </Button>
            </>
          ) : null}
          {list && list.status === "confermata" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={listMutation.isPending}
              onClick={() => listMutation.mutate("close")}
            >
              Chiudi lista
            </Button>
          ) : null}
          {list?.number ? (
            <>
              <Button asChild size="sm" variant="outline">
                <Link to="/acquisti/lista-spesa/stampa/$listId" params={{ listId: list.id }} search={{ tipo: "completa" }}>
                  Visualizza / Stampa
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/acquisti/lista-spesa/stampa/$listId" params={{ listId: list.id }} search={{ tipo: "diretti" }}>
                  Stampa acquisti diretti
                </Link>
              </Button>
            </>
          ) : null}
          {list ? (
            <ShoppingToolbarButton label="Nuova lista" icon={FilePlus2}
              type="button"
              size="sm"
              variant="outline"
              data-tour="spesa.nuova-lista"
              disabled={listMutation.isPending || createListMutation.isPending || !archivesQuery.data?.length}
              title="Lista straordinaria, non collegata all'inventario"
              onClick={requestNewList}
            />
          ) : null}
        </div>
      </div>

      <div data-tour="spesa.orario" className="hidden flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs md:flex">
        <div className="flex flex-wrap items-center gap-2">
          <AlarmClock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="font-semibold">Preparazione Lista della Spesa</span>
          <span className="text-muted-foreground">
            {scheduleQuery.isLoading ? "…" : describeOperationalSchedule(scheduleQuery.data)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && scheduleQuery.data ? (
            <Popover open={overrideOpen} onOpenChange={setOverrideOpen}>
              <PopoverTrigger asChild>
                <Button type="button" size="sm" variant="link" className="h-auto p-0 text-xs">
                  Cambia orario
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 space-y-3">
                <p className="text-xs font-medium">A che ora vuoi il promemoria?</p>
                <TimeWheelPicker value={overrideTime} onChange={setOverrideTime} />
                <div className="flex flex-col gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    disabled={overrideMutation.isPending}
                    onClick={() => overrideMutation.mutate(overrideTime)}
                  >
                    Solo oggi
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/amministrazione" search={{ sezione: "preferenze" }}>
                      Sempre (in Azienda → Preferenze)
                    </Link>
                  </Button>
                  {hasTodayOverride(scheduleQuery.data) ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={overrideMutation.isPending}
                      onClick={() => overrideMutation.mutate(null)}
                    >
                      Annulla l'eccezione di oggi
                    </Button>
                  ) : null}
                </div>
              </PopoverContent>
            </Popover>
          ) : null}
          <Button asChild size="sm" variant="link" className="h-auto p-0 text-xs">
            <Link to="/amministrazione" search={{ sezione: "preferenze" }}>
              Modifica in Azienda → Preferenze
            </Link>
          </Button>
        </div>
      </div>

      {!ready.showProducts && !previewMode && !listsQuery.isLoading && !pendingPickup ? (() => {
        // Ciclo concluso: la zona operativa è vuota, il passato vive nello Storico.
        const lastClosed = lists
          .filter((row) => row.status === "chiusa" && row.number)
          .sort((a, b) => String(b.closed_at ?? "").localeCompare(String(a.closed_at ?? "")))[0];
        return (
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <p className="text-base font-bold">Nessuna lista in corso</p>
            {lastClosed ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Ultima: <strong>{lastClosed.number}</strong>
                {lastClosed.closed_at ? ` · chiusa il ${new Date(lastClosed.closed_at).toLocaleDateString("it-IT")}` : ""}
              </p>
            ) : null}
            <Button asChild type="button" size="sm" variant="outline" className="mt-2">
              <Link to="/acquisti/lista-spesa/storico">Tutte le liste</Link>
            </Button>
          </div>
        );
      })() : null}

      {list && list.status !== "aperta" && list.status !== "confermata" ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          Stai consultando una lista dello Storico.
          {currentList ? (
            <Button size="sm" variant="link" className="h-auto p-0 text-xs font-bold text-destructive" onClick={() => setListId(currentList.id)}>
              Torna alla Lista in lavorazione
            </Button>
          ) : (
            <Button size="sm" variant="link" className="h-auto p-0 text-xs font-bold text-destructive" onClick={() => setListId(null)}>
              Chiudi consultazione
            </Button>
          )}
        </div>
      ) : null}

      {/* Unica scelta Card/Righe: vale sia per «Da inventario» sia per la Lista. */}
      {(evaluating && cycle) || ready.showProducts ? (
        <div className="hidden items-center justify-end gap-2 lg:flex">
        {(listOrdersQuery.data ?? []).some((order) => order.sent_at) ? <span className="mr-auto flex-1 text-center text-sm font-bold uppercase text-destructive" role="status">Ordine inviato</span> : null}
        <span className="text-xs text-muted-foreground">Vista prodotti</span>
          <div className="grid grid-cols-2 rounded-md border border-border p-0.5" role="group" aria-label="Visualizzazione prodotti">
            <ShoppingToolbarButton label="Card" icon={LayoutGrid} variant={viewMode === "card" ? "default" : "ghost"} aria-pressed={viewMode === "card"} onClick={() => changeViewMode("card")} />
            <ShoppingToolbarButton label="Righe" icon={Rows3} variant={viewMode === "row" ? "default" : "ghost"} aria-pressed={viewMode === "row"} onClick={() => changeViewMode("row")} />
          </div>
          {clearQuantitiesControl}
        </div>
      ) : null}

      {listId !== NEXT_PURCHASE && evaluating && cycle && (!list || list.id === linkedList?.id) ? (
        // Il collegamento «Da inventario — mostra il riquadro» non è più mostrato, né su
        // cellulare né su computer: il riquadro compare da solo quando non restano ordini
        // in attesa di ritiro. L'interruttore showInventoryEvaluation resta al suo posto.
        pendingPickup && !showInventoryEvaluation ? null : (
          <InventoryEvaluation
            companyId={companyId}
            cycle={cycle}
            linkedList={linkedList}
            existingProductIds={listProductIds}
            onEnsureList={ensureInventoryList}
            layout={viewMode}
            values={evalValues}
            onValuesChange={setEvalValues}
            hideItems
          />
        )
      ) : listId !== NEXT_PURCHASE && cycle?.color === "rosso" && cycle.evaluated_at && (!list || list.id === cycle.list_id) ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <span className="font-semibold">Ciclo acquisti da completare:</span> valutazione terminata,{" "}
          {cycle.cycle_outcome === "da_verificare"
            ? `ciclo chiuso con ${cycle.to_verify} elementi da verificare.`
            : `${cycle.missing_orders} acquisti ancora senza ordine.`}{" "}
          <Link className="underline" to="/acquisti/ordini">Vai agli Ordini</Link>
        </p>
      ) : null}

      {!ready.showProducts && !showPending ? (
        pendingPickup ? null : (
          <p className="text-sm text-muted-foreground">
            {archivesQuery.isSuccess && (archivesQuery.data?.length ?? 0) === 0 ? (
              <>
                Non hai ancora prodotti tuoi. Aggiungili dal catalogo dei fornitori: compariranno qui con i filtri.{" "}
                <Link className="font-semibold text-foreground underline" to="/acquisti/catalogo">Apri il Catalogo fornitori</Link>
              </>
            ) : "Nessuna Lista in lavorazione. Apri «Tutte le liste»."}
          </p>
        )
      ) : (
        <>
          {list ? (
          <p className="text-xs text-muted-foreground max-md:hidden">
            Creata {dateTimeShort(list.created_at)}
            {list.confirmed_at ? ` · confermata ${dateTimeShort(list.confirmed_at)}` : ""}
            {list.closed_at ? ` · chiusa ${dateTimeShort(list.closed_at)}` : ""}
          </p>
          ) : null}

          {/* Barra operativa */}
          <div data-tour="spesa.barra" className="sticky top-14 z-10 min-w-0 space-y-1.5 rounded-md border border-border bg-card p-1.5 max-md:-mx-1 max-md:rounded-none max-md:border-0 max-md:bg-background max-md:px-1 max-md:py-1.5 lg:top-0">
            <div className="flex min-w-0 items-center gap-1.5">
            <div data-tour="spesa.ricerca" className="relative min-w-0 flex-1">
              <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                className={`h-8 pl-7 pr-9 text-xs${search ? " border-primary bg-primary/10 font-medium text-primary" : ""}`}
                value={search}
                placeholder="Cerca prodotto"
                aria-label="Cerca prodotto in lista"
                onChange={(event) => setSearch(event.target.value)}
              />
              {search ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0.5 top-1/2 size-7 -translate-y-1/2 text-muted-foreground"
                  aria-label="Cancella ricerca prodotto"
                  title="Cancella ricerca"
                  onClick={(event) => {
                    setSearch("");
                    event.currentTarget.parentElement?.querySelector("input")?.focus();
                  }}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
            {commandsOffScreen ? (
              <Button type="button" size="icon" variant={commandsOpen ? "default" : "outline"} className="size-8 shrink-0 lg:hidden" aria-label={commandsOpen ? "Nascondi comandi" : "Mostra comandi"} aria-expanded={commandsOpen} onClick={() => setCommandsOpen((current) => !current)}>
                <Grip aria-hidden="true" />
              </Button>
            ) : null}
            </div>
            {commandsOffScreen && commandsOpen ? (
              <div ref={dragScrollX} role="toolbar" aria-label="Comandi rapidi della Lista" className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto lg:hidden [&>*]:shrink-0">
                {listCommands}
              </div>
            ) : null}
            <div ref={dragScrollX} data-tour="spesa.filtri" aria-label="Filtri prodotti" className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible [&>*]:shrink-0">
            <Button type="button" size="sm" variant="outline" className="hidden h-8 px-2 text-xs md:inline-flex" onClick={() => setPrintOpen(true)} disabled={catalog.loading}><Printer aria-hidden="true" />Stampa risultati</Button>
            {/* Il filtro Preferiti resta sempre visibile: un tocco lo accende, un altro lo spegne. */}
            <Button
              type="button"
              size="sm"
              variant={flags.has("preferiti") ? "default" : "outline"}
              className="h-8 px-2 text-xs"
              data-tour="spesa.preferiti"
              aria-pressed={flags.has("preferiti")}
              onClick={() => toggleFlag("preferiti", !flags.has("preferiti"))}
            >
              ★ Preferiti
            </Button>
            <Button type="button" size="sm" variant={onlyMissing ? "default" : "outline"} className="h-8 px-2 text-xs" aria-pressed={onlyMissing} onClick={() => setOnlyMissing((current) => !current)}>
              {allEntries.length + requiredCatalog.length - missingEntries.length - missingCatalog.length} / {allEntries.length + requiredCatalog.length} · Da inserire
            </Button>
            {/* Cellulare: «Tutti» spegne Preferiti; i 3 puntini gialli raccolgono tutti i filtri. */}
            <Button
              type="button"
              size="sm"
              variant={flags.has("preferiti") ? "outline" : "default"}
              className="h-8 px-3 text-xs md:hidden"
              aria-pressed={!flags.has("preferiti")}
              onClick={() => {
                toggleFlag("preferiti", false);
                setCatalogLimit(catalogLimitForAllProducts(catalog.entries.length));
              }}
            >
              Tutti
            </Button>
            <Dialog>
              <DialogTrigger asChild>
                <Button type="button" size="icon" className="relative ml-auto h-8 w-8 bg-accent text-accent-foreground hover:bg-accent/90 md:hidden" aria-label="Tutti i filtri">
                  <MoreHorizontal className="size-5" aria-hidden="true" />
                </Button>
              </DialogTrigger>
              <DialogContent aria-describedby={undefined} className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm flex-col gap-3 rounded-lg p-3">
                <DialogHeader className="shrink-0 pr-8 text-left">
                  <DialogTitle className="text-sm">Filtri e visualizzazione</DialogTitle>
                </DialogHeader>
                {/* Il dito scorre sempre l'elenco: il gesto resta qui e non viene fermato dal blocco pagina della finestra. */}
                <div ref={dragScrollY} data-menu-scroll className="min-h-0 flex-1 touch-pan-y space-y-2 overflow-y-auto overscroll-contain pb-1" onTouchMove={(event) => event.stopPropagation()} onWheel={(event) => event.stopPropagation()}>
                {ready.canPrepare || (!list && previewMode) ? (
                  <Button type="button" size="sm" className="h-8 w-full text-xs" onClick={() => setAddOpen(true)}>
                    <Plus aria-hidden="true" />Aggiungi prodotti
                  </Button>
                ) : null}
                <CardOrderButton order={cardOrder} ids={shownItems.flatMap((item) => item.kind === "entry" ? [item.value.row.product_id] : item.value.ownProductId ? [item.value.ownProductId] : [])} />
                <Select value={category} onValueChange={(value) => { setCategory(value); setSubcategory("all"); }}>
                  <SelectTrigger className="h-8 w-full text-xs" aria-label="Categoria"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutte le categorie</SelectItem>
                    {categories.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={subcategory} onValueChange={setSubcategory}>
                  <SelectTrigger className="h-8 w-full text-xs" aria-label="Sottocategoria"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Tutte le sottocategorie</SelectItem>{subcategories.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={supplierFilter} onValueChange={setSupplierFilter}>
                  <SelectTrigger className="h-8 w-full text-xs" aria-label="Fornitore"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutti i fornitori</SelectItem>
                    {supplierOptions.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {FILTER_GROUPS.map(([title, group]) => (
                  <div key={title}>
                    <p className="px-1 text-[10px] font-semibold uppercase text-muted-foreground">{title}</p>
                    {group.filter(([flag]) => flag !== "preferiti").map(([flag, label]) => (
                      <label key={flag} className="flex items-center gap-2 rounded px-1 py-1 text-xs hover:bg-muted">
                        <Checkbox checked={flags.has(flag)} onCheckedChange={(checked) => toggleFlag(flag, checked === true)} />
                        {label}
                      </label>
                    ))}
                  </div>
                ))}
                <div>
                  <p className="px-1 text-[10px] font-semibold uppercase text-muted-foreground">Cosa vedere nelle {displayTarget}</p>
                  {viewMode === "card" ? densityControl : null}
                  {displayFields.map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2 rounded px-1 py-1 text-xs hover:bg-muted">
                      <Checkbox checked={display.prefs[field]} onCheckedChange={(checked) => display.setField(field, checked === true)} />
                      {label}
                    </label>
                  ))}
                  {display.changed ? <Button type="button" size="sm" variant="ghost" className="h-7 w-full text-xs" onClick={display.reset}>Ripristina predefinite</Button> : null}
                </div>
                {activeFilters || search ? (
                  <Button type="button" size="sm" variant="ghost" className="h-7 w-full text-xs" onClick={resetFilters}>Azzera filtri</Button>
                ) : null}
                </div>
              </DialogContent>
            </Dialog>
            <Select value={category} onValueChange={(value) => { setCategory(value); setSubcategory("all"); }}>
              <SelectTrigger className={`hidden h-8 w-36 text-xs md:flex${category !== "all" ? " border-primary bg-primary font-medium text-primary-foreground" : ""}`} aria-label="Categoria">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le categorie</SelectItem>
                {categories.map((value) => (
                  <SelectItem key={value} value={value}>{value}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={subcategory} onValueChange={setSubcategory}>
                  <SelectTrigger className="hidden h-8 w-40 text-xs md:flex" aria-label="Sottocategoria"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Tutte le sottocategorie</SelectItem>{subcategories.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={supplierFilter} onValueChange={setSupplierFilter}>
              <SelectTrigger className={`hidden h-8 w-36 text-xs md:flex${supplierFilter !== "all" ? " border-primary bg-primary font-medium text-primary-foreground" : ""}`} aria-label="Fornitore">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i fornitori</SelectItem>
                {supplierOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" size="sm" variant={flags.size ? "default" : "outline"} className="hidden h-8 px-2 text-xs md:inline-flex">
                  <SlidersHorizontal aria-hidden="true" />
                  Filtra card{flags.size ? ` (${flags.size})` : ""}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" collisionPadding={8} className="max-h-(--radix-popover-content-available-height) w-64 touch-pan-y overflow-y-auto overscroll-contain p-2">
                <p className="px-1 pb-1 text-[11px] text-muted-foreground">Quali prodotti voglio vedere?</p>
                <div className="grid gap-2">
                  {FILTER_GROUPS.map(([title, group]) => (
                    <div key={title}>
                      <p className="px-1 text-[10px] font-semibold uppercase text-muted-foreground">{title}</p>
                      {group.map(([flag, label]) => (
                        <label key={flag} className="flex items-center gap-2 rounded px-1 py-1 text-xs hover:bg-muted">
                          <Checkbox checked={flags.has(flag)} onCheckedChange={(checked) => toggleFlag(flag, checked === true)} />
                          {label}
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            {/* Da tablet in su: un'etichetta per ogni filtro attivo. Sul telefono nessun numero né etichetta: i filtri si tolgono dal menu. */}
            {FILTER_GROUPS.flatMap(([, group]) => group)
              .filter(([flag]) => flag !== "preferiti" && flags.has(flag))
              .map(([flag, label]) => (
                <button
                  key={flag}
                  type="button"
                  onClick={() => toggleFlag(flag, false)}
                  className="hidden md:inline-flex h-8 items-center gap-1 rounded-full border border-primary bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/85"
                  aria-label={`Togli il filtro ${label}`}
                >
                  {label}
                  <X className="size-3 text-primary-foreground/70" aria-hidden="true" />
                </button>
              ))}
            </div>
            <div aria-label="Comandi prodotti" className="max-md:hidden flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible [&>*]:shrink-0">
            {ready.canPrepare || (!list && previewMode) ? (
              <Button type="button" size="sm" className="h-8 px-2 text-xs" data-tour="spesa.aggiungi" onClick={() => setAddOpen(true)}>
                <Plus aria-hidden="true" />
                Aggiungi prodotti
              </Button>
            ) : null}
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" size="sm" variant={hiddenFields ? "default" : "outline"} className="h-8 px-2 text-xs">
                  <Eye aria-hidden="true" />
                  Visualizza dati{hiddenFields ? ` (${hiddenFields} modificati)` : ""}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" collisionPadding={8} className="max-h-(--radix-popover-content-available-height) w-64 touch-pan-y overflow-y-auto overscroll-contain p-2">
                <p className="px-1 pb-1 text-[11px] text-muted-foreground">
                  Cosa vedere nelle {displayTarget}: la scelta resta salvata. Non nasconde prodotti e non modifica dati.
                </p>
                {viewMode === "card" ? densityControl : null}
                <div className="grid max-h-80 gap-0.5 overflow-y-auto">
                  {displayFields.map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2 rounded px-1 py-1 text-xs hover:bg-muted">
                      <Checkbox checked={display.prefs[field]} onCheckedChange={(checked) => display.setField(field, checked === true)} />
                      {label}
                    </label>
                  ))}
                </div>
                {hiddenFields ? (
                  <Button type="button" size="sm" variant="ghost" className="mt-1 h-7 w-full text-xs" onClick={display.reset}>
                    Ripristina predefinite
                  </Button>
                ) : null}
              </PopoverContent>
            </Popover>
            <CardOrderButton order={cardOrder} ids={shownItems.flatMap((item) => item.kind === "entry" ? [item.value.row.product_id] : item.value.ownProductId ? [item.value.ownProductId] : [])} />
            <Button type="button" size="sm" variant="outline" className="h-8 px-2 text-xs" disabled title="Disponibile a breve">
              <Printer aria-hidden="true" />
              Stampa · Disponibile a breve
            </Button>
            {activeFilters || search ? (
              <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={resetFilters}>
                Azzera filtri
              </Button>
            ) : null}
            </div>
          </div>

          {list ? (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 rounded-md border border-border bg-muted/30 px-2.5 py-1.5 text-xs max-md:hidden" data-tour="spesa.contatori" aria-label="Contatori della Lista">
              <span className="max-md:min-w-0 max-md:truncate">
                Prodotti <strong>{counters.products}</strong> · Preferiti <strong>{counters.favorites}</strong> · In Lista <strong>{counters.inList}</strong> ·
                Con quantità <strong>{counters.withQuantity}</strong> · Da inserire <strong className={counters.toFill ? "text-warning-foreground" : undefined}>{counters.toFill}</strong>
                {counters.excluded ? ` · ${counters.excluded} esclusi` : ""}
              </span>
              <span className="text-muted-foreground max-md:hidden">
                ★ Preferiti in Lista <strong className="text-foreground">{counters.favInList}</strong> · Compilati <strong className="text-foreground">{counters.favFilled}</strong> · Mancanti{" "}
                <strong className="text-foreground">{counters.favMissing}</strong>
              </span>
            </div>
          ) : null}

          <SupplierLegend tones={legendTones} active={supplierTintFilter} onToggle={setSupplierTintFilter} />
          <div className="@container" data-density={viewMode === "card" ? density : undefined}>
          <div
            data-tour="spesa.card"
            className={
              viewMode === "card" && density === "compact"
                ? COMPACT_GRID_CLASS
                : viewMode === "card"
                ? // Colonne decise dallo spazio reale, massimo 4: card compatta (172px) solo su spazi stretti, altrimenti almeno 232px.
                  "grid grid-cols-1 items-start gap-2 @min-[600px]:grid-cols-[repeat(auto-fill,minmax(max(290px,calc((100%_-_1.5rem)/4)),1fr))]"
                : "grid grid-cols-1 gap-1.5"
            }
          >
            {shownItems.map((item) => {
              if (item.kind === "catalog") {
                const entry = item.value;
                return (
                  <div key={`${list?.id ?? "next-purchase"}:${entry.key}`} id={`review-catalog-${entry.key}`} className="min-w-0">
                  <SupplierTintFrame tones={itemTones(item)} directPurchase={itemDirectPurchase(item)} showNames={display.prefs.suppliers}>
                  <CardOrderArrows order={cardOrder} id={entry.ownProductId ?? ""} name={entry.description ?? entry.code} ids={shownItems.flatMap((i) => i.kind === "entry" ? [i.value.row.product_id] : i.value.ownProductId ? [i.value.ownProductId] : [])} />
                  <MemoCatalogProductCard
                    key={`${list?.id ?? "next-purchase"}:${entry.key}`}
                    mobileOpen={mobileOpenId === entry.key}
                    onToggleMobile={stable(`${entry.key}:c:onToggleMobile`, () => setMobileOpenId((current) => toggleMobileCard(current, entry.key)))}
                    entry={entry}
                    companyId={companyId}
                    show={shownPrefs}
                    stock={entry.ownProductId ? stockQuery.data?.get(entry.ownProductId) : undefined}
                    layout={viewMode}
                    imageUrl={catalogImages.get(entry.key) ?? null}
                    imageEditable={imageEditable}
                    isFavorite={Boolean(entry.ownProductId && catalog.favorites.has(entry.ownProductId))}
                    favoriteDisabled={catalogActions.favorite.isPending || (Boolean(entry.ownProductId) && !catalog.favoritesReady)}
                    canAdd={ready.canPrepare || previewMode}
                    // Blocco condiviso solo mentre la prima conferma crea la Lista: dopo, ogni card attende solo il proprio salvataggio.
                    adding={!list && catalogActions.add.isPending}
                    deferred
                    onToggleFavorite={stable(`${entry.key}:c:onToggleFavorite`, () =>
                      catalogActions.favorite.mutate({
                        entry,
                        value: !(entry.ownProductId && catalog.favorites.has(entry.ownProductId)),
                      })
                    )}
                    draftValue={catalogValues[entry.key]?.raw ?? ""}
                    draftUnit={catalogValues[entry.key]?.unit ?? null}
                    onQuantityChange={stable(`${entry.key}:c:onQuantityChange`, (raw, unit) => setCatalogValues((current) => ({ ...current, [entry.key]: { ...current[entry.key], raw, unit } })))}
                    destination={catalogValues[entry.key]?.dest ?? null}
                    onDestinationChange={stable(`${entry.key}:c:onDestinationChange`, (dest: CatalogDestination) => setCatalogValues((current) => ({ ...current, [entry.key]: { raw: current[entry.key]?.raw ?? "", unit: current[entry.key]?.unit ?? null, dest } })))}
                    onDraftChange={stable(`${entry.key}:c:onDraftChange`, (dirty) => setCatalogDrafts((current) => { if (current.has(entry.key) === dirty) return current; const next = new Set(current); if (dirty) next.add(entry.key); else next.delete(entry.key); return next; }))}
                    nonPurchase={catalogNotBuying.has(entry.key)}
                    onNonPurchase={stable(`${entry.key}:c:onNonPurchase`, () => setCatalogNotBuying((current) => new Set(current).add(entry.key)))}
                    onRestoreNonPurchase={stable(`${entry.key}:c:onRestoreNonPurchase`, () => setCatalogNotBuying((current) => { const next = new Set(current); next.delete(entry.key); return next; }))}
                    saving={catalogSaving[entry.key] ?? null}
                    onAdd={stable(`${entry.key}:c:onAdd`, async (quantity, unitCode) => {
                      const commitAdded = async (added: { itemId: string }) => {
                        setEdits((current) => ({ ...current, [added.itemId]: String(quantity) }));
                        const unitId = await addedItemUnitId(added.itemId, unitCode);
                        setUnitEdits((current) => ({ ...current, [added.itemId]: { unitId, unitCode } }));
                        await commitQuantity(added.itemId, { quantity, unitId, unitCode });
                        setUnitEdits((current) => { const next = { ...current }; delete next[added.itemId]; return next; });
                      };
                      // Prima conferma: si attende solo la creazione della Lista e della riga; il resto va in sottofondo.
                      const created = list ? null : await catalogActions.add.mutateAsync({ entry, quantity, unitCode });
                      // Card liberata subito: la catena prosegue in coda per prodotto (mai doppie aggiunte).
                      setCatalogSaving((current) => ({ ...current, [entry.key]: { quantity, unitCode } }));
                      void catalogChain
                        .run(entry.key, async () => commitAdded(created ?? (await catalogActions.add.mutateAsync({ entry, quantity, unitCode }))))
                        .catch(() => {
                          // Errore già segnalato: la quantità torna nel campo per riprovare (se non ne è stata scritta un'altra).
                          setCatalogValues((current) => current[entry.key]?.raw.trim() ? current : { ...current, [entry.key]: { raw: String(quantity), unit: unitCode } });
                        })
                        .finally(() => {
                          if (!catalogChain.has(entry.key)) setCatalogSaving((current) => { const next = { ...current }; delete next[entry.key]; return next; });
                        });
                    })}
                  />
                  </SupplierTintFrame>
                  </div>
                );
              }
              const { kind, row, extra, stock } = item.value;
              return <SupplierTintFrame key={row.item_id} tones={itemTones(item)} directPurchase={itemDirectPurchase(item)} showNames={display.prefs.suppliers}><CardOrderArrows order={cardOrder} id={row.product_id} name={row.description ?? row.code} ids={shownItems.flatMap((i) => i.kind === "entry" ? [i.value.row.product_id] : i.value.ownProductId ? [i.value.ownProductId] : [])} />{kind === "pending" ? (
                <MemoShoppingListCard
                  key={row.item_id}
                  mobileOpen={mobileOpenId === row.item_id}
                  onToggleMobile={stable(`${row.item_id}:p:onToggleMobile`, () => setMobileOpenId((current) => toggleMobileCard(current, row.item_id)))}
                  show={shownPrefs}
                  pending
                  deferred
                  layout={viewMode}
                  row={row}
                  extra={extra}
                  stock={stock}
                  editable={Boolean(editable || previewMode)}
                  imageEditable={imageEditable}
                  quantityInput={pendingInput(row)}
                  onQuickAdd={stable(`${row.item_id}:p:onQuickAdd`, (step) => pendingQuickAdd(row, step))}
                  companyId={companyId}
                  favoritePending={favoriteMutation.isPending}
                  onToggleFavorite={stable(`${row.item_id}:p:onToggleFavorite`, () => favoriteMutation.mutate({ productId: row.product_id, favorite: !pendingFavorites.has(row.product_id) }))}
                  onOpenSuppliers={stable(`${row.item_id}:p:onOpenSuppliers`, () => undefined)}
                  onRemove={stable(`${row.item_id}:p:onRemove`, () => undefined)}
                  pendingQuantity={parseQuantity(evalValues[row.product_id] ?? "")}
                  evaluation={savedEvaluations.get(row.product_id)}
                  excluded={savedEvaluations.get(row.product_id)?.status === "non_acquistare"}
                  onRestore={stable(`${row.item_id}:p:onRestore`, () => decidePending(row.product_id, "da_valutare"))}
                  lockPending={confirmingIds.has(row.product_id)}
                  onToggleLock={stable(`${row.item_id}:p:onToggleLock`, () => void confirmPending(row))}
                />
              ) : (
              <MemoShoppingListCard
                key={row.item_id}
                mobileOpen={mobileOpenId === row.item_id}
                onToggleMobile={stable(`${row.item_id}:l:onToggleMobile`, () => setMobileOpenId((current) => toggleMobileCard(current, row.item_id)))}
                show={shownPrefs}
                companyId={companyId}
                layout={viewMode}
                deferred
                onQuickAdd={stable(`${row.item_id}:l:onQuickAdd`, (step) => quickAdd(row, step))}
                row={row}
                extra={unitEdits[row.item_id] && extra ? { ...extra, decidedUnitId: unitEdits[row.item_id]?.unitId ?? null, decidedUnitCode: unitEdits[row.item_id]?.unitCode ?? null } : extra}
                stock={stock}
                editable={Boolean(editable)}
                imageEditable={imageEditable}
                listConfirmed={list?.status === "confermata"}
                quantityInput={quantityInput(row, "h-9 max-md:h-8 min-w-0 flex-1 text-right text-base max-md:text-sm font-bold")}
                favoritePending={favoriteMutation.isPending}
                onToggleFavorite={stable(`${row.item_id}:l:onToggleFavorite`, () =>
                  favoriteMutation.mutate({ productId: row.product_id, favorite: !extras.get(row.item_id)?.isFavorite })
                )}
                onOpenSuppliers={stable(`${row.item_id}:l:onOpenSuppliers`, () => setSplitItem(row))}
                onCopyToOwnProducts={stable(`${row.item_id}:l:onCopyToOwnProducts`, copyHandler(row.product_id))}
                onRemove={stable(`${row.item_id}:l:onRemove`, () => removeMutation.mutate(row.item_id))}
                onSaveNotes={stable(`${row.item_id}:l:onSaveNotes`, 
                  editable
                    ? async (notes, remember) => {
                        try {
                          await itemNotesMutation.mutateAsync({ itemId: row.item_id, notes, remember });
                          return true;
                        } catch {
                          return false;
                        }
                      }
                    : undefined
                )}
                onToggleLock={stable(`${row.item_id}:l:onToggleLock`, () => void toggleLock(row))}
                draftQuantity={confirmationQuantity(edits[row.item_id], row.decided_quantity === null ? null : Number(row.decided_quantity))}
                quantityLocked={shoppingCardQuantityLocked({ lockedAt: extra?.lockedAt, orderState: extra?.orderState, unlocked: unlockedIds.has(row.item_id) })}
                excluded={excludedQuery.data?.has(row.item_id) ?? false}
                onRestore={stable(`${row.item_id}:l:onRestore`, () => void excludeItem(row.item_id, "restore").catch(() => undefined))}
                saving={savingIds.has(row.item_id)}
                memory={memoryQuery.data?.get(row.product_id) ?? null}
                lockPending={savingIds.has(row.item_id)}
                onClearQuantity={stable(`${row.item_id}:l:onClearQuantity`, () => {
                  setEdits((current) => ({ ...current, [row.item_id]: "" }));
                })}
                onProposeUnit={stable(`${row.item_id}:l:onProposeUnit`, (unit) => {
                  if (unit) proposedUnits.current.set(row.item_id, unit);
                  else proposedUnits.current.delete(row.item_id);
                })}
                onFixUnit={stable(`${row.item_id}:l:onFixUnit`, (unitId, unitCode, quantity) => {
                  setEdits((current) => ({ ...current, [row.item_id]: String(quantity) }));
                  setUnitEdits((current) => ({ ...current, [row.item_id]: { unitId, unitCode } }));
                })}
                onUnitChange={stable(`${row.item_id}:l:onUnitChange`, (unitId, unitCode) => {
                  setUnitEdits((current) => ({ ...current, [row.item_id]: { unitId, unitCode } }));
                })}
              />
              )}</SupplierTintFrame>;
            })}
          </div>
          </div>
          {catalogHidden ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setCatalogLimit((v) => v + 60)}>
              Mostra altri prodotti ({catalogHidden})
            </Button>
          ) : null}
          {showCatalog && catalog.loading ? <p className="text-xs text-muted-foreground">Caricamento prodotti dei fornitori…</p> : null}

          {!merged.length && !overviewQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">
              {allRows.length || pendingEntries.length ? "Nessun prodotto con questi filtri." : "Nessun prodotto."}
            </p>
          ) : null}

          {/* Riepilogo finale: il comando di conferma sta nella barra fissa in basso */}
          {list && allRows.length ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
              <span>
                <strong>{summary.total}</strong> prodotti · <strong>{summary.assigned}</strong> assegnati ·{" "}
                <strong>{summary.partial}</strong> parziali · <strong>{summary.toFix}</strong> da sistemare
                {summary.excluded ? ` · ${summary.excluded} esclusi` : ""}
                {pendingEntries.length ? ` · ${pendingEntries.length} da valutare` : ""}
                {summary.visible !== summary.total + summary.excluded ? (
                  <span className="block text-muted-foreground">Visibili {summary.visible} su {summary.total + summary.excluded} (filtri attivi: i conteggi valgono per tutta la Lista)</span>
                ) : null}
                {summary.open ? (
                  <span className="block text-muted-foreground">
                    Ogni prodotto deve avere un fornitore o una quota di acquisto diretto prima della conferma.
                  </span>
                ) : null}
              </span>
              {list.status === "confermata" ? (
                <Button asChild size="sm" variant="outline" className="h-8">
                  <Link to="/acquisti/ordini">Vai agli Ordini per creare le bozze</Link>
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      {acceptsDrafts && (ready.canPrepare || previewMode || displayedCartLines.length) ? <EntryCartDock
        supplierTone={supplierColors.toneByName}
        areaLabel="Lista della Spesa"
        cartLayout="da-inviare"
        lines={displayedCartLines}
        confirmedLines={confirmedCartLines}
        reviewSignal={cartReviewSignal}
        openReviewSignal={cartBackSignal}
        missing={cartMissing}
        progress={cartProgress}
        saving={cartSaving}
        confirmDisabled={!ready.canPrepare && !previewMode}
        secondaryAction={list && editable && allRows.length ? { label: (listOrdersQuery.data ?? []).some((order) => order.sent_at) ? "Ordini inviati" : "Invia ordini per fornitore", highlight: (listOrdersQuery.data ?? []).some((order) => order.sent_at), disabled: listMutation.isPending, allowWithDrafts: true, onClick: openGeneration } : undefined}
        onQuantityChange={changeCartQuantity}
        onRemove={removeCartLine}
        onRevealMissing={revealMissing}
        onConfirm={() => { void saveShoppingCart(); }}
        onContinue={list ? () => setSupplierOrdersOpen(true) : undefined}
        onRetry={() => { void saveShoppingCart(); }}
      /> : null}

      {list ? <SupplierOrdersDialog open={supplierOrdersOpen} onOpenChange={setSupplierOrdersOpen} companyId={companyId} listId={list.id} supplierTone={supplierColors.toneByName}
        onBack={() => { setSupplierOrdersOpen(false); setCartBackSignal((current) => current + 1); }}
        saveErrors={displayedCartLines.filter((line) => line.error).map((line) => ({ id: line.id, label: line.label, message: line.error! }))}
        onGoToItem={(itemId) => {
          setSupplierOrdersOpen(false);
          setUnlockedIds((current) => unlockSelectedProduct(current, itemId));
          setMobileOpenId(itemId);
          revealItem(itemId);
          void assignAutomaticDestinationOnFix(itemId);
        }}
        onListClosed={() => {
        clearShoppingDraft();
        setSupplierOrdersOpen(false);
        ordinaryIdRef.current = null;
        setListId(NEXT_PURCHASE);
        setMobileOpenId(null);
      }} /> : null}

      {addOpen && ready.showProducts ? (
        <AddProductsDialog
          companyId={companyId}
          listId={list?.id ?? null}
          resolveListId={resolvePurchaseList}
          archiveId={list?.archive_id ?? archivesQuery.data?.[0]?.id ?? ""}
          existingProductIds={new Set(allRows.map((row) => row.product_id))}
          open={addOpen}
          onOpenChange={setAddOpen}
        />
      ) : null}

      {list && editable ? <MissingQuantitiesDialog open={missingOpen} onOpenChange={setMissingOpen}
        items={completionEntries.map((entry) => ({ id: entry.id, code: entry.row.code, name: entry.row.description ?? entry.row.code, stock: entry.stock, empty: hasEmptyCompletionQuantity(entry) }))}
        renderEditor={completionEditor} busy={bulkCompletionBusy || savingIds.size > 0 || confirmingIds.size > 0 || exclusionMutation.isPending || saveEvaluation.isPending || overviewQuery.isFetching || excludedQuery.isFetching}
        onExcludeEmpty={excludeEmptyCompletion}
        onContinue={() => { setMissingOpen(false); openGeneration(); }} /> : null}
      {genMounted && lists.some((row) => row.id === genMounted) ? (
        <GenerateOrdersDialog
          companyId={companyId}
          listId={genMounted}
          open={genOpen !== null}
          mode={genOpen ?? "genera"}
          catalogProducts={reviewCatalog}
          onGoToCatalog={(key) => {
            setGenOpen(null);
            setListId(genMounted);
            resetFilters();
            setViewMode("card");
            setCatalogLimit(Math.max(60, catalog.entries.length));
            setCatalogNotBuying((current) => { const next = new Set(current); next.delete(key); return next; });
            setMobileOpenId(key);
            window.setTimeout(() => {
              const target = document.getElementById(`review-catalog-${key}`);
              target?.scrollIntoView({ behavior: "smooth", block: "center" });
              target?.classList.add("ring-2", "ring-primary", "rounded-md");
              window.setTimeout(() => target?.classList.remove("ring-2", "ring-primary", "rounded-md"), 3000);
            }, 250);
          }}
          onOpenChange={(next) => { if (!next) setGenOpen(null); }}
          onCompleteQuantities={() => { setListId(genMounted); setGenOpen(null); setMissingOpen(true); }}
          onGoToItem={(itemId) => {
            setGenOpen(null);
            setListId(genMounted);
            setUnlockedIds((current) => unlockSelectedProduct(current, itemId));
            setMobileOpenId(itemId);
            revealItem(itemId);
          }}
          onGenerated={() => {
            if (listId === NEXT_PURCHASE) return;
            ordinaryIdRef.current = null;
            clearShoppingDraft();
            setListId(NEXT_PURCHASE);
            setMobileOpenId(null);
            setMissingOpen(false);
          }}
          onListClosed={() => {
            clearShoppingDraft();
            setGenOpen(null);
            setGenMounted(null);
            ordinaryIdRef.current = null;
            setListId(NEXT_PURCHASE);
          }}
        />
      ) : null}
      {closeOpen && list && editable ? (
        <CloseListDialog
          companyId={companyId}
          listId={list.id}
          open={closeOpen}
          onOpenChange={setCloseOpen}
          onClosed={() => {
            clearShoppingDraft();
            setCloseOpen(false);
            // Area operativa pulita: la prossima azione crea una nuova Lista.
            setListId(null);
          }}
          onGoToItem={(itemId) => {
            setCloseOpen(false);
            window.setTimeout(() => document.getElementById(`item-${itemId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
          }}
        />
      ) : null}
      <Dialog open={Boolean(draftLeave)} onOpenChange={(open) => { if (!open) setDraftLeave(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Quantità non confermate</DialogTitle>
            <DialogDescription>{draftLeave?.message}</DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-accent/60 bg-accent/25 p-3 text-sm">Puoi scartare soltanto le bozze e continuare. Le quantità già confermate non cambiano.</p>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setDraftLeave(null)}>Torna a inserire</Button>
            <Button type="button" onClick={() => { const pending = draftLeave; setDraftLeave(null); if (pending) { clearShoppingDraft(); pending.onDiscard(); } }}>Scarta bozza e continua</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={newListOpen} onOpenChange={(open) => { if (!createListMutation.isPending) setNewListOpen(open); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nuova Lista della Spesa</DialogTitle>
            <DialogDescription>Come vuoi iniziare? La data «Per quando serve» viene proposta dalle preferenze.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-auto flex-col items-start gap-0.5 py-2 text-left"
              disabled={createListMutation.isPending}
              onClick={() => createListMutation.mutate("preferiti")}
            >
              <span className="font-semibold">Solo i preferiti</span>
              <span className="text-xs font-normal text-muted-foreground">La lista nasce con tutti i prodotti preferiti, quantità da riempire.</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-auto flex-col items-start gap-0.5 py-2 text-left"
              disabled={createListMutation.isPending}
              onClick={() => createListMutation.mutate("tutti")}
            >
              <span className="font-semibold">Tutti i prodotti</span>
              <span className="text-xs font-normal text-muted-foreground">L'intero catalogo della tua azienda, quantità da riempire.</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-auto flex-col items-start gap-0.5 py-2 text-left"
              disabled={createListMutation.isPending}
              onClick={() => createListMutation.mutate("vuota")}
            >
              <span className="font-semibold">Lista vuota</span>
              <span className="text-xs font-normal text-muted-foreground">Aggiungo io i prodotti manualmente, come prima.</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>


      {copyOrigin ? (
        <CopyToOwnProductsFlow
          companyId={companyId}
          userId={identity?.userId ?? null}
          origin={copyOrigin}
          onClose={closeCopy}
        />
      ) : null}

      {splitItem ? (
        <SupplierSplitDialog
          companyId={companyId}
          item={splitItem}
          open={Boolean(splitItem)}
          editable={Boolean(editable)}
          b2bSupplierIds={b2bSupplierIds}
          onOpenChange={(open) => {
            if (!open) {
              setSplitItem(null);
              void queryClient.invalidateQueries({ queryKey: ["shopping-extras-assignments"] });
            }
          }}
        />
      ) : null}
    </div>
  );
}
