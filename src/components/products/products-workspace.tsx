import { csvCell } from '@/lib/csv-safe';
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { ColumnOrderState, ColumnSizingState, SortingState, VisibilityState } from "@tanstack/react-table";
import { Columns3, Download, Eye, EyeOff, FileUp, MoreHorizontal, PackagePlus, Printer, Ruler, RotateCcw, Search, SlidersHorizontal, SquareCheckBig } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import { SupplierCatalogView } from "@/components/catalog/supplier-catalog-view";
import { AppShell } from "@/components/app-shell";
import { ProductDetailPanel } from "@/components/products/product-detail-panel";
import { ProductDetailSheet, type ProductDetailTab } from "@/components/products/product-detail-sheet";
import { ProductGrid } from "@/components/products/product-grid";
import { adjacentProduct } from "@/components/products/product-row-navigation";
import { InternalProductDialog } from "@/components/products/internal-product-dialog";
import { ProductMobileList } from "@/components/products/product-mobile-list";
import { ProductImagePicker } from "@/components/products/product-image-picker";
import { SalesUnitBatchDialog } from "@/components/products/sales-unit-batch-dialog";
import { useUnitConfigIssues } from "@/components/products/stock-unit-config";
import type { CompanyUnit, ProductSaleUnit } from "@/components/products/sales-unit-manager";
import { Button } from "@/components/ui/button";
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
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { activeCompany, companyBuys, companySells, hasRole, useIdentity } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Link, Navigate } from "@tanstack/react-router";
import { availableViews, columnAllowedForCaps, productsViewRedirect, resolveDetailTab, sortSuppliers, VIEW_PRIORITY_COLUMNS, type ProductsView, type PurchaseSupplier } from "@/lib/products-view";
import { companyProductPurchaseUnitsOptions } from "@/lib/product-purchase-units";

import type { Json } from "@/integrations/supabase/types";
import { analyzeDaneaFile, analyzeDaneaSheetFile, importDaneaFile, importDaneaSheetFile } from "@/lib/danea.functions";
import { DaneaEmptySendNote, SheetPreview } from "@/components/products/danea-import-extras";
import { sheetFormatOf, type SheetFormat } from "@/lib/danea-sheet";
import { fetchAssignedPrices } from "@/lib/catalog";
import { getProductImageUrls } from "@/lib/product-images.functions";
import {
  DEFAULT_COLUMN_ORDER,
  columnLabel,
  PRODUCT_COLUMNS,
  defaultGridPreferences,
  formatGridValue,
  type GridDevice,
  type GridPreferences,
  type ProductColumn,
  type ProductRow,
  createdFromDdt,
  createdBySupplierPhoneOrder,
  sortProducts,
} from "@/lib/product-grid";



const PAGE_SIZE = 50;

export type ProductsWorkspaceTab = "prodotto" | "vendita" | "acquisto" | "inventario";

function getDeviceClass(): GridDevice {
  if (typeof window === "undefined") return "desktop";
  if (window.innerWidth < 768) return "smartphone";
  if (window.innerWidth < 1280) return "tablet";
  return "desktop";
}


/**
 * Unica pagina Prodotti: la usano sia Vendite → Prodotti sia Acquisti → Prodotti.
 * Cambiano solo la vista salvata delle colonne (gridKey), le colonne iniziali e il tab
 * su cui si apre la scheda. I prodotti, le query e la scheda sono gli stessi.
 */
export function ProductsWorkspace({ gridKey: baseGridKey, view, prodottoParam, initialTab, initialVisibleColumns, sheetOnly, onSheetClose, sheetBeforeClose, sheetBanner }: {
  gridKey: string;
  /** Vista Acquisti/Vendite: cambia solo colonne e filtri mostrati. */
  view?: ProductsView;
  /** Solo la scheda prodotto (es. finestra dall'Inventario): stessi dati, controlli e permessi della pagina. */
  sheetOnly?: boolean;
  onSheetClose?: () => void;
  sheetBeforeClose?: () => boolean;
  sheetBanner?: ReactNode;
  prodottoParam?: string | undefined;
  initialTab: ProductsWorkspaceTab;
  initialVisibleColumns?: string[];
}) {
  const { data: identity, isLoading: identityLoading } = useIdentity();
  const company = activeCompany(identity);
  const companyId = company?.companyId ?? null;
  const userId = identity?.userId ?? null;
  const isAdmin = hasRole(identity, "amministratore");
  const imageEditable = isAdmin || hasRole(identity, "operatore");
  // Preferenze per utente + azienda + vista (+ dispositivo): una vista non sovrascrive l'altra.
  const gridKey = companyId ? `${baseGridKey}:${companyId}` : baseGridKey;
  const caps = useMemo(() => ({ buys: companyBuys(identity), sells: companySells(identity) }), [identity]);
  const views = availableViews(caps.buys, caps.sells);
  // Prima le capacità dell'azienda, poi il ruolo dell'utente. Le preferenze salvate con colonne
  // non ammesse restano salvate ma vengono ignorate.
  const capsColumnIds = useMemo(() => new Set(PRODUCT_COLUMNS.filter((column) => columnAllowedForCaps(column.id, caps)).map((column) => column.id)), [caps]);
  const detailTab = resolveDetailTab(initialTab, caps);
  const salesActions = view === "vendite" && caps.sells && isAdmin;
  const queryClient = useQueryClient();
  const pendingSaveRef = useRef<(() => Promise<void>) | null>(null);
  const appliedPrefsKeyRef = useRef<string | null>(null);
  const defaults = useMemo(() => defaultGridPreferences(initialVisibleColumns), [initialVisibleColumns]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("tutte");
  const [archiveFilter, setArchiveFilter] = useState("tutti");
  const [status, setStatus] = useState("pubblicato");
  const [imageFilter, setImageFilter] = useState("tutte");
  const [unitConfigFilter, setUnitConfigFilter] = useState("tutte");
  const [supplierFilter, setSupplierFilter] = useState("tutti");
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<ProductRow | null>(null);
  const [imageProduct, setImageProduct] = useState<ProductRow | null>(null);
  // Pannello fisso su computer: il tab scelto resta selezionato anche cambiando prodotto.
  const [panelTab, setPanelTab] = useState<ProductDetailTab>(detailTab);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [unitBatchOpen, setUnitBatchOpen] = useState(false);
  const [deviceClass, setDeviceClass] = useState<GridDevice>("desktop");
  const [visibility, setVisibility] = useState<VisibilityState>(defaults.visibility);
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(defaults.order);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>(defaults.sizing);
  const [sorting, setSorting] = useState<SortingState>(defaults.sorting);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Scheda «Catalogo fornitori collegati»: stato solo locale, solo vista Acquisti.
  const [showCatalog, setShowCatalog] = useState(false);
  const [printTarget, setPrintTarget] = useState<HTMLElement | null>(null);

  // A direct body child lets print CSS remove the application layout entirely.
  // Resolve the target only after hydration; sheet-only workspaces do not print.
  useEffect(() => {
    if (!sheetOnly) setPrintTarget(document.body);
  }, [sheetOnly]);


  // Vetrina B2B: products resta in sola scrittura Danea, l'interruttore passa dalla funzione dedicata.
  const showcaseMutation = useMutation({
    mutationFn: async (visible: boolean) => {
      if (!companyId) throw new Error("Azienda non disponibile");
      const { error } = await supabase.rpc("set_product_b2b_visibility", {
        _company_id: companyId,
        _product_ids: Array.from(selectedIds),
        _visible: visible,
      });
      if (error) throw new Error(error.message);
      return visible;
    },
    onSuccess: (visible) => {
      toast.success(visible ? "Prodotti messi in vetrina B2B" : "Prodotti nascosti dalla vetrina");
      void queryClient.invalidateQueries({ queryKey: ["prodotti", companyId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    const update = () => setDeviceClass(getDeviceClass());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // Header compatto sticky su smartphone: si attiva appena si inizia a scorrere.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);


  useEffect(() => setPreferencesReady(false), [deviceClass, userId]);

  const archivesQuery = useQuery({
    queryKey: ["danea-archivi", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase.from("danea_archives").select("id, name, is_default, status").eq("company_id", companyId).order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const productsQuery = useQuery({
    queryKey: ["prodotti", companyId],
    enabled: Boolean(companyId),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase.from("products").select("id, archive_id, stock_unit_id, code, description, description_html, category, subcategory, danea_um, size_um, weight_um, vat_perc, vat_code, vat_description, vat_class, publish_status, created_from_document_id, created_from_company_id, last_sync_run_id, b2b_visible, commercial_availability, price_unit_id, danea_internal_id, notes, customer_note, image_file_name, image_folder, supplier_code, supplier_name, supplier_product_code, supplier_notes, producer_name, product_type, barcode, link, custom_field_1, custom_field_2, custom_field_3, custom_field_4, first_received_at, last_received_at, product_prices(list_number, net_price, gross_price), library_image_id, product_images(id)").eq("company_id", companyId).order("description", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as ProductRow[];
    },
  });

  // Fornitore "vero" degli articoli: arriva dal collegamento prodotto → referenza fornitore,
  // non dai campi ricevuti da Danea (che restano vuoti per i prodotti aggiunti dal catalogo).
  const supplierLinksQuery = useQuery({
    queryKey: ["prodotti-fornitori", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from("product_supplier_links")
        .select("id, product_id, supplier_record_id, supplier_product_code, sourcing_priority, is_preferred, is_active, manual_cost, supplier_records(legal_name)")
        .eq("company_id", companyId);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as {
        id: string;
        product_id: string;
        supplier_record_id: string | null;
        supplier_product_code: string | null;
        sourcing_priority: number | null;
        is_preferred: boolean;
        is_active: boolean;
        manual_cost: number | null;
        supplier_records: { legal_name: string | null } | null;
      }[];
    },
  });

  const supplierLinks = supplierLinksQuery.data ?? [];
  const supplierLinksKey = supplierLinks.map((link) => link.id).join("|");

  // Prezzo attuale nel catalogo del fornitore B2B collegato (stesso listino assegnato del catalogo).
  const supplierPricesQuery = useQuery({
    queryKey: ["prodotti-prezzi-fornitore", companyId, supplierLinksKey],
    enabled: Boolean(companyId) && supplierLinks.length > 0,
    queryFn: async () => {
      const result = new Map<string, number>();
      const recordIds = [...new Set(supplierLinks.map((link) => link.supplier_record_id).filter((id): id is string => Boolean(id)))];
      if (!companyId || !recordIds.length) return result;
      const { data: relations } = await supabase
        .from("supplier_customer_relations")
        .select("supplier_record_id, seller_company_id, status")
        .eq("buyer_company_id", companyId)
        .in("supplier_record_id", recordIds);
      const sellerByRecord = new Map(
        (relations ?? [])
          .filter((row) => row.status === "attivo" && row.supplier_record_id)
          .map((row) => [row.supplier_record_id as string, row.seller_company_id]),
      );
      const sellerIds = [...new Set(sellerByRecord.values())];
      if (!sellerIds.length) return result;
      const { data: sellerProducts } = await supabase.from("products").select("id, code, company_id").in("company_id", sellerIds);
      const sellerProductByCode = new Map((sellerProducts ?? []).map((row) => [`${row.company_id}|${row.code}`, row.id]));
      const pricesBySeller = new Map<string, Map<string, number>>();
      for (const sellerId of sellerIds) {
        const ids = (sellerProducts ?? []).filter((row) => row.company_id === sellerId).map((row) => row.id);
        if (!ids.length) continue;
        pricesBySeller.set(sellerId, await fetchAssignedPrices(sellerId, ids));
      }
      for (const link of supplierLinks) {
        const sellerId = link.supplier_record_id ? sellerByRecord.get(link.supplier_record_id) : undefined;
        if (!sellerId || !link.supplier_product_code) continue;
        const sellerProductId = sellerProductByCode.get(`${sellerId}|${link.supplier_product_code}`);
        if (!sellerProductId) continue;
        const price = pricesBySeller.get(sellerId)?.get(sellerProductId);
        if (price !== undefined && !result.has(link.product_id)) result.set(link.product_id, price);
      }
      return result;
    },
  });

  const priceListsQuery = useQuery({
    queryKey: ["danea-listini", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase.from("danea_price_lists").select("list_number, danea_name, display_name").eq("company_id", companyId).order("list_number");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const preferencesQuery = useQuery({
    queryKey: ["product-grid-preferences", gridKey, userId, deviceClass],
    enabled: Boolean(userId && companyId),
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase.from("user_grid_preferences").select("columns, sort").eq("user_id", userId).eq("grid_key", gridKey).eq("device_class", deviceClass).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

  useEffect(() => {
    if (preferencesQuery.isLoading) return;
    // Applico le preferenze salvate una sola volta per griglia/dispositivo:
    // gli aggiornamenti successivi della copia in memoria nascono da questa stessa pagina.
    const appliedKey = `${gridKey}|${userId}|${deviceClass}`;
    if (appliedPrefsKeyRef.current === appliedKey) return;
    appliedPrefsKeyRef.current = appliedKey;
    const row = preferencesQuery.data;
    const columns = row?.columns as Partial<GridPreferences> | undefined;
    const savedSort = row?.sort as SortingState | undefined;
    const mergedVisibility = { ...defaults.visibility, ...(columns?.visibility ?? {}) };
    const savedOrder = columns?.order ?? [];
    // Colonne aggiunte dopo che l'utente aveva già salvato le preferenze: se fanno parte
    // delle colonne iniziali della pagina e le preferenze salvate non le conoscono, le mostro.
    for (const id of initialVisibleColumns ?? []) {
      const known = (columns?.visibility && id in columns.visibility) || savedOrder.includes(id);
      if (!known) mergedVisibility[id] = true;
    }
    setVisibility(mergedVisibility);
    setColumnOrder([...savedOrder, ...defaults.order.filter((id) => !savedOrder.includes(id))]);
    setColumnSizing({ ...defaults.sizing, ...(columns?.sizing ?? {}) });
    setSorting(Array.isArray(savedSort) && savedSort.length ? savedSort : defaults.sorting);
    setPreferencesReady(true);
  }, [defaults, deviceClass, preferencesQuery.data, preferencesQuery.isLoading]);

  useEffect(() => {
    if (!preferencesReady || !userId) return;
    const columns = { visibility, order: columnOrder, sizing: columnSizing };
    // Aggiorno subito la copia in memoria: rientrando nella pagina ritrovo l'ultima disposizione.
    queryClient.setQueryData(["product-grid-preferences", gridKey, userId, deviceClass], { columns: columns as Json, sort: sorting as unknown as Json });
    const save = async () => {
      if (pendingSaveRef.current !== save) return;
      pendingSaveRef.current = null;
      const { error } = await supabase.from("user_grid_preferences").upsert({ user_id: userId, grid_key: gridKey, device_class: deviceClass, columns: columns as unknown as NonNullable<Json>, sort: sorting as unknown as NonNullable<Json> }, { onConflict: "user_id,grid_key,device_class" });
      if (error) toast.error("Impossibile salvare le preferenze della griglia");
    };
    pendingSaveRef.current = save;
    const timer = window.setTimeout(save, 500);
    return () => window.clearTimeout(timer);
  }, [columnOrder, columnSizing, deviceClass, gridKey, preferencesReady, queryClient, sorting, userId, visibility]);

  // Uscendo dalla pagina prima del salvataggio ritardato, salvo comunque l'ultima disposizione.
  useEffect(() => {
    const flush = () => void pendingSaveRef.current?.();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const costsQuery = useQuery({
    queryKey: ["danea-costi", companyId, selected?.id],
    enabled: Boolean(companyId && selected && isAdmin),
    queryFn: async () => {
      if (!selected) return null;
      const { data } = await supabase.from("product_supplier_costs").select("supplier_name, supplier_code, supplier_product_code, supplier_net_price, supplier_gross_price, received_at").eq("product_id", selected.id).maybeSingle();
      return data;
    },
  });

  const companyUnitsQuery = useQuery({ queryKey: ["company-units", companyId], enabled: Boolean(companyId), queryFn: async () => { if (!companyId) return []; const { data, error } = await supabase.from("units_of_measure").select("id, code, description, status, usage").eq("company_id", companyId).order("code"); if (error) throw new Error(error.message); return data as CompanyUnit[]; } });
  const saleUnitsQuery = useQuery({ queryKey: ["product-sale-units", companyId], enabled: Boolean(companyId), queryFn: async () => { if (!companyId) return []; const { data, error } = await supabase.from("product_sale_units").select("id, product_id, unit_id, is_active, is_customer_visible, is_default, conversion_factor, conversion_reference_um, conversion_type, needs_review, units_of_measure(code, description)").eq("company_id", companyId); if (error) throw new Error(error.message); return data as ProductSaleUnit[]; } });

  // U.M. di acquisto per fornitore: decise dal database (B2B solo U.M. pubblicate e acquistabili).
  const purchaseUnitsQuery = useQuery({
    queryKey: ["product-purchase-units", companyId],
    enabled: Boolean(companyId && isAdmin),
    queryFn: async () => {
      if (!companyId) return new Map<string, PurchaseSupplier[]>();
      const { data, error } = await supabase.rpc("product_purchase_units_overview", { _company_id: companyId });
      if (error) throw new Error(error.message);
      const own = await queryClient.fetchQuery(companyProductPurchaseUnitsOptions(companyId));
      const map = new Map<string, PurchaseSupplier[]>();
      for (const row of data ?? []) {
        const units = (row.units as { code: string; is_default: boolean }[] | null) ?? [];
        const shared = row.is_b2b ? [] : own.filter(u => u.product_id === row.product_id && !units.some(a => a.code === u.units_of_measure?.code))
          .map(u => ({ code: u.units_of_measure?.code ?? "", is_default: u.is_default }));
        const list = map.get(row.product_id) ?? [];
        list.push({ linkId: row.link_id, name: row.supplier_name ?? "Fornitore senza nome", isB2b: row.is_b2b, purchasable: row.purchasable, isPreferred: row.is_preferred, units: [...units, ...shared] });
        map.set(row.product_id, list);
      }
      for (const [key, list] of map) map.set(key, sortSuppliers(list));
      return map;
    },
  });
  const archives = archivesQuery.data ?? [];
  const archiveNameById = useMemo(() => new Map(archives.map((archive) => [archive.id, archive.name])), [archives]);
  // Collegamenti fornitore per prodotto: il principale è quello preferito/con priorità più alta.
  const linksByProduct = useMemo(() => {
    const map = new Map<string, typeof supplierLinks>();
    for (const link of supplierLinks) {
      const list = map.get(link.product_id) ?? [];
      list.push(link);
      map.set(link.product_id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
        if (a.is_preferred !== b.is_preferred) return a.is_preferred ? -1 : 1;
        return (a.supplier_records?.legal_name ?? "").localeCompare(b.supplier_records?.legal_name ?? "", "it");
      });
    }
    return map;
  }, [supplierLinks]);
  const supplierPrices = supplierPricesQuery.data;
  // Costi fornitore ricevuti da Danea (anche senza fornitore indicato): sola lettura.
  const daneaCostsQuery = useQuery({
    queryKey: ["prodotti-costi-danea", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_supplier_costs")
        .select("product_id, supplier_name, supplier_net_price");
      if (error) throw new Error(error.message);
      return new Map((data ?? []).map((row) => [row.product_id as string, row]));
    },
  });
  const daneaCosts = daneaCostsQuery.data;
  const allProducts = useMemo(() => (productsQuery.data ?? []).map((product) => {
    const links = linksByProduct.get(product.id) ?? [];
    const main = links[0];
    return {
      ...product,
      sale_units: (saleUnitsQuery.data ?? []).filter((row) => row.product_id === product.id).map((row) => ({ code: row.units_of_measure?.code ?? "—", is_default: row.is_default, needs_review: row.needs_review })),
      link_supplier_name: main?.supplier_records?.legal_name ?? null,
      link_supplier_product_code: main?.supplier_product_code ?? null,
      link_supplier_count: links.length,
      purchase_cost: daneaCosts?.get(product.id)?.supplier_net_price ?? null,
      supplier_price: supplierPrices?.get(product.id) ?? null,
      danea_cost: daneaCosts?.get(product.id)?.supplier_net_price ?? null,
      danea_cost_supplier: daneaCosts?.get(product.id)?.supplier_name ?? null,
      stock_unit_code: product.stock_unit_id ? companyUnitsQuery.data?.find((unit) => unit.id === product.stock_unit_id)?.code ?? null : null,
      purchase_suppliers: purchaseUnitsQuery.data?.get(product.id) ?? [],
    };
  }), [linksByProduct, productsQuery.data, saleUnitsQuery.data, supplierPrices, daneaCosts, companyUnitsQuery.data, purchaseUnitsQuery.data]);
  const supplierOptions = useMemo(() => [...new Set([...(purchaseUnitsQuery.data?.values() ?? [])].flat().map((s) => s.name))].sort((a, b) => a.localeCompare(b, "it")), [purchaseUnitsQuery.data]);
  const currentProduct = selected ? allProducts.find((product) => product.id === selected.id) ?? selected : null;
  // Apertura diretta della scheda quando si arriva dalla sezione Prodotti forniti del fornitore.
  const openedFromParam = useRef<string | null>(null);
  useEffect(() => {
    if (!prodottoParam || openedFromParam.current === prodottoParam) return;
    const target = allProducts.find((product) => product.id === prodottoParam);
    if (!target) return;
    openedFromParam.current = prodottoParam;
    setStatus("tutti");
    setSelected(target);
  }, [allProducts, prodottoParam]);
  const unitIssuesQuery = useUnitConfigIssues(companyId);
  const unitIssuesByProduct = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const issue of unitIssuesQuery.data ?? []) map.set(issue.product_id, [...(map.get(issue.product_id) ?? []), issue.reason]);
    return map;
  }, [unitIssuesQuery.data]);
  const categories = useMemo(() => [...new Set(allProducts.flatMap((product) => product.category ? [product.category] : []))].sort((a, b) => a.localeCompare(b, "it")), [allProducts]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allProducts.filter((product) => {
      if (category !== "tutte" && product.category !== category) return false;
      if (archiveFilter !== "tutti" && product.archive_id !== archiveFilter) return false;
      if (status === "creati_da_ddt" ? !(createdFromDdt(product) || createdBySupplierPhoneOrder(product)) : status !== "tutti" && product.publish_status !== status) return false;
      if (imageFilter === "con" && !product.product_images && !product.library_image_id) return false;
      if (imageFilter === "senza" && (product.product_images || product.library_image_id)) return false;
      if (unitConfigFilter === "da_completare" && !unitIssuesByProduct.has(product.id)) return false;
      if (unitConfigFilter === "senza_confezione" && !(unitIssuesQuery.data??[]).some(issue=>issue.product_id===product.id && issue.reason_code==="inventory_package_missing")) return false;
      if (view === "acquisti" && supplierFilter !== "tutti" && !(product.purchase_suppliers ?? []).some((s) => s.name === supplierFilter)) return false;
      return !term || product.code.toLowerCase().includes(term) || (product.description ?? "").toLowerCase().includes(term);
    });
  }, [allProducts, archiveFilter, category, imageFilter, search, status, supplierFilter, unitConfigFilter, unitIssuesByProduct]);
  const sortedFiltered = useMemo(() => sortProducts(filtered, sorting, archiveNameById), [archiveNameById, filtered, sorting]);
  const pageCount = Math.max(1, Math.ceil(sortedFiltered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = showAll ? sortedFiltered : sortedFiltered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);
  function navigateProduct(direction: -1 | 1) {
    const next = adjacentProduct(sortedFiltered, currentProduct?.id ?? null, direction, PAGE_SIZE, showAll);
    if (!next) return;
    setSelected(next.product);
    if (!showAll) setPage(next.page);
  }
  const getImageUrls = useServerFn(getProductImageUrls);
  const imageColumnVisible = visibility["image"] !== false;
  const needsThumbnails = imageColumnVisible || deviceClass === "smartphone";
  const visibleImageProductIds = useMemo(() => needsThumbnails ? visible.filter((product) => product.product_images || product.library_image_id).map((product) => product.id) : [], [needsThumbnails, visible]);
  const imageUrlsQuery = useQuery({
    queryKey: ["product-grid-image-urls", visibleImageProductIds],
    enabled: visibleImageProductIds.length > 0,
    queryFn: async () => {
      const results = [];
      for (let offset = 0; offset < visibleImageProductIds.length; offset += 50) {
        results.push(...await getImageUrls({ data: { productIds: visibleImageProductIds.slice(offset, offset + 50), thumbnail: true } }));
      }
      return results;
    },
    staleTime: 8 * 60 * 1000,
  });
  const imageUrls = useMemo(() => new Map((imageUrlsQuery.data ?? []).map((row) => [row.productId, row.url])), [imageUrlsQuery.data]);
  const selectedProducts = sortedFiltered.filter((product) => selectedIds.has(product.id));
  const outputProducts = selectedProducts.length ? selectedProducts : sortedFiltered;
  const visibleColumns = columnOrder.map((id) => PRODUCT_COLUMNS.find((column) => column.id === id)).filter((column) => column && visibility[column.id] !== false && capsColumnIds.has(column.id) && (isAdmin || !column.adminOnly));
  // Le card smartphone usano le stesse preferenze "Colonne" del dispositivo corrente.
  const mobileColumns = visibleColumns.filter((column): column is ProductColumn => Boolean(column));


  const listName = (number: number) => {
    const row = priceListsQuery.data?.find((list) => list.list_number === number);
    return row?.display_name ?? row?.danea_name ?? `Listino ${number}`;
  };

  function resetPreferences() {
    const next = defaultGridPreferences(initialVisibleColumns);
    setVisibility(next.visibility);
    setColumnOrder(next.order);
    setColumnSizing(next.sizing);
    setSorting(next.sorting);
  }

  function exportCsv() {
    const header = visibleColumns.map((column) => csvCell(column ? columnLabel(column, listName) : "")).join(";");
    const rows = outputProducts.map((product) => visibleColumns.map((column) => {
      if (!column) return '""';
      const value = formatGridValue(column, column.value(product, archiveNameById));
      return csvCell(value);
    }).join(";"));
    const blob = new Blob(["\ufeff", [header, ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `prodotti-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // FASE 1: i prodotti propri esistono anche senza profilo di vendita (prodotti manuali e
  // referenze aggiunte dai cataloghi fornitore), quindi la pagina è aperta anche a chi compra.
  if (sheetOnly) return <ProductDetailSheet product={currentProduct} archiveName={currentProduct ? archiveNameById.get(currentProduct.archive_id) ?? "—" : "—"} listName={listName} isAdmin={isAdmin} cost={costsQuery.data ?? null} companyId={companyId} companyUnits={companyUnitsQuery.data ?? []} saleUnits={(saleUnitsQuery.data ?? []).filter((row) => row.product_id === currentProduct?.id)} onClose={() => { if (sheetBeforeClose && !sheetBeforeClose()) return; setSelected(null); onSheetClose?.(); }} initialTab={detailTab} caps={caps} wide banner={sheetBanner} />;
  // Indirizzo diretto verso una vista non disponibile: rimando all'altra (mai cicli, stessa azienda).
  const redirectView = !identityLoading && identity && view ? productsViewRedirect(view, caps) : null;
  if (redirectView) return <Navigate to={redirectView === "acquisti" ? "/acquisti/prodotti" : "/vendite/prodotti"} search={prodottoParam ? { prodotto: prodottoParam } : {}} replace />;
  if (!identityLoading && !companySells(identity) && !companyBuys(identity)) return <AppShell title="Prodotti" description="Area non disponibile."><p className="text-sm text-muted-foreground">Nessun profilo di acquisto o vendita attivo per la tua azienda.</p></AppShell>;

  const filterSelects = (stacked: boolean) => {
    const triggerClass = (width: string) => cn("h-9", stacked ? "w-full" : `${width} shrink-0`);
    return <>
      <Select value={category} onValueChange={(value) => { setCategory(value); setPage(0); }}><SelectTrigger className={triggerClass("w-44")}><SelectValue placeholder="Categoria" /></SelectTrigger><SelectContent><SelectItem value="tutte">Tutte le categorie</SelectItem>{categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select>
      {archives.length > 1 ? <Select value={archiveFilter} onValueChange={(value) => { setArchiveFilter(value); setPage(0); }}><SelectTrigger className={triggerClass("w-44")}><SelectValue placeholder="Archivio" /></SelectTrigger><SelectContent><SelectItem value="tutti">Tutti gli archivi</SelectItem>{archives.map((archive) => <SelectItem key={archive.id} value={archive.id}>{archive.name}</SelectItem>)}</SelectContent></Select> : null}
      <Select value={status} onValueChange={(value) => { setStatus(value); setPage(0); }}><SelectTrigger className={triggerClass("w-48")}><SelectValue placeholder="Stato" /></SelectTrigger><SelectContent><SelectItem value="pubblicato">Catalogo attuale</SelectItem><SelectItem value="non_pubblicato">Non più inviati</SelectItem><SelectItem value="creati_da_ddt">Creati da DDT / ordine telefonico</SelectItem><SelectItem value="tutti">Tutti gli stati</SelectItem></SelectContent></Select>
      <Select value={imageFilter} onValueChange={(value) => { setImageFilter(value); setPage(0); }}><SelectTrigger className={triggerClass("w-40")}><SelectValue placeholder="Immagine" /></SelectTrigger><SelectContent><SelectItem value="tutte">Tutte le immagini</SelectItem><SelectItem value="con">Con immagine</SelectItem><SelectItem value="senza">Senza immagine</SelectItem></SelectContent></Select>
      {view === "acquisti" && isAdmin ? <Select value={supplierFilter} onValueChange={(value) => { setSupplierFilter(value); setPage(0); }}><SelectTrigger className={triggerClass("w-48")} aria-label="Fornitore"><SelectValue placeholder="Fornitore" /></SelectTrigger><SelectContent><SelectItem value="tutti">Tutti i fornitori</SelectItem>{supplierOptions.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select> : null}
      <Select value={unitConfigFilter} onValueChange={(value) => { setUnitConfigFilter(value); setPage(0); }}><SelectTrigger className={triggerClass("w-56")} aria-label="Configurazione U.M."><SelectValue /></SelectTrigger><SelectContent><SelectItem value="tutte">Tutte le configurazioni U.M.</SelectItem><SelectItem value="da_completare">Configurazione U.M. da completare ({unitIssuesByProduct.size})</SelectItem><SelectItem value="senza_confezione">U.M. inventario senza confezione</SelectItem></SelectContent></Select>
    </>;
  };

  // Menu Colonne: in alto quelle della vista, poi «Altre colonne» (nessuna colonna eliminata).
  const allowedColumns = PRODUCT_COLUMNS.filter((column) => capsColumnIds.has(column.id) && (isAdmin || !column.adminOnly));
  const priority = view ? VIEW_PRIORITY_COLUMNS[view] : [];
  const columnGroups = priority.length
    ? [
      { label: view === "acquisti" ? "Acquisti" : "Vendite", columns: priority.map((id) => allowedColumns.find((column) => column.id === id)).filter((column): column is ProductColumn => Boolean(column)) },
      { label: "Altre colonne", columns: allowedColumns.filter((column) => !priority.includes(column.id)) },
    ]
    : [{ label: "Colonne", columns: allowedColumns }];
  const viewSwitch = view && views.length > 1 ? <div className="grid shrink-0 grid-cols-2 rounded-md border border-border p-0.5" role="group" aria-label="Vista prodotti">
    <Button asChild size="sm" className="h-8 text-xs" variant={view === "acquisti" ? "default" : "ghost"}><Link to="/acquisti/prodotti">Acquisti</Link></Button>
    <Button asChild size="sm" className="h-8 text-xs" variant={view === "vendite" ? "default" : "ghost"}><Link to="/vendite/prodotti">Vendite</Link></Button>
  </div> : null;

  const columnsMenu = (iconOnly: boolean) => <DropdownMenu><DropdownMenuTrigger asChild>{iconOnly ? <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label="Colonne"><Columns3 /></Button> : <Button variant="outline" size="sm"><Columns3 />Colonne</Button>}</DropdownMenuTrigger><DropdownMenuContent align="end" className="max-h-[70vh] w-64 overflow-y-auto"><DropdownMenuLabel>{deviceClass === "smartphone" ? "Campi visibili nelle card" : "Colonne visibili"}</DropdownMenuLabel>{columnGroups.map((group, index) => <div key={group.label}>{index > 0 ? <><DropdownMenuSeparator /><DropdownMenuLabel className="text-xs text-muted-foreground">{group.label}</DropdownMenuLabel></> : null}{group.columns.map((column) => <DropdownMenuCheckboxItem key={column.id} checked={visibility[column.id] !== false} onSelect={(event) => event.preventDefault()} onCheckedChange={(checked) => setVisibility((current) => ({ ...current, [column.id]: checked }))}>{columnLabel(column, listName)}</DropdownMenuCheckboxItem>)}</div>)}<DropdownMenuSeparator /><DropdownMenuItem onSelect={resetPreferences}><RotateCcw />Ripristina predefinite</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;

  const catalogTab = view === "acquisti" ? <div className="flex flex-wrap items-center gap-2">
    {viewSwitch}
    <Button size="sm" className="h-8 text-xs" variant={showCatalog ? "default" : "outline"} aria-pressed={showCatalog} onClick={() => setShowCatalog((current) => !current)}>Catalogo fornitori collegati</Button>
  </div> : null;
  if (view === "acquisti" && showCatalog) return <AppShell title="Prodotti" compact wide>
    <div className="space-y-3">{catalogTab}<SupplierCatalogView embedded /></div>
  </AppShell>;

  return <AppShell title="Prodotti" compact wide>
    <div className="space-y-2">
      {caps.sells ? <DaneaEmptySendNote companyId={companyId} /> : null}
      {/* Smartphone: barra operativa compatta sticky, visibile appena si inizia a scorrere. */}
      <div className={cn("sticky top-14 z-20 -mx-3 border-b border-border bg-background px-3 py-2 md:hidden", scrolled ? "block" : "hidden")}>
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 text-sm font-semibold">Prodotti</span>
          <div className="relative min-w-0 flex-1"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Cerca prodotti" className="h-9 pl-8" placeholder="Cerca" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></div>
          <Popover><PopoverTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label="Filtri"><SlidersHorizontal /></Button></PopoverTrigger><PopoverContent align="end" className="w-64 space-y-2">{filterSelects(true)}</PopoverContent></Popover>
          {columnsMenu(true)}
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label="Altre azioni"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{isAdmin ? <><DropdownMenuItem onSelect={() => setNewProductOpen(true)}><PackagePlus />Nuovo prodotto</DropdownMenuItem><DropdownMenuSeparator /></> : null}<DropdownMenuItem onSelect={() => setSelectedIds(new Set(visible.map((product) => product.id)))}>Seleziona questa pagina ({visible.length})</DropdownMenuItem><DropdownMenuItem disabled={!selectedIds.size} onSelect={() => setSelectedIds(new Set())}>Azzera selezione</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem disabled={!outputProducts.length} onSelect={() => window.print()}><Printer />Stampa</DropdownMenuItem><DropdownMenuItem disabled={!outputProducts.length} onSelect={exportCsv}><Download />Esporta</DropdownMenuItem>{isAdmin && caps.sells ? <DropdownMenuItem onSelect={() => setImportOpen(true)}><FileUp />Importa da Danea</DropdownMenuItem> : null}</DropdownMenuContent></DropdownMenu>
        </div>
      </div>

      <div className={cn("space-y-2", scrolled && "max-md:hidden")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 xl:flex xl:items-center">
          <div className="relative min-w-0 xl:w-72"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Cerca prodotti" className="h-9 pl-8" placeholder="Codice o descrizione" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></div>
          <div className="flex shrink-0 items-center gap-1 xl:order-last">
            {columnsMenu(false)}
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Seleziona prodotti"><SquareCheckBig /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setSelectedIds(new Set(visible.map((product) => product.id)))}>Seleziona questa pagina ({visible.length})</DropdownMenuItem><DropdownMenuItem onSelect={() => setSelectedIds(new Set(sortedFiltered.map((product) => product.id)))}>Seleziona tutti i risultati ({sortedFiltered.length})</DropdownMenuItem><DropdownMenuItem disabled={!selectedIds.size} onSelect={() => setSelectedIds(new Set())}>Azzera selezione</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </div>
          <div className="col-span-2 flex min-w-0 gap-2 overflow-x-auto xl:col-span-1 xl:flex-1">
            {view === "acquisti" ? catalogTab : viewSwitch}
            {filterSelects(false)}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-y border-border py-1.5 text-xs">
          <p className="truncate text-muted-foreground">{productsQuery.isLoading ? "Caricamento…" : `${sortedFiltered.length} prodotti`}{selectedProducts.length ? ` · ${selectedProducts.length} selezionati` : ""}</p>
          <div className="flex items-center gap-1"><Button variant="ghost" size="sm" disabled={!outputProducts.length} onClick={() => window.print()}><Printer />Stampa</Button><Button variant="ghost" size="sm" disabled={!outputProducts.length} onClick={exportCsv}><Download />Esporta</Button>{salesActions && selectedProducts.length ? <><Button variant="outline" size="sm" disabled={showcaseMutation.isPending} onClick={() => showcaseMutation.mutate(true)}><Eye />In vetrina</Button><Button variant="outline" size="sm" disabled={showcaseMutation.isPending} onClick={() => showcaseMutation.mutate(false)}><EyeOff />Nascondi</Button><Button variant="outline" size="sm" onClick={() => setUnitBatchOpen(true)}><Ruler />Gestisci U.M. vendita</Button></> : null}{isAdmin ? <Button variant="outline" size="sm" onClick={() => setNewProductOpen(true)}><PackagePlus />Nuovo prodotto</Button> : null}{isAdmin && caps.sells ? <Button size="sm" onClick={() => setImportOpen(true)}><FileUp />Importa da Danea</Button> : null}</div>
        </div>
      </div>

      <div className={cn(deviceClass === "desktop" && "grid grid-cols-[minmax(0,1fr)_minmax(420px,36%)] items-start gap-3")}>
        <div className="min-w-0 space-y-2">
          {unitConfigFilter !== "tutte" ? <ul className="divide-y divide-border rounded-md border border-border text-sm" aria-label="Motivi configurazione U.M.">
            {visible.map((product) => <li key={product.id}><button type="button" className="w-full px-3 py-1.5 text-left hover:bg-muted" onClick={() => setSelected(product)}><span className="font-medium">{product.description ?? product.code}</span><span className="block text-xs text-muted-foreground">{(unitIssuesByProduct.get(product.id) ?? []).join(" · ")}</span></button></li>)}
          </ul> : null}
          <ProductGrid products={visible} archives={archiveNameById} isAdmin={isAdmin} allowedColumnIds={capsColumnIds} selectedIds={selectedIds} activeProductId={currentProduct?.id ?? null} keyboardNavigation={deviceClass === "desktop"} onNavigate={navigateProduct} visibility={visibility} order={columnOrder} sizing={columnSizing} sorting={sorting} onSelectionChange={setSelectedIds} onVisibilityChange={setVisibility} onOrderChange={setColumnOrder} onSizingChange={setColumnSizing} onSortingChange={(next) => { setSorting(next); setPage(0); }} onOpen={setSelected} onOpenImage={imageEditable ? setImageProduct : null} imageUrls={imageUrls} listName={listName} />
          <ProductMobileList products={visible} selectedIds={selectedIds} imageUrls={imageUrls} columns={mobileColumns} archives={archiveNameById} listName={listName} onSelect={(id, checked) => setSelectedIds((current) => { const next = new Set(current); if (checked) next.add(id); else next.delete(id); return next; })} onOpen={setSelected} onOpenImage={imageEditable ? setImageProduct : null} />


          {pageCount > 1 && !showAll ? <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"><Button variant="outline" size="sm" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Precedenti</Button><span className="truncate text-center text-xs text-muted-foreground">Pagina {currentPage + 1} di {pageCount}</span><Button variant="outline" size="sm" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Successivi</Button></div> : null}
          {pageCount > 1 ? <div className="flex justify-center"><Button variant="ghost" size="sm" onClick={() => { setShowAll((current) => !current); setPage(0); }}>{showAll ? "Mostra a pagine" : `Mostra tutti i ${sortedFiltered.length} prodotti`}</Button></div> : null}
        </div>
        {deviceClass === "desktop" ? (
          <aside aria-label="Scheda prodotto" className="sticky top-4 h-[calc(100vh-235px)] min-h-[360px]">
            <ProductDetailPanel
              product={currentProduct}
              archiveName={currentProduct ? archiveNameById.get(currentProduct.archive_id) ?? "—" : "—"}
              listName={listName}
              isAdmin={isAdmin}
              cost={costsQuery.data ?? null}
              companyId={companyId}
              companyUnits={companyUnitsQuery.data ?? []}
              saleUnits={(saleUnitsQuery.data ?? []).filter((row) => row.product_id === currentProduct?.id)}
              initialTab={detailTab}
              caps={caps}
              tab={panelTab}
              onTabChange={setPanelTab}
              onClose={() => setSelected(null)}
            />
          </aside>
        ) : null}
      </div>
    </div>

    {printTarget ? createPortal(<div id="product-print-area" className="hidden print:block"><h1 className="mb-3 text-lg font-semibold">Prodotti</h1><p className="mb-3 text-xs">{outputProducts.length} prodotti · {new Intl.DateTimeFormat("it-IT").format(new Date())}</p><table className="w-full border-collapse text-[9pt]"><thead><tr>{visibleColumns.map((column) => <th key={column?.id} className="border border-border p-1 text-left">{column ? columnLabel(column, listName) : ""}</th>)}</tr></thead><tbody>{outputProducts.map((product) => <tr key={product.id}>{visibleColumns.map((column) => <td key={column?.id} className="border border-border p-1">{column ? formatGridValue(column, column.value(product, archiveNameById)) : ""}</td>)}</tr>)}</tbody></table></div>, printTarget) : null}

    <ProductDetailSheet product={deviceClass === "desktop" ? null : currentProduct} archiveName={currentProduct ? archiveNameById.get(currentProduct.archive_id) ?? "—" : "—"} listName={listName} isAdmin={isAdmin} cost={costsQuery.data ?? null} companyId={companyId} companyUnits={companyUnitsQuery.data ?? []} saleUnits={(saleUnitsQuery.data ?? []).filter((row) => row.product_id === currentProduct?.id)} onClose={() => setSelected(null)} initialTab={detailTab} caps={caps} />
    {imageProduct ? <ProductImagePicker key={imageProduct.id} productId={imageProduct.id} productName={imageProduct.description ?? imageProduct.code} open onOpenChange={(open) => { if (!open) setImageProduct(null); }} /> : null}
    {companyId ? <SalesUnitBatchDialog open={unitBatchOpen} onOpenChange={setUnitBatchOpen} companyId={companyId} productIds={selectedProducts.map((product) => product.id)} units={companyUnitsQuery.data ?? []} /> : null}
    <InternalProductDialog open={newProductOpen} onOpenChange={setNewProductOpen} companyId={companyId} userId={userId} />
    <ImportDialog open={importOpen} onOpenChange={setImportOpen} companyId={companyId} archives={archives.filter((archive) => archive.status === "attivo").map((archive) => ({ id: archive.id, name: archive.name, isDefault: archive.is_default }))} onImported={() => { void queryClient.invalidateQueries({ queryKey: ["prodotti", companyId] }); void queryClient.invalidateQueries({ queryKey: ["danea-ultimi-invii", companyId] }); void queryClient.invalidateQueries({ queryKey: ["danea-listini", companyId] }); }} />
  </AppShell>;
}

type Analysis = Awaited<ReturnType<typeof analyzeDaneaFile>>;
type SheetAnalysis = Awaited<ReturnType<typeof analyzeDaneaSheetFile>>;

function ImportDialog({
  open,
  onOpenChange,
  companyId,
  archives,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string | null;
  archives: { id: string; name: string; isDefault: boolean }[];
  onImported: () => void;
}) {
  const analyze = useServerFn(analyzeDaneaFile);
  const runImport = useServerFn(importDaneaFile);
  const fileRef = useRef<HTMLInputElement>(null);
  const [xml, setXml] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [archiveId, setArchiveId] = useState("");
  // Elenco Prodotti di Danea in .ods/.xlsx/.csv: percorso separato, l'XML resta com'era.
  const analyzeSheet = useServerFn(analyzeDaneaSheetFile);
  const runSheetImport = useServerFn(importDaneaSheetFile);
  const [sheet, setSheet] = useState<{ format: SheetFormat; rows: string[][] } | null>(null);
  const [sheetAnalysis, setSheetAnalysis] = useState<SheetAnalysis | null>(null);
  const [applyRemovals, setApplyRemovals] = useState(false);

  const chosenArchiveId =
    archiveId || archives.find((a) => a.isDefault)?.id || archives[0]?.id || "";

  const reset = () => {
    setXml(null);
    setFileName(null);
    setAnalysis(null);
    setSheet(null);
    setSheetAnalysis(null);
    setApplyRemovals(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const analyzeSheetMutation = useMutation({
    mutationFn: async () =>
      analyzeSheet({ data: { companyId: companyId!, archiveId: chosenArchiveId, format: sheet!.format, rows: sheet!.rows } }),
    onSuccess: (result) => {
      setSheetAnalysis(result);
      setApplyRemovals(result.removalsDefault);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const importSheetMutation = useMutation({
    mutationFn: async () =>
      runSheetImport({ data: { companyId: companyId!, archiveId: chosenArchiveId, format: sheet!.format, rows: sheet!.rows, applyRemovals } }),
    onSuccess: (result) => {
      toast.success("Importazione Danea completata", {
        description: `Nuovi ${result.created}, aggiornati ${result.updated}, invariati ${result.unchanged}, tolti dal catalogo ${result.unpublished}.`,
      });
      onImported();
      reset();
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const analyzeMutation = useMutation({
    mutationFn: async () =>
      analyze({ data: { companyId: companyId!, archiveId: chosenArchiveId, xml: xml! } }),
    onSuccess: (result) => setAnalysis(result),
    onError: (error: Error) => toast.error(error.message),
  });

  const importMutation = useMutation({
    mutationFn: async () =>
      runImport({ data: { companyId: companyId!, archiveId: chosenArchiveId, xml: xml! } }),
    onSuccess: (result) => {
      toast.success("Importazione Danea completata", {
        description: `Creati ${result.created}, aggiornati ${result.updated}, invariati ${Math.max(
          0,
          result.received - result.created - result.updated,
        )}, depubblicati ${result.unpublished}.`,
      });
      onImported();
      reset();
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importa da Danea</DialogTitle>
          <DialogDescription>
            Carica il file XML ottenuto con “Salva su file” di Danea Easyfatt, oppure l'elenco
            Prodotti esportato da Danea in .ods, .xlsx o .csv (con la colonna «E-commerce»).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div>
            <p className="font-medium">1. Archivio Danea da aggiornare</p>
            <Select
              value={chosenArchiveId}
              onValueChange={(v) => {
                setArchiveId(v);
                setAnalysis(null);
                setSheetAnalysis(null);
              }}
            >
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Archivio Danea" />
              </SelectTrigger>
              <SelectContent>
                {archives.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              Il file aggiorna soltanto i prodotti di questo archivio.
            </p>
          </div>

          <div>
            <p className="font-medium">2. Seleziona file Danea</p>
            <input
              ref={fileRef}
              type="file"
              accept=".xml,.ods,.xlsx,.csv,text/xml,application/xml,text/csv,application/vnd.oasis.opendocument.spreadsheet,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="mt-2 w-full text-sm"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                setAnalysis(null);
                setSheet(null);
                setSheetAnalysis(null);
                setXml(null);
                if (!file) {
                  setFileName(null);
                  return;
                }
                setFileName(file.name);
                const buffer = await file.arrayBuffer();
                const format = sheetFormatOf(file.name);
                if (format) {
                  try {
                    const { readSheetMatrix } = await import("@/lib/danea-sheet-file");
                    setSheet({ format, rows: await readSheetMatrix(buffer, format) });
                  } catch {
                    toast.error("File non leggibile: esporta di nuovo l'elenco Prodotti da Danea in .ods, .xlsx o .csv");
                  }
                  return;
                }
                // Lo stesso decodificatore usato dal collegamento diretto vive sul
                // server: qui leggiamo il testo e lasciamo al lettore XML il resto.
                const head = new TextDecoder("utf-8").decode(buffer.slice(0, 200));
                const match = /encoding=["']([^"']+)["']/i.exec(head);
                const encoding = match?.[1]?.toLowerCase() ?? "utf-8";
                try {
                  setXml(new TextDecoder(encoding).decode(buffer));
                } catch {
                  setXml(new TextDecoder("utf-8").decode(buffer));
                }
              }}
            />
            {fileName ? (
              <p className="mt-1 text-xs text-muted-foreground">File scelto: {fileName}</p>
            ) : null}
          </div>

          <div>
            <p className="font-medium">3. Analizza file</p>
            <Button
              className="mt-2"
              variant="outline"
              size="sm"
              disabled={(!xml && !sheet) || !companyId || !chosenArchiveId || analyzeMutation.isPending || analyzeSheetMutation.isPending}
              onClick={() => (sheet ? analyzeSheetMutation.mutate() : analyzeMutation.mutate())}
            >
              {analyzeMutation.isPending || analyzeSheetMutation.isPending ? "Analisi…" : "Analizza file"}
            </Button>

            {sheetAnalysis ? (
              <SheetPreview analysis={sheetAnalysis} applyRemovals={applyRemovals} onApplyRemovalsChange={setApplyRemovals} />
            ) : null}

            {analysis ? (
              <div className="mt-3 space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                <p>
                  <span className="text-muted-foreground">Tipo invio: </span>
                  {analysis.mode === "full" ? "COMPLETO" : "INCREMENTALE"}
                </p>
                <p>
                  <span className="text-muted-foreground">Prodotti trovati: </span>
                  {analysis.received}
                </p>
                <p>
                  <span className="text-muted-foreground">Prodotti nuovi: </span>
                  {analysis.toCreate}
                </p>
                <p>
                  <span className="text-muted-foreground">Prodotti da aggiornare: </span>
                  {analysis.toUpdate}
                </p>
                <p>
                  <span className="text-muted-foreground">Prodotti da depubblicare: </span>
                  {analysis.toUnpublish}
                </p>
                <p>
                  <span className="text-muted-foreground">Listini trovati: </span>
                  {analysis.priceLists.length
                    ? analysis.priceLists.map((l) => l.name).join(", ")
                    : "nessun nome listino"}
                </p>
                <p>
                  <span className="text-muted-foreground">Segnalazioni: </span>
                  {analysis.issues.length ? analysis.issues.length : "nessuna"}
                </p>
                {analysis.issues.length ? (
                  <ul className="ml-4 list-disc text-xs text-muted-foreground">
                    {analysis.issues.slice(0, 5).map((issue, index) => (
                      <li key={index}>
                        {issue.productCode ? `${issue.productCode}: ` : ""}
                        {issue.reason}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {analysis.reconciliationBlocked ? (
                  <p className="text-xs font-medium text-destructive">
                    Invio completo non integro: nessun prodotto verrà depubblicato per assenza.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <div>
            <p className="font-medium">4. Conferma importazione</p>
            <p className="text-xs text-muted-foreground">
              Le modifiche vengono applicate solo dopo la conferma.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            disabled={sheet ? !sheetAnalysis || sheetAnalysis.errorCount > 0 || importSheetMutation.isPending : !analysis || importMutation.isPending}
            onClick={() => (sheet ? importSheetMutation.mutate() : importMutation.mutate())}
          >
            {importMutation.isPending || importSheetMutation.isPending ? "Importazione…" : "Conferma importazione"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
