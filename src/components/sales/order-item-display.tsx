import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const FIELDS = [
  ["name", "Nome prodotto"],
  ["code", "Codice"],
  ["quantity", "Quantità e U.M."],
  ["price", "Prezzo indicativo"],
  ["notes", "Note articolo"],
] as const;

export type OrderItemDisplay = Record<(typeof FIELDS)[number][0], boolean>;

export function useOrderItemDisplay(notes = true) {
  return useState<OrderItemDisplay>({ name: true, code: true, quantity: true, price: true, notes });
}

export function OrderItemDisplayMenu({ value, onChange, withPrice = true }: {
  value: OrderItemDisplay;
  onChange: (value: OrderItemDisplay) => void;
  withPrice?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="min-h-11 shrink-0 gap-2 text-primary">
          <SlidersHorizontal className="size-4" aria-hidden="true" />Cosa vedere
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="motion-reduce:animate-none">
        <DropdownMenuLabel>Articoli dell'ordine</DropdownMenuLabel>
        {FIELDS.filter(([key]) => withPrice || key !== "price").map(([key, label]) => (
          <DropdownMenuCheckboxItem key={key} className="min-h-11" checked={value[key]} onSelect={event => event.preventDefault()} onCheckedChange={checked => onChange({ ...value, [key]: checked === true })}>
            {label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}