import { ShoppingQuantityEditor } from "./shopping-quantity-editor";
import { ShoppingMobileCard } from "./shopping-mobile-card";
import { useDense } from "./use-display-density";
import { QUANTITY_LOOK_CLASS, quantityLook, sentOrderNote, showAssignmentWarning } from "./card-quantity-look";
import { useIsMobile } from "@/hooks/use-mobile";
import { Check, ChevronDown, ChevronRight, ChevronUp, Copy, Lock, MoreVertical, Plus, Star, StickyNote, Trash2, TriangleAlert, Truck, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { readCardBundle, readCardDirectQuota, readCardPreference } from "@/lib/shopping-card-reads";
import { useEffect, useState, type ReactNode } from "react";
import { supplierUnitProposal, unitsSoldText, type ProposalLink } from "@/lib/supplier-unit-proposal";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cleanNote, noteModifiedText, noteTooLong, PRODUCT_NOTE_HINT, PRODUCT_NOTE_MAX } from "@/lib/product-notes";
import { SupplierNoteLine } from "./supplier-note-line";
import { SupplierRenameNotice } from "./supplier-rename-notice";

import { ALL_VISIBLE, type DisplayPrefs } from "./card-display";
import { useRowPrice } from "./row-price";
import { CardSuppliers } from "./card-suppliers";
import type { RowExtras } from "./use-shopping-list-extras";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { evaluationBadge, type EvaluationBadgeStatus } from "@/lib/card-labels";
import { dateTimeShort, qty } from "@/lib/inventory";
import { type OverviewRow } from "@/lib/shopping-list";
import { ProductPlaceholderIcon } from "@/components/products/product-placeholder-icon";
import { ProductImageGalleryDialog } from "@/components/products/product-image-gallery-dialog";
import { chooseListDestinations, deselectedFor, proposedSupplierNames, type SupplierMemory } from "@/lib/supplier-memory";
import { pickFromCardReads, supplierBriefText } from "@/lib/supplier-brief";
import { confirmedQuantityForSupplier, factsFromRow, rowLabel } from "@/lib/supplier-selection";
import { cn } from "@/lib/utils";
import { companyProductPurchaseUnitsOptions, productPurchaseDefault, productUnitsReplaceLinkUnits } from "@/lib/product-purchase-units";

export type StockInfo = {
  lastQuantity: number | null;
  lastUnit: string | null;
  lastAt: string | null;
  stock: number | null;
  /** U.M. di magazzino del prodotto: la giacenza è sempre espressa in questa, non in quella della riga. */
  stockUnit: string | null;
  /** Somma dei conteggi del prodotto nella sessione dell'ultimo conteggio, come nell'intestazione dell'Inventario. */
  total?: number | null;
  totalUnit?: string | null;
  totalReason?: "nessun_conteggio" | "um_diverse" | null;
  totalCards?: number;
};

const QUICK_STEPS = [1, 3, 5, 10] as const;
const PRODUCT_UNIT = "__prodotto__";

type UnitOption = { key: string; unitId: string | null; code: string; factor: number | null };

/**
 * U.M. per «Da acquistare»: U.M. del prodotto + U.M. già configurate sui fornitori collegati (anche manuali), senza doppioni.
 * L'equivalente si mostra solo se TUTTI i fornitori che offrono quella U.M. hanno la stessa conversione: mai applicare
 * la conversione di un fornitore agli altri.
 */
function useDecidedUnitOptions(companyId: string, itemId: string, enabled: boolean, manualCodes: string[], productId: string, replaceManualLinks: boolean) {
  // Stessa lettura di card-suppliers: quali collegamenti sono B2B (dal database).
  const b2b = useQuery({
    queryKey: ["shopping-card-b2b-options", companyId, productId],
    staleTime: 60_000,
    enabled: enabled && replaceManualLinks,
    queryFn: async () => {
      const bundle = await readCardBundle(`${companyId}:${itemId}`);
      if (bundle) return Object.fromEntries((bundle.b2b_options as unknown as { link_id: string; is_b2b: boolean }[]).map((r) => [r.link_id, r]));
      const { data, error } = await supabase.rpc("product_supplier_b2b_options", { _company_id: companyId, _product_id: productId });
      if (error) throw new Error(error.message);
      return Object.fromEntries(((data ?? []) as unknown as { link_id: string; is_b2b: boolean }[]).map((r) => [r.link_id, r]));
    },
  });
  const query = useQuery({
    queryKey: ["shopping-item-supplier-units", itemId],
    staleTime: 60_000,
    enabled,
    queryFn: async () => {
      const bundle = await readCardBundle(`${companyId}:${itemId}`);
      if (bundle) return Object.fromEntries((bundle.supplier_units as { link_id: string; units: { unit_id: string; code: string; conversion_factor: number | null }[] }[]).map((r) => [r.link_id, r]));
      const { data, error } = await supabase.rpc("shopping_item_supplier_units", { _item_id: itemId });
      if (error) throw new Error(error.message);
      return Object.fromEntries(
        ((data ?? []) as unknown as { link_id: string; units: { unit_id: string; code: string; conversion_factor: number | null }[] }[]).map((r) => [r.link_id, r]),
      );
    },
  });
  const byUnit = new Map<string, { code: string; factors: (number | null)[] }>();
  // Codici U.M. offerti dai fornitori ATTIVI (stessa fonte e stessa normalizzazione di unlink_supplier_preview).
  const offeredCodes = new Set<string>();
  for (const link of Object.values(query.data ?? {})) {
    // Fornitori non B2B: con U.M. impostate nella tab Acquisto valgono solo quelle del prodotto.
    if (replaceManualLinks && !(b2b.data as Record<string, { is_b2b: boolean }> | undefined)?.[link.link_id]?.is_b2b) continue;
    for (const u of link.units ?? []) {
      const entry = byUnit.get(u.unit_id) ?? { code: u.code, factors: [] };
      entry.factors.push(u.conversion_factor === null || u.conversion_factor === undefined ? null : Number(u.conversion_factor));
      byUnit.set(u.unit_id, entry);
      offeredCodes.add(normUnit(u.code));
    }
  }
  const options: UnitOption[] = [];
  const seen = new Set<string>();
  for (const [unitId, { code, factors }] of byUnit) {
    const first = factors[0];
    const certain = first !== null && factors.every((f) => f === first);
    options.push({ key: unitId, unitId, code, factor: certain ? (first ?? null) : null });
    seen.add(code.trim().toUpperCase());
  }
  for (const raw of manualCodes) {
    const code = raw.trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    options.push({ key: `m:${code}`, unitId: null, code, factor: null });
  }
  return { options, offeredCodes, loaded: query.isSuccess, links: Object.values(query.data ?? {}) as unknown as ProposalLink[] };
}

/** Stessa normalizzazione del database: maiuscole, spazi compressi. */
const normUnit = (code: string | null | undefined) => (code ?? "").replace(/\s+/g, " ").trim().toUpperCase();

/** Foto, proposta o segnaposto: per l'amministratore aprono tutti la galleria, mai un salvataggio diretto. */
export function ShoppingProductImage({ productId, productName, url, proposed, category, editable, className }: {
  productId: string;
  productName: string;
  url: string | null;
  proposed: boolean;
  category: string | null | undefined;
  editable: boolean;
  className: string;
}) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  if (!editable) return url ? <img src={url} alt="" loading="lazy" className={cn("shrink-0 rounded-sm border border-border object-cover", className)} /> : <span className={cn("flex shrink-0 items-center justify-center rounded-sm border border-border bg-muted", className)}><ProductPlaceholderIcon category={category} /></span>;
  return <>
    <button type="button" aria-label={`${url ? "Cambia" : "Scegli"} immagine per ${productName}`} title="Apri la galleria immagini" onClick={(event) => { event.stopPropagation(); setGalleryOpen(true); }} className={cn("shrink-0 cursor-pointer overflow-hidden rounded-sm border bg-muted p-0 text-left hover:border-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", proposed ? "border-dashed border-accent" : "border-border", className)}>
      {url ? <img src={url} alt="" loading="lazy" className="size-full rounded-sm object-cover" /> : <span className="grid size-full place-items-center"><ProductPlaceholderIcon category={category} /></span>}
    </button>
    <ProductImageGalleryDialog productId={productId} productName={productName} open={galleryOpen} onOpenChange={setGalleryOpen} />
  </>;
}

/**
 * Card / Riga della Lista della Spesa: stessi dati e stessi comandi, cambia solo la disposizione.
 * Quantità da acquistare = obiettivo in U.M. di magazzino; le ripartizioni sono quantità + U.M. d'acquisto per fornitore
 * e non vengono mai modificate dai tasti rapidi.
 */
export function ShoppingListCard({
  companyId,
  row,
  extra,
  stock,
  editable,
  imageEditable = false,
  layout = "card",
  quantityInput,
  onQuickAdd,
  onToggleFavorite,
  favoritePending,
  onOpenSuppliers,
  onRemove,
  onSaveNotes,
  onToggleLock,
  lockPending = false,
  autoConfirm = false,
  deferred = false,
  saving = false,
  memoryNote = null,
  memory = null,
  onUnitChange,
  onProposeUnit,
  onFixUnit,
  onClearQuantity,
  pending = false,
  pendingQuantity,
  evaluation,
  show = ALL_VISIBLE,
  onCopyToOwnProducts,
  listConfirmed = false,
  draftQuantity,
  quantityLocked,
  quantityOnly = false,
  excluded = false,
  onRestore,
  onNonPurchase,
  mobileOpen = false,
  onToggleMobile,
}: {
  mobileOpen?: boolean;
  onToggleMobile?: () => void;
  quantityOnly?: boolean;
  excluded?: boolean;
  onRestore?: () => void;
  onNonPurchase?: () => void;
  /** «Copia nei miei prodotti»: passato solo per card B2B e amministratori. */
  onCopyToOwnProducts?: (() => void) | undefined;
  /** Prodotto dell'inventario non ancora in Lista: stessa card, comandi della Lista non ancora attivi. */
  pending?: boolean;
  /** Decisione salvata in inventory_purchase_evaluation_items (fonte ufficiale del badge di valutazione). */
  evaluation?: { status: EvaluationBadgeStatus; decided_quantity: number | null } | undefined;
  /** Quantità scritta su un prodotto «Da valutare» (serve solo ad abilitare Conferma). */
  pendingQuantity?: number | null;
  /** «Visualizza dati»: nasconde solo informazioni, non cambia dati né comandi salvati. */
  show?: DisplayPrefs;
  companyId: string;
  row: OverviewRow;
  extra: RowExtras | undefined;
  stock: StockInfo | undefined;
  editable: boolean;
  /** Solo amministratori: apre la galleria senza cambiare i permessi sulle quantità. */
  imageEditable?: boolean;
  layout?: "card" | "row";
  quantityInput: ReactNode;
  onQuickAdd: (step: number) => void;
  onToggleFavorite: () => void;
  favoritePending: boolean;
  onOpenSuppliers: () => void;
  onRemove: () => void;
  /** Nota libera del prodotto: salvata solo su Liste aperte; null = nota rimossa. */
  /** Salva la nota della riga; con remember anche la preferenza dell'azienda per l'articolo. */
  onSaveNotes?: ((notes: string | null, remember: boolean) => Promise<boolean>) | undefined;
  onToggleLock: () => void;
  lockPending?: boolean;
  /** Conferma automatica (uscita dal campo, Invio, tasti rapidi): niente pulsante «Conferma». */
  autoConfirm?: boolean;
  /** Bozza locale: nessun Conferma sulla card, il salvataggio avviene dal Carrello. */
  deferred?: boolean;
  draftQuantity?: number | null;
  quantityLocked?: boolean;
  saving?: boolean;
  /** «Come l'ultima volta» quando fornitori/quote vengono dalla memoria. */
  memoryNote?: string | null;
  memory?: SupplierMemory | null;
  /** Cambio U.M. di «Da acquistare»: (null, null) = U.M. del prodotto. */
  onUnitChange?: (unitId: string | null, unitCode: string | null) => void;
  /** U.M. del fornitore proposta per la prima quantità (nessuna scrittura finché non si inserisce la quantità). */
  onProposeUnit?: (unit: { unitId: string; code: string } | null) => void;
  /** Correzione esplicita di U.M. (e quantità) già salvate: solo dopo conferma, mai conversione automatica. */
  onFixUnit?: (unitId: string, unitCode: string, quantity: number) => void;
  /** Svuota la quantità «Da acquistare» (obiettivo non indicato, mai 0). */
  onClearQuantity?: () => void;
  /** Lista confermata: le ripartizioni sono bloccate (solo informazione mostrata nella card). */
  listConfirmed?: boolean;
}) {
  const isMobile = useIsMobile();
  const dense = useDense();
  const name = row.description ?? row.code;
  const unit = row.unit_code ?? "";
  const suppliers = extra?.suppliers ?? [];
  const [suppliersOpen, setSuppliersOpen] = useState(false);
  // Sezione «Fornitori» apribile: chiusa di default, stato solo locale (nessun salvataggio).
  const [supplierSectionOpen, setSupplierSectionOpen] = useState(false);
  const [supplierDialogOpen, setSupplierDialogOpen] = useState(false);
  const ownUnitsQuery = useQuery(companyProductPurchaseUnitsOptions(companyId));
  const ownUnits = (ownUnitsQuery.data ?? []).filter((u) => u.product_id === row.product_id);
  const decided = useDecidedUnitOptions(
    companyId,
    row.item_id,
    !pending && (Boolean(onUnitChange) || editable),
    suppliers.filter((s) => !s.purchaseUnitId && s.purchaseUnitCode).map((s) => s.purchaseUnitCode as string),
    row.product_id,
    productUnitsReplaceLinkUnits(ownUnits, row.product_id),
  );
  const ownOptions: UnitOption[] = ownUnits.flatMap((u) => u.units_of_measure ? [{ key: u.unit_id, unitId: u.unit_id, code: u.units_of_measure.code, factor: null }] : []);
  const unitOptions = [...decided.options, ...ownOptions.filter((o) => !decided.options.some((u) => u.unitId === o.unitId))].filter((o) => o.code.trim().toLowerCase() !== unit.trim().toLowerCase());
  const decidedKey = extra?.decidedUnitId
    ? extra.decidedUnitId
    : extra?.decidedUnitCode
      ? `m:${extra.decidedUnitCode.trim().toUpperCase()}`
      : PRODUCT_UNIT;
  const decidedOption = unitOptions.find((o) => o.key === decidedKey) ?? null;
  const otherUnit = decidedKey !== PRODUCT_UNIT;
  // U.M. scritta a mano: si mostra come l'ha scelta l'utente.
  const decidedCode = otherUnit ? ((extra?.decidedUnitId ? null : extra?.decidedUnitCode) ?? decidedOption?.code ?? extra?.decidedUnitCode ?? "") : unit;
  // Riga già in un ordine: la conversione non riguarda l'utente (il fornitore pesa e fattura come vende), nessun avviso.
  const inOrder = extra?.orderState === "ordinato";
  // Badge solo informativo «U.M. non più offerta»: stessa regola di unlink_supplier_preview (Liste aperte),
  // U.M. di magazzino e U.M. della riga sempre valide. Non cambia quantità, U.M., stato o chiusura.
  const decidedNorm = normUnit(decidedCode);
  const unitNotOffered =
    !inOrder &&
    editable &&
    !pending &&
    otherUnit &&
    decided.loaded &&
    decidedNorm !== "" &&
    decidedNorm !== normUnit(unit) &&
    decidedNorm !== normUnit(stock?.stockUnit) &&
    !decided.offeredCodes.has(decidedNorm) && !ownOptions.some((o) => normUnit(o.code) === decidedNorm);
  // U.M. del fornitore usato/preselezionato: stessa fonte del database, nessuna conversione inventata.
  const supplierInfo = useQuery({
    queryKey: ["shopping-card-unit-suppliers", companyId, row.item_id],
    staleTime: 60_000,
    enabled: !pending && editable,
    queryFn: async () => {
      const bundle = await readCardBundle(`${companyId}:${row.item_id}`);
      const rows = (bundle?.overview ?? []) as { link_id: string; supplier_name: string | null; is_preferred: boolean | null; is_active: boolean | null }[];
      return new Map(rows.filter((r) => r.is_active).map((r) => [r.link_id, { name: r.supplier_name ?? "Il fornitore", preferred: Boolean(r.is_preferred) }]));
    },
  });
  const proposal = decided.loaded && supplierInfo.isSuccess
    ? supplierUnitProposal({
        links: decided.links.filter((l) => supplierInfo.data.has(l.link_id)),
        preferredLinkIds: new Set([...supplierInfo.data].filter(([, v]) => v.preferred).map(([k]) => k)),
        deselectedLinkIds: extra?.deselectedLinks ?? [],
        assignedLinkIds: suppliers.map((s) => s.linkId),
        currentCode: decidedCode,
        productUnitCode: unit,
      })
    : null;
  const [proposalDeclined, setProposalDeclined] = useState(false);
  const savedQuantity = row.decided_quantity === null ? null : Number(row.decided_quantity);
  // Prima quantità: la card parte nell'U.M. predefinita del fornitore se quella attuale non è sua.
  const proposeUnit = Boolean(proposal && !proposal.compatible && !otherUnit && savedQuantity === null && !proposalDeclined);
  const ownDefault = productPurchaseDefault(ownUnits, row.product_id);
  const firstUnit = savedQuantity === null && !otherUnit && !proposalDeclined
    ? ownDefault ?? (proposeUnit && proposal ? { unitId: proposal.defaultUnit.unit_id, code: proposal.defaultUnit.code } : null)
    : null;
  const proposedKey = firstUnit ? (normUnit(firstUnit.code) === normUnit(unit) ? PRODUCT_UNIT : firstUnit.unitId) : null;
  const unitLabel = (firstUnit?.code ?? decidedCode).trim().toLowerCase();
  useEffect(() => {
    onProposeUnit?.(firstUnit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstUnit?.unitId, firstUnit?.code]);
  // Quantità già salvata in U.M. che il fornitore non vende: si segnala e si corregge solo con conferma.
  const unitMismatch = Boolean(proposal && !proposal.compatible && savedQuantity !== null && savedQuantity > 0 && onFixUnit);
  const supplierName = proposal ? (supplierInfo.data?.get(proposal.linkId)?.name ?? "Il fornitore") : "";
  const [fix, setFix] = useState<{ unitId: string; code: string; value: string } | null>(null);
  // Note libere del prodotto: solo testo di presentazione, mai quantità, quote o ordini.
  const itemNotes = extra?.itemNotes ?? null;
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteRemember, setNoteRemember] = useState(true);
  const notePreference = extra?.notePreference ?? null;
  const noteModified = noteModifiedText(notePreference);
  const noteOverLimit = noteTooLong(noteDraft, itemNotes);
  const noteCount = [...noteDraft.trim()].length;
  const supplierNotes = extra?.supplierNotes;
  const noteLine = itemNotes || supplierNotes?.length ? (
    <div className="space-y-0.5">
      {itemNotes ? (
        <p className="flex items-start gap-1 text-[11px] leading-tight text-muted-foreground">
          <StickyNote className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{itemNotes}</span>
        </p>
      ) : null}
      <SupplierNoteLine notes={supplierNotes} />
    </div>
  ) : null;
  const suggested = row.current_suggested ?? row.suggested_quantity;
  const isFavorite = Boolean(extra?.isFavorite);
  const isRow = layout === "row";
  // Il campo operativo resta disponibile anche se «Da acquistare» è nascosto nei dati visualizzati.
  // Una quantità decisa si legge sempre, con la sua U.M., anche a lista non modificabile o con «Da acquistare» nascosto.
  const showQuantity = editable || show.toBuy || (row.decided_quantity !== null && Number(row.decided_quantity) > 0);
  // Quantità confermata: bloccata finché non si sblocca (fornitori restano modificabili).
  const locked = quantityLocked ?? Boolean(extra?.lockedAt);
  // Inventario modificato dopo la conferma: card da ricontrollare (mai se la riga è già in un ordine).
  const recheck = Boolean(extra?.inventoryChangedAt) && extra?.orderState !== "ordinato";

  // Senza conversione l'equivalente non esiste: non si somma e non si inventa.
  const assigned = suppliers.reduce((sum, s) => sum + (s.quantity ?? 0), 0);
  const target = row.decided_quantity === null ? null : Number(row.decided_quantity);
  // Quantità in altra U.M.: nessun confronto in U.M. prodotto (mai 3 casse → 3 kg).
  const gap = target === null || otherUnit ? null : Math.round((target - assigned) * 1000) / 1000;
  const equivalent = otherUnit && target !== null && decidedOption?.factor ? target * decidedOption.factor : null;

  const image = (cls: string) => <ShoppingProductImage productId={row.product_id} productName={name} url={extra?.imageUrl ?? null} proposed={Boolean(extra?.proposedImageId)} category={extra?.category} editable={imageEditable} className={cls} />;

  // Prezzo nella riga: letto solo in vista Righe e solo se la voce è accesa.
  const rowPrice = useRowPrice({ companyId, itemId: pending ? null : row.item_id, productId: row.product_id, assignedLinkIds: suppliers.map((s) => s.linkId), enabled: show.price });
  const assignmentLabel = rowLabel(factsFromRow(row, locked));
  const statusBadge = excluded ? <span className="text-xs font-semibold text-muted-foreground">Non acquistare</span> : !show.status && !show.assignStatus ? null : pending ? (
    show.status ? (
      <span
        className={cn(
          "rounded-sm px-1.5 py-1 text-[9px] font-bold uppercase leading-none",
          evaluation?.status === "da_acquistare"
            ? "bg-success/15 text-success"
            : evaluation?.status === "non_acquistare"
              ? "bg-muted text-muted-foreground"
              : "bg-primary/20 text-foreground",
        )}
      >
        {evaluationBadge(evaluation, unit)}
      </span>
    ) : null
  ) : (
    <span className="flex flex-wrap items-center gap-1">
      {show.status ? (
        <span className="rounded-sm border border-border px-1.5 py-1 text-[9px] font-bold uppercase leading-none">In lista</span>
      ) : null}
      {show.assignStatus && assignmentLabel !== "Quantità non confermata" ? (
        <span
          className={cn(
            "rounded-sm px-1.5 py-1 text-[9px] font-bold uppercase leading-none",
            row.status === "assegnata" && locked ? "bg-success/15 text-success" : "bg-muted text-muted-foreground",
          )}
        >
          {assignmentLabel}
        </span>
      ) : null}
    </span>
  );

  const actions = (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn("h-7 w-7 px-0", isFavorite && "text-primary")}
        aria-label={isFavorite ? `Rimuovi ${name} dai preferiti` : `Aggiungi ${name} ai preferiti`}
        title={isFavorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
        disabled={favoritePending}
        onClick={onToggleFavorite}
      >
        {isFavorite ? <Star className="size-3.5 fill-current" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
      </Button>
      {pending ? null : (
      <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" size="sm" variant="ghost" className="h-7 w-7 px-0" aria-label={`Altre azioni ${row.code}`}>
            <MoreVertical aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => { if (deferred) setSupplierDialogOpen(true); else onOpenSuppliers(); }}>
            <Truck aria-hidden="true" />
            Fornitori e ripartizione
          </DropdownMenuItem>
          {onSaveNotes ? (
            <DropdownMenuItem onClick={() => { setNoteDraft(itemNotes ?? ""); setNoteRemember(true); setNoteOpen(true); }}>
              <StickyNote aria-hidden="true" />
              {itemNotes ? "Modifica nota" : "Aggiungi nota"}
            </DropdownMenuItem>
          ) : null}
          {editable && (row.suppliers_available > 0 || suppliers.length) ? (
            <DropdownMenuItem onClick={() => { if (deferred) setSupplierDialogOpen(true); else onOpenSuppliers(); }}>
              <Plus aria-hidden="true" />
              Aggiungi fornitore
            </DropdownMenuItem>
          ) : null}
          {onCopyToOwnProducts ? (
            <DropdownMenuItem onClick={onCopyToOwnProducts}>
              <Copy aria-hidden="true" />
              Copia nei miei prodotti
            </DropdownMenuItem>
          ) : null}
          {editable ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={onRemove}>
                <Trash2 aria-hidden="true" />
                Rimuovi dalla Lista
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {onSaveNotes ? (
        <Dialog open={noteOpen} onOpenChange={(o) => { if (!o) setNoteOpen(false); }}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Note di {name}</DialogTitle>
              <DialogDescription>Come vuoi questo prodotto: il fornitore la legge sulla riga dell'ordine. Non cambia quantità o fornitori.</DialogDescription>
            </DialogHeader>
            <Textarea
              value={noteDraft}
              rows={3}
              maxLength={Math.max(PRODUCT_NOTE_MAX, [...(itemNotes ?? "")].length)}
              aria-label={`Note di ${name}`}
              aria-invalid={noteOverLimit}
              placeholder={PRODUCT_NOTE_HINT}
              onChange={(e) => setNoteDraft(e.target.value)}
            />
            <p className={cn("text-xs text-muted-foreground", noteOverLimit && "text-destructive")}>
              {noteOverLimit ? `Massimo ${PRODUCT_NOTE_MAX} caratteri: accorcia la nota. ` : null}
              {noteCount}/{PRODUCT_NOTE_MAX} · {PRODUCT_NOTE_HINT}
            </p>
            <label className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">Ricorda per i prossimi ordini</span>
                <span className="block text-xs text-muted-foreground">
                  {notePreference
                    ? `Nota ricordata: «${notePreference.note}»${noteModified ? ` — ${noteModified}` : ""}`
                    : "La nota verrà proposta nelle prossime Liste, modificabile ogni volta."}
                </span>
              </span>
              <Switch checked={noteRemember} onCheckedChange={setNoteRemember} disabled={noteSaving} aria-label="Ricorda per i prossimi ordini" />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={noteSaving} onClick={() => setNoteOpen(false)}>Annulla</Button>
              <Button
                type="button"
                disabled={noteSaving || noteOverLimit}
                onClick={async () => {
                  setNoteSaving(true);
                  try {
                    const ok = await onSaveNotes(cleanNote(noteDraft), noteRemember);
                    if (ok) setNoteOpen(false);
                  } finally {
                    setNoteSaving(false);
                  }
                }}
              >
                {noteSaving ? "Salvataggio…" : "Salva nota"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
      <Dialog open={supplierDialogOpen} onOpenChange={setSupplierDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Fornitori e ripartizione · {name}</DialogTitle>
            <DialogDescription>{row.code}</DialogDescription>
          </DialogHeader>
          {supplierDialogOpen ? <CardSuppliers companyId={companyId} row={row} pending={pending} editable={editable}
            assignments={suppliers} show={ALL_VISIBLE} target={confirmedQuantityForSupplier(target, extra?.lockedAt ?? null)}
            decidedUnitId={otherUnit ? (extra?.decidedUnitId ?? null) : null} decidedCode={decidedCode}
            lockedAt={extra?.lockedAt ?? null} listConfirmed={listConfirmed} deselectedLinks={extra?.deselectedLinks ?? []} memory={memory} /> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setSupplierDialogOpen(false)}>Chiudi</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      </>
      )}
    </>
  );

  const confirmTarget = pending ? (pendingQuantity ?? null) : draftQuantity !== undefined ? draftQuantity : target;
  // Riga già inviata al fornitore e senza nuova bozza: la quantità torna vuota, resta «Già ordinato» (nessun dato toccato).
  const noDraft = !pending && (draftQuantity === undefined || draftQuantity === target);
  const sentOrder = Boolean(extra?.orderSent) && noDraft && !excluded;
  const sentNote = sentOrder ? sentOrderNote({ quantity: target, unit: decidedCode, numbers: extra?.orderNumbers ?? [], format: qty }) : null;
  const look = quantityLook({ quantity: confirmTarget, saved: noDraft, excluded, sentOrder });
  const editLocked = (locked && !autoConfirm && !deferred) || excluded;

  const fixValue = fix ? Number(fix.value.replace(",", ".")) : NaN;
  const unitFixBlock = unitMismatch && proposal ? (
    <div className="space-y-1 rounded-md border border-warning/60 bg-warning/15 p-2 text-xs" role="alert">
      <p className="font-semibold text-warning-foreground">{unitsSoldText(supplierName, proposal.units)}. Seleziona l&apos;U.M. corretta.</p>
      <div className="flex flex-wrap gap-1">
        {proposal.units.map((u) => (
          <Button key={u.unit_id} type="button" size="sm" variant="outline" className="h-7 px-2 text-xs"
            disabled={lockPending} onClick={() => setFix({ unitId: u.unit_id, code: u.code, value: String(savedQuantity ?? "") })}>
            Usa {u.code}
          </Button>
        ))}
      </div>
      <AlertDialog open={fix !== null} onOpenChange={(o) => { if (!o) setFix(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Correggi l&apos;U.M. di {name}</AlertDialogTitle>
            <AlertDialogDescription>
              Stai cambiando {qty(savedQuantity ?? 0)} {decidedCode} in {fix && Number.isFinite(fixValue) ? qty(fixValue) : "—"} {fix?.code}. Non è una conversione automatica: confermi che vuoi acquistare {fix && Number.isFinite(fixValue) ? qty(fixValue) : "—"} {fix?.code}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input inputMode="decimal" aria-label={`Quantità in ${fix?.code ?? ""}`} value={fix?.value ?? ""}
            onChange={(e) => setFix((f) => (f ? { ...f, value: e.target.value } : f))} />
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction disabled={!fix || !Number.isFinite(fixValue) || fixValue <= 0}
              onClick={() => { if (fix && fixValue > 0) onFixUnit?.(fix.unitId, fix.code, fixValue); setFix(null); }}>
              Conferma
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  ) : proposeUnit && proposal ? (
    <p className="text-[11px] text-muted-foreground">U.M. di {supplierName}: {proposal.units.map((u) => u.code).join(" / ")}</p>
  ) : null;

  const quantityBlock = (
    <div className="flex min-w-0 items-center gap-1.5">
      {sentOrder && editLocked ? <span className="text-sm font-semibold text-muted-foreground" aria-label={`Da acquistare ${name}: vuoto`}>—</span>
        : editable ? quantityInput : <span className="text-sm font-semibold">{target === null ? "—" : qty(target)}</span>}
      {editable && onClearQuantity && target !== null && !(sentOrder && editLocked) ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 max-md:h-8 w-7 shrink-0 px-0 text-muted-foreground"
          aria-label={`Cancella la quantità da acquistare di ${name}`}
          title="Cancella la quantità"
          disabled={editLocked || lockPending}
          onClick={onClearQuantity}
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      ) : null}
      {editable && !pending && onUnitChange ? (
        <Select
          value={proposedKey ?? decidedKey}
          disabled={editLocked || lockPending}
          onValueChange={(key) => {
            if (key === proposedKey) return;
            setProposalDeclined(true);
            if (key === PRODUCT_UNIT) return onUnitChange(null, null);
            const option = unitOptions.find((o) => o.key === key);
            if (option) onUnitChange(option.unitId, option.code);
          }}
        >
          <SelectTrigger className="h-9 max-md:h-8 w-auto min-w-16 max-w-28 shrink-0 px-2 text-xs font-semibold" aria-label={`U.M. da acquistare ${name}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-60 overflow-y-auto">
            <SelectItem value={PRODUCT_UNIT}>{unit || "U.M. prodotto"}</SelectItem>
            {unitOptions.map((o) => (
              <SelectItem key={o.key} value={o.key}>
                {o.code}
              </SelectItem>
            ))}
            {otherUnit && !decidedOption && extra?.decidedUnitCode ? (
              <SelectItem value={decidedKey}>{extra.decidedUnitCode}</SelectItem>
            ) : null}
          </SelectContent>
        </Select>
      ) : (
        <span className="shrink-0 text-xs font-semibold text-muted-foreground">{decidedCode || "—"}</span>
      )}
      {saving ? <span className="shrink-0 text-[10px] font-semibold text-muted-foreground" role="status">Salvataggio in corso…</span> : null}
      {unitNotOffered && !unitMismatch ? (
        <span
          className="shrink-0 whitespace-nowrap rounded-md border border-warning/60 bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning-foreground"
          title="Nessun fornitore attivo offre più questa U.M.: verificala o cambiala a mano"
        >
          U.M. non più offerta
        </span>
      ) : null}
    </div>
  );
  const equivalentNote =
    otherUnit && target !== null ? (
      <p className="text-[11px] leading-tight text-muted-foreground">
        {equivalent !== null ? `≈ ${qty(equivalent)} ${unit}` : inOrder ? null : "Non convertibile"}
      </p>
    ) : null;

  const quickButtons = (cls: string) =>
    editable ? (
      <div className="grid grid-cols-4 gap-1">
        {QUICK_STEPS.map((step) => (
          <Button
            key={step}
            type="button"
            variant="outline"
            size="sm"
            className={cn("min-w-0 gap-0.5 overflow-hidden px-0 text-xs font-bold", cls)}
            aria-label={`Aggiungi ${step} ${unitLabel} alla quantità da acquistare di ${name}`}
            disabled={editLocked || lockPending}
            onClick={() => onQuickAdd(step)}
          >
            +{step}
            {unitLabel ? <span className="font-semibold dense:md:hidden">{unitLabel}</span> : null}
          </Button>
        ))}
      </div>
    ) : null;

  // «Totale inventario»: somma delle card contate del prodotto, mai una conversione inventata.
  // Andrea 24/11: un solo numero = ultimo inventario + entrate − uscite (giacenza DB), altrimenti il conteggio.
  const inventoryTotalText = stock?.stock !== null && stock?.stock !== undefined
    ? `${qty(stock.stock)} ${stock.stockUnit ?? unit}`
    : stock?.total !== null && stock?.total !== undefined
    ? `${qty(stock.total)} ${stock.totalUnit ?? unit}`
    : stock?.totalReason === "um_diverse"
      ? "U.M. diverse"
      : "—";
  const lockNote = locked && extra?.lockedAt ? (
    <p className="flex items-center gap-1 text-[10px] font-semibold text-foreground">
      <Lock className="size-3" aria-hidden="true" /> Confermata {dateTimeShort(extra.lockedAt)}
    </p>
  ) : null;
  const memoryLine = memoryNote ? (
    <p className="text-[10px] italic leading-tight text-muted-foreground">{memoryNote}</p>
  ) : null;

  const recheckNote = recheck ? (
    <p className="flex items-center gap-1 text-[10px] font-semibold text-warning-foreground">
      <TriangleAlert className="size-3 shrink-0" aria-hidden="true" />
      Inventario cambiato: prima {extra?.inventoryPreviousQuantity !== null && extra?.inventoryPreviousQuantity !== undefined ? qty(extra.inventoryPreviousQuantity) : "—"}
      {stock?.lastQuantity !== null && stock?.lastQuantity !== undefined ? `, ora ${qty(stock.lastQuantity)} ${stock.lastUnit ?? unit}` : ""}
    </p>
  ) : null;

  const totals =
    suppliers.length && target !== null ? (
      <p
        className={cn(
          "text-[11px] font-semibold leading-tight",
          gap !== null && gap < 0 && "text-destructive",
          gap === 0 && "text-success",
        )}
      >
        {otherUnit
          ? `Da acquistare ${qty(target)} ${decidedCode}`
          : `Assegnato ${qty(assigned)} / ${qty(target)} ${unit}`}
        {otherUnit ? "" : gap === null || gap === 0 ? " · completo" : gap > 0 ? "" : ` · Eccedenza +${qty(-gap)} ${unit}`}
      </p>
    ) : null;

  // Destinazione proposta dal database (stella, memoria o unico idoneo) ancora senza quote: la card si chiude lo stesso.
  const proposalQuery = useQuery({
    queryKey: ["shopping-card-supplier-proposal", companyId, row.item_id],
    enabled:
      !pending && editable && show.suppliers && !excluded && suppliers.length === 0 && Boolean(companyId) && Boolean(row.item_id),
    staleTime: 60_000,
    queryFn: async () => {
      const [bundle, preference, directQuota] = await Promise.all([
        readCardBundle(`${companyId}:${row.item_id}`),
        readCardPreference(`${companyId}:${row.product_id}`),
        readCardDirectQuota(row.item_id),
      ]);
      // Quota di «Acquisto diretto» già salvata: la sezione non propone nessuno, la card resta aperta.
      if (!bundle || !preference || directQuota) return { names: [] as string[], reason: null as string | null };
      const pool = pickFromCardReads(bundle.overview, bundle.b2b_options, bundle.supplier_units);
      const deselected = new Set([...(extra?.deselectedLinks ?? []), ...deselectedFor(row.item_id)]);
      const choice = chooseListDestinations({
        suppliers: pool,
        deselected,
        memory: memory ?? null,
        manualStarAt: preference.manualStarAt,
        inventoryStarLinks: preference.stars,
        directStarred: preference.directStar,
      });
      const proposal = proposedSupplierNames(pool, choice, deselected);
      // Stella su «Acquisto diretto»: resta nella sezione già aperta, come prima.
      return { names: proposal.names.slice(0, choice.linkIds.length), reason: proposal.reason };
    },
  });
  const supplierBrief = supplierBriefText([
    ...suppliers.map((s) => ({ name: s.name, quantity: s.purchaseQuantity, unitCode: s.purchaseUnitCode, note: "senza quantità" })),
    ...(proposalQuery.data?.names ?? []).map((name) => ({ name, quantity: null, note: "proposto" })),
  ]);
  // Fornitori già organizzati o solo proposti: chiusi per default, si aprono con un tocco per cambiare qualcosa.
  const suppliersCollapsed = supplierBrief !== "" && !suppliersOpen;
  const splitSummary = suppliersCollapsed ? (
    <button
      type="button"
      onClick={() => setSuppliersOpen(true)}
      className="flex w-full items-center justify-between gap-2 rounded-sm border border-border bg-muted/40 px-2 py-1 text-left text-xs"
      aria-expanded={false}
    >
      <span className="min-w-0 truncate">{supplierBrief}</span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
    </button>
  ) : (
    <div className="space-y-1">
      {supplierBrief !== "" ? (
        <button type="button" onClick={() => setSuppliersOpen(false)} aria-expanded
          className="flex w-full items-center justify-end gap-1 text-[11px] text-muted-foreground">
          Chiudi fornitori <ChevronUp className="h-3.5 w-3.5" aria-hidden />
        </button>
      ) : null}
      {proposalQuery.data?.reason ? (
        <p role="status" className="rounded-sm border border-warning bg-warning/10 px-2 py-1 text-xs font-medium">
          Senza fornitore: {proposalQuery.data.reason}. Usa «+ Aggiungi fornitore» o «Acquisto diretto» qui sotto.
        </p>
      ) : null}
    <CardSuppliers
      companyId={companyId}
      row={row}
      pending={pending}
      editable={editable}
      assignments={suppliers}
      show={ALL_VISIBLE}
      target={confirmedQuantityForSupplier(target, extra?.lockedAt ?? null)}
      decidedUnitId={otherUnit ? (extra?.decidedUnitId ?? null) : null}
      decidedCode={decidedCode}
      lockedAt={extra?.lockedAt ?? null}
      listConfirmed={listConfirmed}
      deselectedLinks={extra?.deselectedLinks ?? []}
      memory={memory}
    />
    </div>
  );

  const orderState =
    sentNote ? (
      <p className="text-[11px] font-semibold text-success">{sentNote}</p>
    ) : extra?.orderState === "ordinato" ? (
      <p className="text-[11px] font-semibold text-success">In ordine</p>
    ) : extra?.orderState === "in_parte" ? (
      <p className="text-[11px] font-semibold text-muted-foreground">In parte in ordine</p>
    ) : null;

  const excludedBlock = <div className="flex items-center justify-between gap-2 text-xs"><span className="font-semibold text-muted-foreground">Non acquistare</span>{editable && onRestore ? <Button size="sm" variant="outline" disabled={lockPending} onClick={onRestore}>Ripristina</Button> : null}</div>;
  if (quantityOnly) return excluded ? excludedBlock : <div className="space-y-1.5">
    <ShoppingQuantityEditor input={quantityBlock} details={unitFixBlock} editable={editable} locked={false} busy={lockPending || saving}
      ready={confirmTarget !== null && confirmTarget >= 0} name={name} onConfirm={onToggleLock} hideConfirm={deferred} />
    {onNonPurchase ? <Button size="sm" variant="ghost" className="h-7 px-1 text-xs" disabled={lockPending || saving} onClick={onNonPurchase}>Non acquistare</Button> : null}
  </div>;

  if (isMobile && !isRow && onToggleMobile) {
    const displayedQuantity = sentOrder ? null : pending ? (pendingQuantity ?? evaluation?.decided_quantity ?? null) : confirmTarget;
    const warning = unitMismatch && proposal ? unitsSoldText(supplierName, proposal.units)
      : unitNotOffered ? "U.M. non più offerta: da verificare"
      : showAssignmentWarning({ status: row.status, decidedQuantity: target, inOrder }) ? "Assegnazione da verificare"
      : row.untranslatable > 0 && !inOrder ? "Ripartizioni senza conversione: da verificare"
      : row.under_minimum > 0 ? "Quantità sotto il minimo del fornitore"
      : gap !== null && gap < 0 ? `Ripartizioni: +${qty(-gap)} ${unit} in eccesso` : null;
    return <ShoppingMobileCard id={row.item_id} name={name} open={mobileOpen} onToggle={onToggleMobile}
      locked={deferred ? false : locked} recheck={recheck} busy={lockPending || saving} look={look}
      header={<div className="flex min-w-0 items-start gap-2">
        {show.photo ? image("size-11") : null}
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold uppercase leading-tight break-words">{name}</p>
          <SupplierRenameNotice companyId={companyId} productId={row.product_id} />
          {show.code || (show.category && extra?.category) ? <p className="truncate text-xs text-muted-foreground">{[show.code ? row.code : null, show.category ? extra?.category : null].filter(Boolean).join(" · ")}</p> : null}
          <div className="mt-0.5">{statusBadge}</div>
          {excluded ? null : orderState}
        </div>
        <div className="shrink-0">{actions}</div>
      </div>}
      warnings={<>
        {warning ? <p role="alert" className="mt-1.5 flex items-start gap-1 rounded-sm bg-warning/15 px-2 py-1 text-xs text-warning-foreground"><TriangleAlert className="mt-0.5 size-3 shrink-0" />{warning}</p> : null}
        {recheck ? <div className="mt-1">{recheckNote}</div> : null}
      </>}
      // Una sola riga: prezzo a sinistra, quantità con U.M. e matita a destra. Un numero è già «da acquistare».
      summary={<span className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          {show.lastCount ? <span className="block text-xs font-normal text-muted-foreground">Totale inventario {inventoryTotalText}</span> : null}
          {show.price ? <span className="block text-xs font-medium text-foreground">Prezzo {rowPrice.data ?? (rowPrice.isLoading ? "…" : "su richiesta")}</span> : null}
        </span>
        {showQuantity ? <span data-card-quantity className="shrink-0 text-base font-bold text-foreground">{excluded ? "Non acquistare" : displayedQuantity === null ? "—" : `${qty(displayedQuantity)} ${decidedCode}`}</span> : null}
      </span>}
      supplier={null}
      suggested={show.suggested && suggested != null && suggested > 0 ? <span>Suggerita {qty(suggested)} {unit}</span> : null}
      extras={<>
        {!mobileOpen && show.quick && showQuantity && !excluded ? quickButtons("h-7 text-[11px]") : null}
        {show.lockDate ? lockNote : null}
        {show.splits && !excluded ? totals : null}
      </>}>
      {excluded ? excludedBlock : showQuantity ? <ShoppingQuantityEditor input={quantityBlock} details={<>{unitFixBlock}{equivalentNote}</>}
        editable={editable} locked={locked} busy={lockPending || saving} ready={confirmTarget !== null && confirmTarget >= 0}
        name={name} onConfirm={onToggleLock} hideConfirm={deferred} quick={show.quick ? quickButtons("h-8 max-md:h-7") : null} /> : null}
      {memoryLine}
      {noteLine}
      {show.suppliers && !excluded ? <div className="space-y-1 border-t border-border pt-1.5 max-md:pt-1 empty:hidden"><div className="hidden">{supplierSectionOpen ? splitSummary : null}</div></div> : null}
    </ShoppingMobileCard>;
  }

  if (isRow) {
    const rowMeta = [
      show.category ? extra?.category ?? "—" : null,
      show.suggested ? `Suggerita ${suggested !== null && suggested !== undefined ? `${qty(suggested)} ${unit}` : "—"}` : null,
      show.lastCount ? `Totale inventario ${inventoryTotalText}` : null,
    ].filter(Boolean);
    const rowExtras = <>
      {show.lockDate ? lockNote : null}
      {show.splits ? memoryLine : null}
      {noteLine}
      {recheckNote}
      {show.splits && !excluded ? totals : null}
      {excluded ? null : orderState}
    </>;
    // Riga lineare: nome + stella + ⋮, poi prezzo, quantità e U.M.; su elenchi larghi tutto su una sola linea.
    return (
      <article id={`item-${row.item_id}`} data-row-layout className={cn("@container min-w-0 rounded-md border-2 border-border bg-card px-2 py-1", locked && "border-primary/60 bg-primary/15", QUANTITY_LOOK_CLASS[look], recheck && "border-warning bg-warning/10")} data-quantity-look={look}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 @min-[600px]:grid-cols-[minmax(0,1fr)_minmax(84px,auto)_minmax(200px,260px)_auto]">
          <div className="flex min-w-0 items-center gap-2">
            {show.photo ? image("size-8") : null}
            <div className="min-w-0">
              <p className="line-clamp-2 break-words font-display text-sm font-bold uppercase leading-tight" title={name}>
                {show.code ? <span className="text-muted-foreground">{row.code} · </span> : null}
                {name}
              </p>
              <SupplierRenameNotice companyId={companyId} productId={row.product_id} />
              {statusBadge ? <div className="mt-0.5">{statusBadge}</div> : null}
              {rowMeta.length ? <p className="truncate text-[11px] leading-tight text-muted-foreground">{rowMeta.join(" · ")}</p> : null}
            </div>
          </div>
          <div className="flex items-center justify-end gap-0.5 @min-[600px]:order-4">{actions}</div>
          <div className="col-span-2 flex min-w-0 items-center gap-2 @min-[600px]:contents">
            <p className={cn("shrink-0 whitespace-nowrap text-xs font-semibold @min-[600px]:order-2 @min-[600px]:text-right", !show.price && "hidden @min-[600px]:block")} aria-label={show.price ? `Prezzo ${name}` : undefined}>
              {show.price ? (rowPrice.data ?? (rowPrice.isLoading ? "…" : <span className="font-normal text-muted-foreground">Su richiesta</span>)) : null}
            </p>
            <div className="min-w-0 flex-1 @min-[600px]:order-3">
              {excluded ? excludedBlock : showQuantity ? <ShoppingQuantityEditor compact input={quantityBlock} details={<>{unitFixBlock}{equivalentNote}</>} editable={editable} locked={locked} busy={lockPending || saving} ready={confirmTarget !== null && confirmTarget >= 0} name={name} onConfirm={onToggleLock} hideConfirm={deferred} quick={show.quick ? quickButtons("h-7") : null} /> : null}
            </div>
          </div>
          <div className="col-span-full min-w-0 space-y-0.5 empty:hidden @min-[600px]:order-5">{rowExtras}</div>
        </div>
      </article>
    );
  }

  // Densità «Compatta»: stessi blocchi e stessi comandi della card normale, disposti su meno righe. Nessun comando in meno.
  if (dense) {
    const info = [
      show.lastCount ? `Totale inventario ${inventoryTotalText}` : null,
      show.suggested ? `Suggerita ${suggested !== null && suggested !== undefined ? `${qty(suggested)} ${unit}` : "—"}` : null,
    ].filter(Boolean);
    return (
      <article id={`item-${row.item_id}`} data-dense-card className={cn("@container flex min-w-0 flex-col gap-1 rounded-md border-2 border-border bg-card p-1.5", locked && "border-primary/60 bg-primary/15", QUANTITY_LOOK_CLASS[look], recheck && "border-warning bg-warning/10")} data-quantity-look={look}>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1.5">
          {show.photo ? image("size-10") : <span />}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <p className="line-clamp-2 font-display text-sm font-bold uppercase leading-tight" title={name}>{name}</p>
              {statusBadge}
            </div>
            <SupplierRenameNotice companyId={companyId} productId={row.product_id} />
            {show.code || (show.category && extra?.category) ? (
              <p className="truncate text-[11px] leading-tight text-muted-foreground">
                {[show.code ? `Cod. ${row.code}` : null, show.category ? extra?.category : null].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center">{actions}</div>
        </div>
        {info.length || show.price ? (
          <p className="text-[11px] leading-tight text-muted-foreground">
            {info.join(" · ")}
            {show.price ? <span className="font-medium text-foreground">{info.length ? " · " : ""}Prezzo {rowPrice.data ?? (rowPrice.isLoading ? "…" : "su richiesta")}</span> : null}
          </p>
        ) : null}
        {excluded ? excludedBlock : showQuantity ? <ShoppingQuantityEditor input={quantityBlock} details={<>{unitFixBlock}{equivalentNote}</>}
          editable={editable} locked={locked} busy={lockPending || saving}
          ready={confirmTarget !== null && confirmTarget >= 0} name={name} onConfirm={onToggleLock} hideConfirm={deferred}
          quick={show.quick ? quickButtons("h-8") : null} /> : null}
        {show.lockDate ? lockNote : null}
        {memoryLine}
        {noteLine}
        {recheckNote}
        {excluded ? null : orderState}
      </article>
    );
  }

  const anyStat = show.lastCount || show.stock || show.suggested;
  return (
    <article id={`item-${row.item_id}`} className={cn("@container flex min-w-0 flex-col gap-1.5 rounded-md border-2 border-border bg-card p-2 @max-[260px]:p-1.5", locked && "border-primary/60 bg-primary/15", QUANTITY_LOOK_CLASS[look], recheck && "border-warning bg-warning/10")} data-quantity-look={look}>
      <div className={cn("grid items-start gap-2 @max-[260px]:gap-1.5", show.photo ? "grid-cols-[44px_minmax(0,1fr)] @max-[260px]:grid-cols-[32px_minmax(0,1fr)]" : "grid-cols-1")}>
        {show.photo ? image("size-11 @max-[260px]:size-8") : null}
        <div className="min-w-0">
          <p className="line-clamp-2 font-display text-sm font-bold uppercase leading-tight @max-[260px]:text-xs" title={name}>
            {name}
          </p>
          <SupplierRenameNotice companyId={companyId} productId={row.product_id} />
          {show.code || (show.category && extra?.category) ? (
            <p className="truncate text-[11px] leading-tight text-muted-foreground @max-[260px]:text-[10px]">
              {[show.code ? `Cod. ${row.code}` : null, show.category ? extra?.category : null].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1">
        {statusBadge ?? <span />}
        <div className="flex items-center">{actions}</div>
      </div>

      {anyStat ? (
        <dl className="grid grid-flow-col auto-cols-fr gap-1 rounded-sm bg-muted/40 px-1.5 py-1 text-[10px] leading-tight">
          {show.lastCount ? (
            <div className="min-w-0">
              <dt className="truncate text-muted-foreground">Totale inventario</dt>
              <dd className="truncate font-semibold">{inventoryTotalText}</dd>
            </div>
          ) : null}
          {(false as boolean) && show.stock ? (
            <div className="min-w-0">
              <dt className="truncate text-muted-foreground">Giacenza</dt>
              <dd className="truncate font-semibold">{stock?.stock !== null && stock?.stock !== undefined ? `${qty(stock.stock)} ${stock.stockUnit ?? unit}` : "—"}</dd>
            </div>
          ) : null}
          {show.suggested ? (
            <div className="min-w-0">
              <dt className="truncate text-muted-foreground">Suggerita</dt>
              <dd className="truncate font-semibold">{suggested !== null && suggested !== undefined ? `${qty(suggested)} ${unit}` : "—"}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {show.price ? <p className="text-xs font-medium">Prezzo {rowPrice.data ?? (rowPrice.isLoading ? "…" : "su richiesta")}</p> : null}
      {showQuantity || show.quick || (show.lockDate && lockNote) ? (
        <div className="space-y-1">
          {excluded ? excludedBlock : showQuantity ? <ShoppingQuantityEditor input={quantityBlock} details={<>{unitFixBlock}{equivalentNote}</>}
            editable={editable} locked={locked} busy={lockPending || saving}
            ready={confirmTarget !== null && confirmTarget >= 0} name={name} onConfirm={onToggleLock} hideConfirm={deferred}
            quick={show.quick ? quickButtons("h-8 @max-[260px]:h-7 @max-[260px]:text-[11px]") : null} /> : null}
            {show.lockDate ? lockNote : null}
            {memoryLine}
            {noteLine}
            {recheckNote}
        </div>
      ) : null}
      {excluded ? null : orderState}

      {show.suppliers && !excluded ? (
        <div className="hidden space-y-1 border-t border-border pt-1.5">
          <button type="button" onClick={() => setSupplierSectionOpen((o) => !o)} aria-expanded={supplierSectionOpen}
            className="flex w-full items-center gap-1 text-left">
            <span className="text-[10px] font-semibold uppercase text-muted-foreground">Fornitori</span>
            <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", supplierSectionOpen && "rotate-90")} aria-hidden="true" />
            {supplierSectionOpen ? null : <span className="min-w-0 truncate text-[11px] text-muted-foreground">{supplierBrief || "nessun fornitore"}</span>}
          </button>
          {supplierSectionOpen ? (<>
          {splitSummary}
          {show.splits ? totals : null}
          {orderState}
          </>) : null}
        </div>
      ) : null}
    </article>
  );
}
