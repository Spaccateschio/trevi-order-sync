import { ShoppingQuantityEditor } from "./shopping-quantity-editor";
import type { SupplierNote } from "@/lib/product-notes";
import { fetchSupplierNotes } from "@/lib/product-notes-reads";
import { SupplierNoteLine } from "./supplier-note-line";
import { SupplierRenameNotice } from "./supplier-rename-notice";
import { ShoppingMobileCard } from "./shopping-mobile-card";
import { useDense } from "./use-display-density";
import { QUANTITY_LOOK_CLASS, quantityLook } from "./card-quantity-look";
import { useIsMobile } from "@/hooks/use-mobile";
import { catalogConfirmAction, createConfirmationGuard } from "./shopping-quantity-state";
import { defaultUnitCode } from "@/lib/supplier-selection";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronUp, MoreVertical, Plus, Star, Truck } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AddSupplierInline } from "./add-supplier-inline";
import { CatalogDestinationPicker } from "./catalog-destination-picker";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { CatalogDestination } from "@/lib/catalog-destination";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { activeCompany, isRelationOperational, useIdentity } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { fetchSellerCatalogue } from "@/lib/catalog";
import { getCatalogImageUrls } from "@/lib/catalog.functions";
import { catalogSupplierLabel } from "@/lib/card-labels";
import { parseQuantity, qty as formatQuantity } from "@/lib/inventory";
import { ALL_VISIBLE, type DisplayPrefs } from "./card-display";
import { shortPrice } from "./row-price";
import { type StockInfo } from "./shopping-list-card";
import { ProductImageTrigger } from "@/components/products/product-image-trigger";
import {
  adoptCatalogProduct,
  getFavoriteProductIds,
  manageCatalogProductFavorite,
  manageCompanyProductFavorite,
} from "@/lib/inventory-count.functions";
import { getProductImageUrls } from "@/lib/product-images.functions";
import { ProductPlaceholderIcon } from "@/components/products/product-placeholder-icon";
import { addShoppingListItems } from "@/lib/shopping-list.functions";
import { cn } from "@/lib/utils";
import { readCardB2BPrice, readCardDaneaCost } from "@/lib/shopping-card-reads";
import { companyProductPurchaseUnitsOptions, ownCatalogUnitSelection } from "@/lib/product-purchase-units";
import { trackPlatformUsageClick } from "@/lib/platform-usage-tracking";

const MANUAL = "__manuale__";

/**
 * Prodotto mostrabile nella vista unica della Lista quando ★ Preferiti è spento.
 * Solo lettura di dati esistenti: le referenze B2B restano del fornitore finché non si
 * mette la stella o si preme Aggiungi (logiche d'importazione già esistenti).
 */
export type CatalogEntry = {
  key: string;
  ownProductId: string | null;
  sellerId: string | null;
  sellerProductId: string | null;
  code: string;
  description: string | null;
  category: string | null;
  subcategory: string | null;
  baseUm: string | null;
  /** Anagrafiche fornitore (supplier_records) per il filtro unico della pagina. */
  supplierRecordIds: string[];
  supplierNames: string[];
  unitCodes: string[];
  /** U.M. proposta: la predefinita del venditore B2B (o l'unica), altrimenti la prima. */
  defaultUnit: string | null;
  /** Solo U.M. pubblicate dal venditore: niente «Altra U.M.». */
  unitsLocked: boolean;
  isB2b: boolean;
  hasNonB2b: boolean;
  hasB2b: boolean;
  /** Note dei fornitori sul loro prodotto (sola lettura). */
  supplierNotes?: SupplierNote[];
};

export function useCatalogEntries({ companyId, archiveId, enabled }: { companyId: string; archiveId: string; enabled: boolean }) {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const readFavorites = useServerFn(getFavoriteProductIds);

  const productsQuery = useQuery({
    queryKey: ["shopping-add-products", companyId, archiveId],
    enabled: enabled && Boolean(archiveId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, code, description, category, subcategory, danea_um, created_from_product_id")
        .eq("company_id", companyId)
        .eq("archive_id", archiveId)
        .order("code");
      if (error) throw new Error(error.message);
      return (data ?? []) as {
        id: string;
        code: string;
        description: string | null;
        category: string | null;
        subcategory: string | null;
        danea_um: string | null;
        created_from_product_id: string | null;
      }[];
    },
  });

  const supplierNotesQuery = useQuery({
    queryKey: ["supplier-product-notes", companyId],
    enabled: enabled && Boolean(companyId),
    staleTime: 60_000,
    queryFn: () => fetchSupplierNotes(companyId),
  });

  const linksQuery = useQuery({
    queryKey: ["shopping-add-links", companyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_supplier_links")
        .select("product_id, supplier_record_id, purchase_unit_id, b2b_item_id, is_active, supplier_records(legal_name), units_of_measure!purchase_unit_id(code)")
        .eq("company_id", companyId);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as {
        product_id: string;
        supplier_record_id: string | null;
        b2b_item_id: string | null;
        is_active: boolean;
        supplier_records: { legal_name: string } | null;
        units_of_measure: { code: string } | null;
      }[];
    },
  });

  const ownUnitsQuery = useQuery({ ...companyProductPurchaseUnitsOptions(companyId), enabled });

  /** Fornitori con rapporto operativo: il vero proprietario del catalogo e la sua anagrafica fornitore. */
  const sellers = useMemo(
    () =>
      (identity?.relations ?? [])
        .filter((r) => r.buyerCompanyId === company?.companyId && isRelationOperational(r))
        .map((r) => ({ sellerId: r.sellerCompanyId, sellerName: r.sellerCompanyName ?? "Fornitore", recordId: r.supplierRecordId })),
    [identity, company],
  );
  const sellerKey = sellers.map((s) => s.sellerId).join(",");

  const cataloguesQuery = useQuery({
    queryKey: ["shopping-add-catalogues", companyId, sellerKey],
    enabled: enabled && sellers.length > 0,
    queryFn: async () => Promise.all(sellers.map(async (seller) => ({ ...seller, products: await fetchSellerCatalogue(seller.sellerId) }))),
  });

  const entries = useMemo<CatalogEntry[]>(() => {
    // U.M. pubblicate dai venditori B2B (stessa lettura del Catalogo): id articolo venditore → codici + predefinita.
    const published = new Map<string, { codes: string[]; def: string }>();
    for (const cat of cataloguesQuery.data ?? []) {
      for (const p of cat.products) {
        const units = p.product_sale_units
          .map((u) => ({ code: u.units_of_measure?.code ?? "", isDefault: Boolean(u.is_default) }))
          .filter((u) => u.code);
        published.set(p.id, { codes: [...new Set(units.map((u) => u.code))], def: defaultUnitCode(units) });
      }
    }
    const b2bOf = new Map<string, string>();
    for (const link of linksQuery.data ?? []) if (link.is_active && link.b2b_item_id) b2bOf.set(link.product_id, link.b2b_item_id);
    const byProduct = new Map<string, { ids: Set<string>; names: Set<string>; units: Set<string> }>();
    for (const link of linksQuery.data ?? []) {
      if (!link.is_active) continue;
      const e = byProduct.get(link.product_id) ?? { ids: new Set<string>(), names: new Set<string>(), units: new Set<string>() };
      if (link.supplier_record_id) e.ids.add(link.supplier_record_id);
      if (link.supplier_records?.legal_name) e.names.add(link.supplier_records.legal_name);
      if (link.units_of_measure?.code) e.units.add(link.units_of_measure.code);
      byProduct.set(link.product_id, e);
    }
    const own: CatalogEntry[] = (productsQuery.data ?? []).map((p) => {
      const l = byProduct.get(p.id);
      const units = new Set<string>();
      if (p.danea_um) units.add(p.danea_um);
      for (const c of l?.units ?? []) units.add(c);
      // Prodotto proprio collegato a un articolo B2B: valgono solo le U.M. pubblicate dal venditore.
      const b2bId = b2bOf.get(p.id);
      const pub = b2bId ? published.get(b2bId) : undefined;
      const ownUnits = (ownUnitsQuery.data ?? []).filter((u) => u.product_id === p.id);
      const selection = ownCatalogUnitSelection(pub, [...units], ownUnits, p.id);
      return {
        key: `own:${p.id}`,
        ownProductId: p.id,
        sellerId: null,
        sellerProductId: null,
        code: p.code,
        description: p.description,
        category: p.category,
        subcategory: p.subcategory,
        baseUm: p.danea_um,
        supplierRecordIds: [...(l?.ids ?? [])],
        supplierNames: [...(l?.names ?? [])],
        unitCodes: selection.codes,
        defaultUnit: selection.defaultUnit,
        unitsLocked: selection.unitsLocked,
        isB2b: false,
        hasB2b: b2bOf.has(p.id),
        hasNonB2b: (linksQuery.data ?? []).some((l) => l.is_active && l.product_id === p.id && !l.b2b_item_id && Boolean(l.supplier_record_id)),
        supplierNotes: supplierNotesQuery.data?.get(p.id) ?? [],
      };
    });
    const owned = new Set((productsQuery.data ?? []).map((p) => p.created_from_product_id).filter(Boolean));
    const b2b: CatalogEntry[] = [];
    for (const cat of cataloguesQuery.data ?? []) {
      for (const p of cat.products) {
        if (owned.has(p.id)) continue;
        b2b.push({
          key: `cat:${p.id}`,
          ownProductId: null,
          sellerId: cat.sellerId,
          sellerProductId: p.id,
          code: p.code,
          description: p.description,
          category: p.category,
          subcategory: p.subcategory,
          baseUm: p.danea_um,
          supplierRecordIds: cat.recordId ? [cat.recordId] : [],
          supplierNames: [cat.sellerName],
          unitCodes: published.get(p.id)?.codes ?? [],
          defaultUnit: published.get(p.id)?.def || null,
          unitsLocked: true,
          isB2b: true,
          hasB2b: true,
          hasNonB2b: false,
          supplierNotes: p.customer_note?.trim() ? [{ supplierName: cat.sellerName, note: p.customer_note.trim() }] : [],
        });
      }
    }
    return [...own, ...b2b];
  }, [productsQuery.data, linksQuery.data, cataloguesQuery.data, ownUnitsQuery.data, supplierNotesQuery.data]);

  const favoriteIds = useMemo(() => (productsQuery.data ?? []).map((p) => p.id).sort(), [productsQuery.data]);
  const favoritesQuery = useQuery({
    queryKey: ["shopping-extras-favorites", companyId, "add", favoriteIds],
    enabled: enabled && favoriteIds.length > 0,
    queryFn: async () => {
      const ids = new Set<string>();
      for (let i = 0; i < favoriteIds.length; i += 500) {
        for (const id of await readFavorites({ data: { companyId, productIds: favoriteIds.slice(i, i + 500) } })) ids.add(id);
      }
      return ids;
    },
  });

  return {
    entries,
    favorites: favoritesQuery.data ?? new Set<string>(),
    favoritesReady: Boolean(favoritesQuery.data) || favoriteIds.length === 0,
    loading: productsQuery.isLoading || linksQuery.isLoading || cataloguesQuery.isLoading,
  };
}

/** Immagini: foto propria per i prodotti propri, foto originale del fornitore (stessa fonte del Catalogo B2B) per le referenze B2B. */
export function useCatalogImages(visible: CatalogEntry[]) {
  const getOwn = useServerFn(getProductImageUrls);
  const getCatalog = useServerFn(getCatalogImageUrls);
  const ownIds = visible.map((e) => e.ownProductId).filter((id): id is string => Boolean(id)).slice(0, 50);
  const bySeller = new Map<string, string[]>();
  for (const e of visible) {
    if (!e.sellerId || !e.sellerProductId) continue;
    const list = bySeller.get(e.sellerId) ?? [];
    if (list.length < 60) list.push(e.sellerProductId);
    bySeller.set(e.sellerId, list);
  }
  const sellerKey = [...bySeller.entries()].map(([s, ids]) => `${s}:${ids.join(",")}`).join("|");
  const query = useQuery({
    queryKey: ["shopping-catalog-images", ownIds.join(","), sellerKey],
    enabled: ownIds.length > 0 || bySeller.size > 0,
    staleTime: 8 * 60 * 1000,
    queryFn: async () => {
      const map = new Map<string, string>();
      if (ownIds.length) for (const i of await getOwn({ data: { productIds: ownIds, thumbnail: true, suggest: true } })) if (i.url) map.set(`own:${i.productId}`, i.url);
      for (const [sellerCompanyId, productIds] of bySeller) {
        try {
          for (const i of await getCatalog({ data: { sellerCompanyId, productIds, thumbnail: true } })) map.set(`cat:${i.productId}`, i.url);
        } catch {
          // nessuna foto disponibile: resta il segnaposto
        }
      }
      return map;
    },
  });
  return query.data ?? new Map<string, string>();
}

/** Azioni esplicite: ★ (logica Catalogo B2B esistente) e Aggiungi (eventuale importazione esistente, poi riga di Lista). */
export function useCatalogActions({
  companyId,
  listId,
  resolveListId,
}: {
  companyId: string;
  listId: string | null;
  resolveListId?: () => Promise<string | null>;
}) {
  const queryClient = useQueryClient();
  const runFavorite = useServerFn(manageCompanyProductFavorite);
  const runCatalogFavorite = useServerFn(manageCatalogProductFavorite);
  const runAdopt = useServerFn(adoptCatalogProduct);
  const runAdd = useServerFn(addShoppingListItems);

  const refresh = () =>
    Promise.all(
      [
        ["shopping-add-products", companyId],
        ["shopping-add-links", companyId],
        ["shopping-extras-favorites", companyId],
        ["company-has-favorites", companyId],
        ["inventario-catalogo-candidati", companyId],
        ["inventario-preferiti-prodotti"],
        ["catalogo-preferiti"],
        ["shopping-list-overview"],
        ["shopping-filter-links", companyId],
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );

  const favorite = useMutation({
    mutationFn: async ({ entry, value }: { entry: CatalogEntry; value: boolean }) => {
      if (entry.ownProductId) return runFavorite({ data: { companyId, productId: entry.ownProductId, favorite: value } });
      await runCatalogFavorite({ data: { companyId, sellerCompanyId: entry.sellerId!, sellerProductId: entry.sellerProductId!, favorite: true } });
      await runAdopt({ data: { companyId, sellerCompanyId: entry.sellerId!, sellerProductId: entry.sellerProductId! } });
      return undefined;
    },
    onSuccess: async (_r, { value }) => {
      await refresh();
      toast.success(value ? "Messo nei preferiti" : "Tolto dai preferiti");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const add = useMutation({
    mutationFn: async ({ entry, quantity, unitCode }: { entry: CatalogEntry; quantity: number; unitCode: string | null }) => {
      const targetId = listId ?? (await resolveListId?.()) ?? null;
      if (!targetId) throw new Error("Lista della Spesa non creata");
      let productId = entry.ownProductId;
      if (!productId) {
        const { data, error } = await supabase.rpc("add_catalog_product_to_own_products", {
          _buyer_company_id: companyId,
          _seller_company_id: entry.sellerId!,
          _seller_product_id: entry.sellerProductId!,
        });
        if (error) throw new Error(error.message);
        const res = (data ?? {}) as { product_id?: string; status?: string; message?: string };
        if (res.status === "choose_candidate") throw new Error("Esistono più copie: scegli quale usare dal Catalogo");
        if (res.status === "link_identity_uncertain") {
          throw new Error(res.message ?? "Collegamento esistente senza codice articolo: verifica il collegamento prima di procedere");
        }
        productId = res.product_id ?? null;
        if (!productId) throw new Error(`Prodotto non creato per ${entry.code}`);
      }
      await runAdd({
        data: {
          companyId,
          listId: targetId,
          replaceExisting: false,
          items: [{ product_id: productId, origin: "manuale" }],
        },
      });
      const { data: item, error: itemError } = await supabase.from("shopping_list_items").select("id").eq("list_id", targetId).eq("product_id", productId).single();
      if (itemError || !item) throw new Error(itemError?.message ?? "Prodotto non trovato nella Lista");
      // Carry the resolved cycle through the confirmation; never rediscover an old open list.
      return { itemId: item.id as string, listId: targetId, quantity, unitCode };
    },
    onSuccess: () => undefined,
    onError: (e: Error) => toast.error(e.message),
  });

  return { favorite, add };
}

/** Card (o riga) di un prodotto non ancora in Lista: stesse proporzioni delle card della Lista. */
export function CatalogProductCard({
  entry,
  imageUrl,
  imageEditable = false,
  isFavorite,
  saving = null,
  favoriteDisabled,
  layout,
  canAdd,
  adding,
  deferred = false,
  onToggleFavorite,
  onAdd,
  onDraftChange,
  mobileOpen = false,
  onToggleMobile,
  /** «Non acquistare» deciso con 0 + Conferma: solo di pagina, il prodotto resta fuori dalla Lista. */
  nonPurchase = false,
  onNonPurchase,
  onRestoreNonPurchase,
  draftValue,
  draftUnit,
  onQuantityChange,
  stock,
  show = ALL_VISIBLE,
  companyId,
  destination = null,
  onDestinationChange,
}: {
  /** Destinazione scelta in bozza (solo prodotti propri): salvata al Conferma del Carrello. */
  destination?: CatalogDestination | null;
  onDestinationChange?: (dest: CatalogDestination) => void;
  /** Serve a ⋮ → «Aggiungi fornitore» (collegamento reale prodotto ↔ fornitore). */
  companyId?: string;
  stock?: StockInfo | undefined;
  show?: DisplayPrefs;
  entry: CatalogEntry;
  imageUrl: string | null;
  /** Solo prodotti propri e amministratori: gli articoli del fornitore restano del fornitore. */
  imageEditable?: boolean;
  isFavorite: boolean;
  favoriteDisabled: boolean;
  layout: "card" | "row";
  canAdd: boolean;
  adding: boolean;
  /** Bozza locale: il Conferma è soltanto nel Carrello. */
  deferred?: boolean;
  onToggleFavorite: () => void;
  onAdd: (quantity: number, unitCode: string | null) => Promise<unknown>;
  onDraftChange?: (dirty: boolean) => void;
  mobileOpen?: boolean;
  onToggleMobile?: () => void;
  nonPurchase?: boolean;
  /** Quantità già confermata, in salvataggio in sottofondo: mostrata subito, la card resta libera. */
  saving?: { quantity: number; unitCode: string | null } | null;
  onNonPurchase?: () => void;
  onRestoreNonPurchase?: () => void;
  draftValue?: string;
  draftUnit?: string | null;
  onQuantityChange?: (raw: string, unit: string | null) => void;
}) {
  const isMobile = useIsMobile();
  const dense = useDense();
  const [localQty, setLocalQty] = useState(draftValue ?? "");
  const qty = draftValue ?? localQty;
  const setQty = (value: string) => { setLocalQty(value); onQuantityChange?.(value, unitCode); };
  const [confirming, setConfirming] = useState(false);
  const guard = useRef(createConfirmationGuard());
  useEffect(() => { onDraftChange?.(qty.trim() !== ""); }, [qty]);
  useEffect(() => () => onDraftChange?.(false), []);
  const confirm = async () => {
    if (quantity === null || !guard.current.start(entry.key)) return;
    try {
      const action = catalogConfirmAction(quantity);
      if (action === "non_acquistare") {
        // 0 + Conferma = «Non acquistare»: nessuna riga scritta, la card resta fuori dalla Lista.
        onNonPurchase?.();
        setQty("");
        if (mobileOpen) onToggleMobile?.();
        return;
      }
      if (!ready) return;
      trackPlatformUsageClick("lista-spesa", "add-catalog-product");
      setConfirming(true);
      try { await onAdd(quantity, unitCode); setQty(""); onDraftChange?.(false); if (mobileOpen) onToggleMobile?.(); }
      catch { /* Mutation reports error; keep the typed quantity for retry. */ }
      finally { setConfirming(false); }
    } finally { guard.current.finish(entry.key); }
  };
  const [chosenUnit, setUnit] = useState<string | null>(draftUnit ? entry.unitCodes.includes(draftUnit) ? draftUnit : MANUAL : null);
  const unit = chosenUnit ?? entry.defaultUnit ?? entry.unitCodes[0] ?? "";
  const [manual, setManual] = useState(draftUnit && !entry.unitCodes.includes(draftUnit) ? draftUnit : "");
  const quantity = parseQuantity(qty);
  const unitCode = unit === MANUAL ? manual.trim().toUpperCase() || null : unit || null;
  useEffect(() => { onQuantityChange?.(qty, unitCode); }, [unitCode]);
  const ready = canAdd && Boolean(quantity && quantity > 0) && (unit !== MANUAL || Boolean(unitCode));
  const name = entry.description ?? entry.code;
  const supplier = catalogSupplierLabel(entry);
  const [suppliersOpen, setSuppliersOpen] = useState(false);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const queryClient = useQueryClient();
  const canLinkSupplier = Boolean(companyId && entry.ownProductId && !entry.isB2b);
  const addSupplier = canLinkSupplier && addingSupplier ? (
    <AddSupplierInline
      initialOpen
      companyId={companyId!}
      productId={entry.ownProductId!}
      itemId={null}
      linkedSupplierIds={new Set(entry.supplierRecordIds)}
      daneaUm={entry.baseUm}
      onLinked={() => { setAddingSupplier(false); void queryClient.invalidateQueries({ queryKey: ["shopping-add-links", companyId] }); }}
    />
  ) : null;
  // Articoli B2B non ancora miei: azioni esplicite e immediate sul prodotto (mai sulla Lista).
  const [b2bAction, setB2bAction] = useState<"save" | "unlink" | null>(null);
  const [b2bBusy, setB2bBusy] = useState(false);
  const runB2bAction = async (action: "save" | "unlink") => {
    if (!companyId || !entry.sellerId || !entry.sellerProductId) return;
    setB2bBusy(true);
    try {
      const { data, error } = await supabase.rpc("add_catalog_product_to_own_products", {
        _buyer_company_id: companyId, _seller_company_id: entry.sellerId, _seller_product_id: entry.sellerProductId,
      });
      if (error) throw new Error(error.message);
      const res = (data ?? {}) as { product_id?: string; status?: string; message?: string };
      if (res.status === "choose_candidate") throw new Error("Esistono più copie: scegli quale usare dal Catalogo");
      if (res.status === "link_identity_uncertain") throw new Error(res.message ?? "Collegamento esistente senza codice articolo: verificalo prima di procedere");
      if (!res.product_id) throw new Error(`Prodotto non creato per ${entry.code}`);
      if (action === "unlink") {
        const { data: link, error: linkError } = await supabase.from("product_supplier_links").select("id")
          .eq("company_id", companyId).eq("product_id", res.product_id).eq("b2b_item_id", entry.sellerProductId).eq("is_active", true).maybeSingle();
        if (linkError) throw new Error(linkError.message);
        if (link) {
          const { error: unlinkError } = await supabase.rpc("unlink_b2b_catalog_item", { _company_id: companyId, _link_id: link.id });
          if (unlinkError) throw new Error(`Articolo salvato nei Prodotti, ma il fornitore non è stato scollegato: ${unlinkError.message}`);
        }
      }
      toast.success(action === "save" ? "Articolo salvato nella pagina Prodotti" : `Articolo salvato nei Prodotti e ${supplier} scollegato`);
      setB2bAction(null);
      await Promise.all([["shopping-add-products"], ["shopping-add-links", companyId], ["shopping-add-catalogues"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setB2bBusy(false);
    }
  };
  const b2bDialog = entry.isB2b && companyId ? (
    <AlertDialog open={b2bAction !== null} onOpenChange={(open) => { if (!open && !b2bBusy) setB2bAction(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{b2bAction === "unlink" ? `Scollegare ${supplier}?` : "Salvare l'articolo nei tuoi Prodotti?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {b2bAction === "unlink"
              ? `Faccio due cose: 1) copio «${name}» nella tua pagina Prodotti; 2) tolgo ${supplier} come fornitore di questo prodotto. Il prodotto resta tuo e potrai ricollegare ${supplier} da «Aggiungi fornitore».`
              : `Copio «${name}» nella tua pagina Prodotti, con ${supplier} come fornitore collegato.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={b2bBusy}>Annulla</AlertDialogCancel>
          <AlertDialogAction disabled={b2bBusy} onClick={(e) => { e.preventDefault(); if (b2bAction) void runB2bAction(b2bAction); }}>
            {b2bBusy ? "Salvo…" : b2bAction === "unlink" ? "Salva e scollega" : "Salva"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : null;
  const menu = () => <>
    {supplierPanel}
    {entry.isB2b && companyId ? (
    <>
    {b2bDialog}
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="ghost" className="h-7 w-7 shrink-0 px-0" aria-label={`Altre azioni ${entry.code}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setSuppliersOpen(true)}><Truck aria-hidden="true" />Fornitori e ripartizione</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setB2bAction("save")}>
          <Plus aria-hidden="true" />
          Salva l'articolo nella pagina Prodotti
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  ) : canLinkSupplier ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="ghost" className="h-7 w-7 shrink-0 px-0" aria-label={`Altre azioni ${entry.code}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setSuppliersOpen(true)}><Truck aria-hidden="true" />Fornitori e ripartizione</DropdownMenuItem>
        <DropdownMenuItem onClick={() => { setSuppliersOpen(true); setAddingSupplier(true); }}>
          <Plus aria-hidden="true" />
          Aggiungi fornitore
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null}
  </>;

  const star = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn("h-7 w-7 shrink-0 px-0", isFavorite && "text-primary")}
      disabled={favoriteDisabled}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? `Togli ${entry.code} dai preferiti` : `Metti ${entry.code} nei preferiti`}
      onClick={onToggleFavorite}
    >
      {isFavorite ? <Star className="size-4 fill-current" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
    </Button>
  );
  const image = entry.ownProductId && imageEditable ? (
    <ProductImageTrigger productId={entry.ownProductId} productName={name} url={imageUrl} proposed={false} editable className={layout === "card" ? "size-11" : "size-9"} />
  ) : imageUrl ? (
    <img src={imageUrl} alt="" loading="lazy" className={cn("shrink-0 rounded object-cover", layout === "card" ? "size-11" : "size-9")} />
  ) : (
    <div className={cn("flex shrink-0 items-center justify-center rounded bg-muted text-muted-foreground", layout === "card" ? "size-11" : "size-9")}>
      <ProductPlaceholderIcon category={entry.category} />
    </div>
  );
  // 0 abilita «Conferma» solo per la decisione «Non acquistare»: l'aggiunta richiede sempre una quantità > 0.
  const nonPurchaseBlock = nonPurchase ? (
    <div className="flex items-center justify-between gap-2 text-xs"><span className="font-semibold text-muted-foreground">Non acquistare</span>
      {onRestoreNonPurchase ? <Button size="sm" variant="outline" onClick={onRestoreNonPurchase}>Ripristina</Button> : null}
    </div>
  ) : null;
  const quickRow = <div className="grid grid-cols-4 gap-1">{[1, 3, 5, 10].map((step) =>
    <Button key={step} type="button" variant="outline" size="sm" className="h-8 min-w-0 px-0 text-xs font-bold max-md:h-7 max-md:text-[11px]"
      disabled={confirming || adding} aria-label={`Aggiungi ${step} ${unitCode ?? ""} alla quantità da acquistare di ${name}`}
      onClick={() => setQty(String(Math.round(((parseQuantity(qty) ?? 0) + step) * 1000) / 1000))}>
      +{step}{unitCode ? <span className="dense:md:hidden">{` ${unitCode.toLowerCase()}`}</span> : null}
    </Button>)}</div>;
  const controls = (compact = false) => nonPurchase ? nonPurchaseBlock : canAdd ? (
    <ShoppingQuantityEditor compact={compact} editable hideConfirm={deferred} ready={ready || quantity === 0} busy={adding || confirming} name={name} onConfirm={() => void confirm()} input={<div className="flex min-w-0 items-center gap-1">
      <Input className="h-9 min-w-0 flex-1 text-right text-base font-bold" inputMode="decimal" placeholder="Q.tà" value={qty} aria-label={`Quantità ${entry.code}`} onChange={(e) => setQty(e.target.value)} disabled={confirming} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); if (!deferred) void confirm(); } }} />
      <Select value={unit} onValueChange={setUnit}>
        <SelectTrigger className="h-8 w-24 text-xs" aria-label={`U.M. acquisto ${entry.code}`}>
          <SelectValue placeholder={entry.baseUm ?? "U.M."} />
        </SelectTrigger>
        <SelectContent>
          {entry.unitCodes.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
          {!entry.isB2b && !entry.unitsLocked ? <SelectItem value={MANUAL}>Altra U.M.</SelectItem> : null}
        </SelectContent>
      </Select>
      {unit === MANUAL ? (
        <Input className="h-8 w-20 text-xs uppercase" placeholder="U.M." value={manual} aria-label={`Altra U.M. ${entry.code}`} onChange={(e) => setManual(e.target.value)} />
      ) : null}
    </div>} quick={!show.quick ? null : quickRow} />
  ) : null;
  // Quantità scritta e non ancora confermata: bordo tratteggiato verde (sola presentazione).
  const look = quantityLook({ quantity, saved: false, excluded: nonPurchase });
  const meta = [show.code ? entry.code : null, ...(show.category ? [entry.category, entry.subcategory, entry.baseUm] : [])].filter(Boolean).join(" · ");
  const metaLine = meta ? <p className="truncate text-muted-foreground">{meta}</p> : null;
  const priceQuery = useQuery({
    queryKey: ["shopping-catalog-card-price", entry.key],
    enabled: show.price,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      // Prezzo aggiornato del catalogo fornitore: ultima osservazione commerciale (sola lettura).
      let q = supabase.from("supplier_price_series")
        .select("current_net_price, current_gross_price, current_price_unit_code, current_observed_at")
        .eq("kind", "observed_price");
      if (companyId) q = q.eq("company_id", companyId);
      if (entry.ownProductId) q = q.eq("product_id", entry.ownProductId);
      else if (entry.sellerProductId) q = q.eq("supplier_product_id", entry.sellerProductId);
      else return null;
      const { data, error } = await q.order("current_observed_at", { ascending: false, nullsFirst: false }).limit(1);
      if (error) throw new Error(error.message);
      const row = data?.[0];
      const net = row ? (row.current_net_price ?? row.current_gross_price) : null;
      if (row && net != null) return { net: Number(net), unit: row.current_price_unit_code as string | null, gross: row.current_net_price == null };
      if (entry.sellerId && entry.sellerProductId) {
        const b = await readCardB2BPrice(entry.sellerId, entry.sellerProductId);
        if (b?.net != null) return { net: b.net, unit: null as string | null, gross: false };
      }
      if (entry.ownProductId) {
        const c = await readCardDaneaCost(entry.ownProductId);
        if (c?.net != null) return { net: c.net, unit: c.unit, gross: false };
      }
      return null;
    },
  });
  // Stesso testo breve delle schede già in Lista: «Prezzo 1,10 €/kg».
  const priceText = priceQuery.data ? `Prezzo ${shortPrice(priceQuery.data.net, priceQuery.data.unit)}`
    : priceQuery.isLoading ? "Prezzo…" : "Prezzo su richiesta";
  const rowPriceText = priceQuery.data ? shortPrice(priceQuery.data.net, priceQuery.data.unit) : priceQuery.isLoading ? "…" : null;
  const totalLine = show.lastCount ? <p>Totale inventario {stock?.stock != null ? `${formatQuantity(stock.stock)} ${stock.stockUnit ?? ""}` : stock?.total != null ? `${formatQuantity(stock.total)} ${stock.totalUnit ?? ""}` : stock?.totalReason === "um_diverse" ? "U.M. diverse" : "—"}</p> : null;
  const inventorySummary = <div className="space-y-0.5 text-xs font-normal text-muted-foreground">
    {show.lastCount ? <p>Totale inventario {stock?.stock != null ? `${formatQuantity(stock.stock)} ${stock.stockUnit ?? ""}` : stock?.total != null ? `${formatQuantity(stock.total)} ${stock.totalUnit ?? ""}` : stock?.totalReason === "um_diverse" ? "U.M. diverse" : "—"}</p> : null}
    {(false as boolean) && show.stock ? <p>Giacenza {stock?.stock != null ? `${formatQuantity(stock.stock)} ${stock.stockUnit ?? ""}` : "—"}</p> : null}
    {show.price ? <p className="font-medium text-foreground">{priceText}</p> : null}
  </div>;

  const supplierPanel = <Dialog open={suppliersOpen} onOpenChange={setSuppliersOpen}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>Fornitori e ripartizione · {name}</DialogTitle><DialogDescription>{entry.code}</DialogDescription></DialogHeader>
      {suppliersOpen ? <div className="space-y-1 border-t border-border pt-1.5">
        <p className="text-[10px] font-semibold uppercase text-muted-foreground">Fornitori</p>
        {entry.isB2b && companyId && onDestinationChange ? (
          <>
            <button type="button" aria-expanded={suppliersOpen} className="flex w-full items-center justify-between gap-1 text-left text-xs text-muted-foreground"
              onClick={() => setSuppliersOpen((v) => !v)}>
              <span className="truncate">{supplier}</span>
              {suppliersOpen ? <ChevronUp className="size-3.5 shrink-0" aria-hidden="true" /> : <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />}
            </button>
            {suppliersOpen ? (
              <CatalogDestinationPicker companyId={companyId} productId={null} sellerName={supplier} value={destination} onChange={onDestinationChange}
                total={quantity} totalUnit={unitCode} unitCodes={entry.unitCodes} onUnlinkB2bSource={() => setB2bAction("unlink")} />
            ) : null}
          </>
        ) : entry.isB2b ? (
          <p className="truncate text-xs text-muted-foreground">{supplier}</p>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={suppliersOpen}
              className="flex w-full items-center justify-between gap-1 text-left text-xs text-muted-foreground"
              onClick={() => setSuppliersOpen((v) => !v)}
            >
              <span className="truncate">{supplier}</span>
              {suppliersOpen ? <ChevronUp className="size-3.5 shrink-0" aria-hidden="true" /> : <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />}
            </button>
            {suppliersOpen && entry.ownProductId && companyId && onDestinationChange && entry.supplierNames.length > 0 ? (
              <CatalogDestinationPicker companyId={companyId} productId={entry.ownProductId} value={destination} onChange={onDestinationChange}
                total={quantity} totalUnit={unitCode} unitCodes={entry.unitCodes} />
            ) : suppliersOpen ? (
              <ul className="space-y-0.5 text-xs">
                {entry.supplierNames.length === 0 ? (
                  <li className="text-muted-foreground">Nessun fornitore collegato</li>
                ) : (
                  entry.supplierNames.map((n) => <li key={n} className="truncate font-medium">{n}</li>)
                )}
              </ul>
            ) : null}
            {suppliersOpen ? addSupplier : null}
          </>
        )}
      </div> : null}
      <DialogFooter><Button type="button" variant="outline" onClick={() => setSuppliersOpen(false)}>Chiudi</Button></DialogFooter>
    </DialogContent>
  </Dialog>;

  if (isMobile && layout === "card" && onToggleMobile) {
    return <ShoppingMobileCard id={entry.key} name={name} open={mobileOpen} onToggle={onToggleMobile}
      locked={false} recheck={false} busy={adding || confirming} look={look}
      header={<div className="flex min-w-0 items-start gap-2">{show.photo ? image : null}<div className="min-w-0 flex-1"><p className="break-words font-display text-base font-bold uppercase leading-tight">{name}</p><SupplierRenameNotice companyId={companyId} productId={entry.ownProductId} />{meta ? <p className="truncate text-xs text-muted-foreground">{meta}</p> : null}{nonPurchase || saving ? <Badge variant="outline" className="mt-0.5 text-[10px]">{nonPurchase ? "Non acquistare" : "In salvataggio"}</Badge> : null}</div>{star}{menu()}</div>}
      summary={<span className="flex items-center gap-2"><span className="min-w-0 flex-1">{inventorySummary}</span><span data-card-quantity className="shrink-0 text-base font-bold">{nonPurchase ? "Non acquistare" : quantity !== null ? `${quantity} ${unitCode ?? ""}` : saving ? `${saving.quantity} ${saving.unitCode ?? ""}` : "—"}</span></span>}
      supplier={null} suggested={null} warnings={null}
      extras={!mobileOpen && show.quick && canAdd && !nonPurchase ? quickRow : null}>
      <SupplierNoteLine notes={entry.supplierNotes} />{controls()}{!suppliersOpen ? addSupplier : null}
    </ShoppingMobileCard>;
  }

  if (layout === "row") {
    // Stessa riga lineare dei prodotti in Lista: nome + stella + ⋮, poi prezzo, quantità e U.M.
    return (
      <article data-row-layout data-quantity-look={look} className={cn("@container min-w-0 rounded-md border-2 border-border bg-card px-2 py-1", QUANTITY_LOOK_CLASS[look])}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 @min-[600px]:grid-cols-[minmax(0,1fr)_minmax(84px,auto)_minmax(200px,260px)_auto]">
          <div className="flex min-w-0 items-center gap-2">
            {show.photo ? image : null}
            <div className="min-w-0 flex-1 text-xs">
              <p className="line-clamp-2 break-words font-display text-sm font-bold uppercase leading-tight" title={name}>{name}</p><SupplierRenameNotice companyId={companyId} productId={entry.ownProductId} />
              {metaLine}
              {totalLine ? <div className="text-[11px] text-muted-foreground">{totalLine}</div> : null}
              <SupplierNoteLine notes={entry.supplierNotes} />
            </div>
          </div>
          <div className="flex items-center justify-end gap-0.5 @min-[600px]:order-4">
            {nonPurchase || saving ? <Badge variant="outline" className="text-[10px]">{nonPurchase ? "Non acquistare" : "In salvataggio"}</Badge> : null}
            {star}
            {menu()}
          </div>
          <div className="col-span-2 flex min-w-0 items-center gap-2 @min-[600px]:contents">
            <p className={cn("shrink-0 whitespace-nowrap text-xs font-semibold @min-[600px]:order-2 @min-[600px]:text-right", !show.price && "hidden @min-[600px]:block")} aria-label={show.price ? `Prezzo ${name}` : undefined}>
              {show.price ? (rowPriceText ?? <span className="font-normal text-muted-foreground">Su richiesta</span>) : null}
            </p>
            <div className="min-w-0 flex-1 @min-[600px]:order-3">{controls(true)}</div>
          </div>
          {addSupplier && !suppliersOpen ? <div className="col-span-full @min-[600px]:order-5">{addSupplier}</div> : null}
        </div>
      </article>
    );
  }
  // Densità «Compatta»: stessi blocchi e comandi, su meno righe.
  if (dense) return (
    <article data-dense-card data-quantity-look={look} className={cn("flex min-w-0 flex-col gap-1 rounded-md border-2 border-border bg-card p-1.5", QUANTITY_LOOK_CLASS[look])}>
      <div className="flex items-start gap-1.5">
        {show.photo ? <div className="shrink-0 [&>*]:size-10">{image}</div> : null}
        <div className="min-w-0 flex-1 text-xs">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <p className="line-clamp-2 font-display text-sm font-bold uppercase leading-tight">{name}</p>
            {nonPurchase ? <Badge variant="outline" className="text-[10px]">Non acquistare</Badge> : null}
          </div>
          <SupplierRenameNotice companyId={companyId} productId={entry.ownProductId} />
          {metaLine}
        </div>
        {star}
        {menu()}
      </div>
      <div className="[&>div]:flex [&>div]:flex-wrap [&>div]:gap-x-2 [&>div]:space-y-0 [&>div]:text-[11px] [&>div]:leading-tight">{inventorySummary}</div>
      <SupplierNoteLine notes={entry.supplierNotes} />
      {controls()}
    </article>
  );
  return (
    <article data-quantity-look={look} className={cn("flex min-w-0 flex-col gap-1.5 rounded-md border-2 border-border bg-card p-2", QUANTITY_LOOK_CLASS[look])}>
      <div className="flex items-start gap-2">
        {show.photo ? image : null}
        <div className="min-w-0 flex-1 text-xs">
          <p className="line-clamp-2 font-display text-sm font-bold uppercase leading-tight">{name}</p><SupplierRenameNotice companyId={companyId} productId={entry.ownProductId} />
          {metaLine}
        </div>
        {star}
        {menu()}
      </div>
      {nonPurchase ? <Badge variant="outline" className="w-fit text-[10px]">Non acquistare</Badge> : null}
      {inventorySummary}
      <SupplierNoteLine notes={entry.supplierNotes} />
      {controls()}

    </article>
  );
}
