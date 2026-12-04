import { useQuery } from "@tanstack/react-query";

import { readCardB2BPrice, readCardBundle, readCardDaneaCost } from "@/lib/shopping-card-reads";

type Overview = { link_id: string; is_active: boolean | null; is_preferred: boolean | null };
type Option = { link_id: string; is_b2b: boolean | null; purchasable: boolean | null; source_product_id: string | null; seller_company_id: string | null; price_unit_code: string | null };

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

/** Testo breve del prezzo per le righe: «1,20 €/kg». */
export const shortPrice = (net: number, unit: string | null) => `${euro.format(net)}${unit ? `/${unit}` : ""}`;

/** Fornitore di cui mostrare il prezzo: quello con quota, altrimenti la stella, altrimenti l'unico collegato. */
export function priceLinkId(assigned: string[], links: { id: string; preferred: boolean }[]): string | null {
  const active = new Set(links.map((l) => l.id));
  const used = assigned.find((id) => active.has(id));
  if (used) return used;
  const starred = links.filter((l) => l.preferred);
  if (starred.length === 1) return starred[0]!.id;
  return links.length === 1 ? links[0]!.id : null;
}

/**
 * Prezzo indicativo della riga in Lista: stessa regola della finestra Fornitori (B2B = listino del venditore,
 * altrimenti costo Danea), letto dalle stesse letture raggruppate. Sola presentazione.
 */
export function useRowPrice({ companyId, itemId, productId, assignedLinkIds, enabled }: {
  companyId: string; itemId: string | null; productId: string; assignedLinkIds: string[]; enabled: boolean;
}) {
  return useQuery({
    queryKey: ["shopping-row-price", companyId, itemId, productId, assignedLinkIds.join(",")],
    enabled: enabled && Boolean(companyId) && Boolean(productId),
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<string | null> => {
      const bundle = itemId ? await readCardBundle(`${companyId}:${itemId}`) : undefined;
      const links = ((bundle?.overview ?? []) as Overview[]).filter((l) => l.is_active).map((l) => ({ id: l.link_id, preferred: Boolean(l.is_preferred) }));
      const linkId = priceLinkId(assignedLinkIds, links);
      const option = linkId ? ((bundle?.b2b_options ?? []) as Option[]).find((o) => o.link_id === linkId) : undefined;
      if (option?.is_b2b) {
        if (!option.purchasable || !option.source_product_id || !option.seller_company_id) return null;
        const price = await readCardB2BPrice(option.seller_company_id, option.source_product_id);
        const value = price?.net ?? price?.gross ?? null;
        return value === null ? null : shortPrice(value, option.price_unit_code);
      }
      const cost = await readCardDaneaCost(productId);
      return cost?.net != null ? shortPrice(Number(cost.net), cost.unit) : null;
    },
  });
}
