import { ImageIcon, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ProductImagePicker } from "./product-image-picker";

export function ProductImageTrigger({ productId, productName, url, editable, proposed = false, className, showLabel = false, onOpen }: {
  productId: string; productName: string; url: string | null | undefined; editable: boolean;
  proposed?: boolean; className?: string; showLabel?: boolean; onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const content = url ? <img src={url} alt="" loading="lazy" className="size-full object-contain" /> : <span className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground"><span className="relative"><ImageIcon className="size-5" />{editable ? <Plus className="absolute -bottom-1 -right-2 size-3 bg-muted" /> : null}</span>{showLabel ? <span className="text-xs">Aggiungi foto</span> : null}</span>;
  const classes = cn("block shrink-0 overflow-hidden rounded-sm border bg-muted p-0", !url || proposed ? "border-dashed border-border" : "border-border", className);
  if (!editable) return <span className={classes}>{content}</span>;
  return <>
    <button type="button" aria-label={url ? `Cambia foto di ${productName}` : "Aggiungi foto"} title={url ? `Cambia foto di ${productName}` : `Aggiungi foto a ${productName}`} onClick={event => { event.stopPropagation(); if (onOpen) onOpen(); else setOpen(true); }} className={cn(classes, "cursor-pointer hover:border-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring")}>{content}</button>
    {onOpen ? null : <ProductImagePicker productId={productId} productName={productName} open={open} onOpenChange={setOpen} />}
  </>;
}
