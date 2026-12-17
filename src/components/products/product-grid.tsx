import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnOrderState,
  type ColumnSizingState,
  type ColumnSizingInfoState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, GripVertical, ImageOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { SupplierUnitsCell } from "@/components/products/supplier-units-cell";
import { Checkbox } from "@/components/ui/checkbox";
import { columnLabel, formatGridValue, PRODUCT_COLUMNS, type ProductRow } from "@/lib/product-grid";
import { cn } from "@/lib/utils";

function ProductGridImage({ product, url, onOpenImage }: { product: ProductRow; url: string | undefined; onOpenImage: ((product: ProductRow) => void) | null }) {
  const content = url ? <img src={url} alt="" loading="lazy" className="mx-auto h-7 w-10 object-contain" /> : <ImageOff className="mx-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />;
  if (!onOpenImage) return content;
  const name = product.description ?? product.code;
  return <button type="button" aria-label={`${url ? "Cambia" : "Scegli"} immagine per ${name}`} onClick={() => onOpenImage(product)} className="mx-auto flex h-8 w-12 cursor-pointer items-center justify-center rounded hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">{content}</button>;
}

export function ProductGrid({
  products,
  archives,
  isAdmin,
  allowedColumnIds,
  selectedIds,
  activeProductId,
  keyboardNavigation,
  onNavigate,
  visibility,
  order,
  sizing,
  sorting,
  onSelectionChange,
  onVisibilityChange,
  onOrderChange,
  onSizingChange,
  onSortingChange,
  onOpen,
  onOpenImage,
  imageUrls,
  listName,
}: {
  products: ProductRow[];
  archives: Map<string, string>;
  isAdmin: boolean;
  /** Colonne ammesse dalle capacità dell'azienda (il ruolo si applica in aggiunta). */
  allowedColumnIds?: Set<string>;
  selectedIds: Set<string>;
  activeProductId: string | null;
  keyboardNavigation: boolean;
  onNavigate: (direction: -1 | 1) => void;
  visibility: VisibilityState;
  order: ColumnOrderState;
  sizing: ColumnSizingState;
  sorting: SortingState;
  onSelectionChange: (ids: Set<string>) => void;
  onVisibilityChange: (state: VisibilityState) => void;
  onOrderChange: (state: ColumnOrderState) => void;
  onSizingChange: (state: ColumnSizingState) => void;
  onSortingChange: (state: SortingState) => void;
  onOpen: (product: ProductRow) => void;
  onOpenImage: ((product: ProductRow) => void) | null;
  imageUrls: Map<string, string>;
  listName?: (number: number) => string;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const activeRowRef = useRef<HTMLTableRowElement>(null);
  const previousVisibility = useRef(visibility);
  useEffect(() => {
    const previous = previousVisibility.current;
    previousVisibility.current = visibility;
    const grid = gridRef.current;
    if (!grid) return;
    const added = Object.keys(visibility).find(id => previous[id] === false && visibility[id] !== false);
    if (!added) return;
    const header = Array.from(grid.querySelectorAll<HTMLElement>("th[data-column-id]")).find(element => element.dataset["columnId"] === added);
    if (!header) return;
    const bounds = grid.getBoundingClientRect();
    const column = header.getBoundingClientRect();
    if (column.right > bounds.right) grid.scrollLeft += column.right - bounds.right;
    else if (column.left < bounds.left) grid.scrollLeft -= bounds.left - column.left;
  }, [visibility]);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const scrollColumns = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || event.deltaX !== 0 || !event.deltaY) return;
      const onHeader = event.target instanceof Element && Boolean(event.target.closest("thead"));
      if (!event.shiftKey && !onHeader) return;
      const delta = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? grid.clientWidth : 1);
      const next = Math.max(0, Math.min(grid.scrollWidth - grid.clientWidth, grid.scrollLeft + delta));
      if (next === grid.scrollLeft) return;
      event.preventDefault();
      grid.scrollLeft = next;
    };
    grid.addEventListener("wheel", scrollColumns, { passive: false });
    return () => grid.removeEventListener("wheel", scrollColumns);
  }, []);
  useEffect(() => {
    if (!keyboardNavigation || !activeProductId) return;
    const grid = gridRef.current;
    const row = activeRowRef.current;
    if (!grid || !row) return;
    const focused = document.activeElement;
    if (focused === grid || (focused instanceof HTMLElement && focused.tagName === "TR" && grid.contains(focused))) row.focus({ preventScroll: true });
    const gridBounds = grid.getBoundingClientRect();
    const rowBounds = row.getBoundingClientRect();
    const headerHeight = grid.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const top = gridBounds.top + headerHeight;
    if (rowBounds.top < top) grid.scrollTop -= top - rowBounds.top;
    else if (rowBounds.bottom > gridBounds.bottom) grid.scrollTop += rowBounds.bottom - gridBounds.bottom;
  }, [activeProductId, keyboardNavigation, products]);
  const [sizingInfo, setSizingInfo] = useState<ColumnSizingInfoState>({
    startOffset: null,
    startSize: null,
    deltaOffset: null,
    deltaPercentage: null,
    isResizingColumn: false,
    columnSizingStart: [],
  });
  const columns = useMemo<ColumnDef<ProductRow>[]>(() => [
    {
      id: "select",
      size: 40,
      minSize: 40,
      enableSorting: false,
      enableResizing: false,
      header: () => {
        const pageIds = products.map((product) => product.id);
        const selectedOnPage = pageIds.filter((id) => selectedIds.has(id)).length;
        return (
          <Checkbox
            checked={selectedOnPage === pageIds.length && pageIds.length > 0 ? true : selectedOnPage > 0 ? "indeterminate" : false}
            onCheckedChange={(value) => {
              const next = new Set(selectedIds);
              for (const id of pageIds) value === true ? next.add(id) : next.delete(id);
              onSelectionChange(next);
            }}
            aria-label="Seleziona la pagina corrente"
          />
        );
      },
      cell: ({ row }) => (
        <Checkbox
          checked={selectedIds.has(row.original.id)}
          onCheckedChange={(value) => {
            const next = new Set(selectedIds);
            if (value === true) next.add(row.original.id); else next.delete(row.original.id);
            onSelectionChange(next);
          }}
          onClick={(event) => event.stopPropagation()}
          aria-label={`Seleziona ${row.original.code}`}
        />
      ),
    },
    ...PRODUCT_COLUMNS.filter((item) => (isAdmin || !item.adminOnly) && (!allowedColumnIds || allowedColumnIds.has(item.id))).map((item): ColumnDef<ProductRow> => ({
      id: item.id,
      accessorFn: (row) => item.value(row, archives),
      header: columnLabel(item, listName),
      size: item.size,
      minSize: item.minSize,
      sortingFn: item.numeric ? "basic" : "alphanumeric",
      cell: (context) => item.id === "image" ? (
        <ProductGridImage product={context.row.original} url={imageUrls.get(context.row.original.id)} onOpenImage={onOpenImage} />
      ) : item.id === "purchase_units" ? (
        <SupplierUnitsCell suppliers={context.row.original.purchase_suppliers ?? []} />
      ) : (
        <span className={cn("block truncate", item.id === "code" && "font-mono text-xs font-semibold", item.numeric && "text-right tabular-nums")}>
          {formatGridValue(item, context.getValue<string | number | null>())}
        </span>
      ),
    })),
  ], [allowedColumnIds, archives, imageUrls, isAdmin, listName, onOpenImage, onSelectionChange, selectedIds]);

  const table = useReactTable({
    data: products,
    columns,
    state: { columnVisibility: visibility, columnOrder: ["select", ...order.filter((id) => id !== "select")], columnSizing: sizing, columnSizingInfo: sizingInfo, sorting },
    columnResizeMode: "onChange",
    enableColumnResizing: true,
    onColumnVisibilityChange: (updater) => onVisibilityChange(typeof updater === "function" ? updater(visibility) : updater),
    onColumnOrderChange: (updater) => onOrderChange((typeof updater === "function" ? updater(order) : updater).filter((id) => id !== "select")),
    onColumnSizingChange: (updater) => onSizingChange(typeof updater === "function" ? updater(sizing) : updater),
    onColumnSizingInfoChange: setSizingInfo,
    onSortingChange: (updater) => onSortingChange(typeof updater === "function" ? updater(sorting) : updater),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualSorting: true,
  });

  function startDrag(event: React.DragEvent, id: string) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  }

  function dropColumn(event: React.DragEvent, targetId: string) {
    event.preventDefault();
    const sourceId = event.dataTransfer.getData("text/plain");
    if (!sourceId || sourceId === targetId || sourceId === "select" || targetId === "select") return;
    const next = [...order];
    const from = next.indexOf(sourceId);
    const to = next.indexOf(targetId);
    if (from < 0 || to < 0) return;
    next.splice(from, 1);
    next.splice(to, 0, sourceId);
    onOrderChange(next);
  }

  return (
    <div ref={gridRef} role="region" aria-label="Elenco prodotti" tabIndex={0} onKeyDown={(event) => {
      const target = event.target;
      const isGridFocus = target instanceof HTMLElement && (target === event.currentTarget || target.tagName === "TR");
      if (isGridFocus && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        event.currentTarget.scrollLeft += event.key === "ArrowRight" ? 160 : -160;
        return;
      }
      if (!keyboardNavigation || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      if (!(target instanceof HTMLElement) || (target !== event.currentTarget && target.tagName !== "TR")) return;
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      onNavigate(event.key === "ArrowDown" ? 1 : -1);
    }} className="hidden h-[calc(100vh-235px)] min-h-[360px] w-full min-w-0 max-w-full touch-auto overflow-auto border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring md:block">
      <table className="table-fixed border-separate border-spacing-0 text-xs" style={{ width: table.getTotalSize(), minWidth: table.getTotalSize() }}>
        <thead className="sticky top-0 z-10 bg-muted">
          {table.getHeaderGroups().map((group) => <tr key={group.id}>
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              return <th key={header.id} data-column-id={header.column.id} style={{ width: header.getSize() }} className="relative h-9 border-b border-r border-border px-2 text-left font-semibold last:border-r-0">
                {header.column.id === "select" ? flexRender(header.column.columnDef.header, header.getContext()) : <button
                  type="button"
                  draggable
                  onDragStart={(event) => startDrag(event, header.column.id)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => dropColumn(event, header.column.id)}
                  onClick={header.column.getToggleSortingHandler()}
                  className="flex h-full w-full min-w-0 items-center gap-1 text-left"
                >
                  <GripVertical className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                  {sorted === "asc" ? <ArrowUp className="ml-auto h-3 w-3 shrink-0" /> : sorted === "desc" ? <ArrowDown className="ml-auto h-3 w-3 shrink-0" /> : <ArrowUpDown className="ml-auto h-3 w-3 shrink-0 text-muted-foreground" />}
                </button>}
                {header.column.getCanResize() ? <div
                  onMouseDown={header.getResizeHandler()}
                  onTouchStart={header.getResizeHandler()}
                  className={cn("absolute inset-y-0 right-0 w-1 cursor-col-resize touch-none bg-transparent hover:bg-accent", header.column.getIsResizing() && "bg-accent")}
                /> : null}
              </th>;
            })}
          </tr>)}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => <tr key={row.original.id}
            ref={row.original.id === activeProductId ? activeRowRef : undefined}
            tabIndex={keyboardNavigation ? row.original.id === activeProductId ? 0 : -1 : undefined}
            aria-current={row.original.id === activeProductId ? "true" : undefined}
            data-product-id={row.original.id}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("button, input, select, textarea, a, [role='checkbox']")) return;
              if (keyboardNavigation) event.currentTarget.focus({ preventScroll: true });
              onOpen(row.original);
            }}
            className={cn("h-8 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              row.original.id === activeProductId ? "bg-accent/30 text-accent-foreground hover:bg-accent/40" : "hover:bg-muted/60",
              row.original.id !== activeProductId && selectedIds.has(row.original.id) && "bg-accent/10")}>
            {row.getVisibleCells().map((cell) => <td key={cell.id} style={{ width: cell.column.getSize(), maxWidth: cell.column.getSize() }} className="border-b border-r border-border px-2 py-1 last:border-r-0">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
          </tr>)}
        </tbody>
      </table>
      {!products.length ? <div className="grid h-48 place-items-center text-sm text-muted-foreground">Nessun prodotto corrisponde ai filtri.</div> : null}
    </div>
  );
}