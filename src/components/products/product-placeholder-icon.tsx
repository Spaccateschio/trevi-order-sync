import { Apple, Carrot, Leaf, Milk, Package, Wine, type LucideIcon } from "lucide-react";

import { placeholderKind, type PlaceholderKind } from "@/lib/product-placeholder";
import { cn } from "@/lib/utils";

const ICONS: Record<PlaceholderKind, LucideIcon> = { frutta: Apple, verdura: Carrot, erbe: Leaf, latticini: Milk, bevande: Wine, altro: Package };

/** Icona neutra per categoria al posto della foto mancante (sola presentazione). */
export function ProductPlaceholderIcon({ category, className }: { category: string | null | undefined; className?: string }) {
  const Icon = ICONS[placeholderKind(category)];
  return <Icon className={cn("size-4 text-muted-foreground", className)} aria-hidden="true" />;
}
