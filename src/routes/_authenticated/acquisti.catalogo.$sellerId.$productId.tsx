import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ImageOff, Link2, MoreVertical, PackagePlus, ShoppingCart, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { AddToOwnProductsDialog } from "@/components/catalog/add-to-own-products-dialog";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { UnitPicker } from "@/components/catalog/unit-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UnlinkSupplierDialog } from "@/components/shopping/unlink-supplier-dialog";
import { activeCompany, hasRole, isRelationOperational, useIdentity } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import {
  CATALOG_SELECT,
  conversionLabel,
  fetchAssignedPrices,
  fetchUnitPreferences,
  priceUnitCode,
  resolveSaleUnit,
  saveUnitPreference,
  sortedSaleUnits,
  type CatalogProductRow,
} from "@/lib/catalog";
import {
  favoriteToggleMessage,
  invalidateAfterFavoriteChange,
  toggleCatalogFavorite,
} from "@/lib/catalog-favorites";

import { getCatalogImageUrls } from "@/lib/catalog.functions";
import { hasAssignedCatalogImage } from "@/lib/catalog-image";
import { euro } from "@/lib/product-grid";

export const Route = createFileRoute("/_authenticated/acquisti/catalogo/$sellerId/$productId")({
  head: () => ({
    meta: [
      { title: "Prodotto del fornitore — Trevi Fruit" },
      {
        name: "description",
        content:
          "Scheda prodotto del catalogo di un fornitore collegato: foto, descrizione, unità di misura e prezzo assegnato.",
      },
      { property: "og:title", content: "Prodotto del fornitore — Trevi Fruit" },
      {
        property: "og:description",
        content: "Scheda prodotto del catalogo di un fornitore collegato.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CatalogProductPage,
});

function CatalogProductPage() {
  const { sellerId, productId } = Route.useParams();
  const { data: identity } = useIdentity();
  const queryClient = useQueryClient();
  const company = activeCompany(identity);
  const buyerId = company?.companyId ?? null;
  const signImages = useServerFn(getCatalogImageUrls);
  const isAdmin = hasRole(identity, "amministratore");
  const [addOpen, setAddOpen] = useState(false);
  const [unlinkId, setUnlinkId] = useState<string | null>(null);

  const relation = (identity?.relations ?? []).find(
    (r) => r.buyerCompanyId === buyerId && r.sellerCompanyId === sellerId,
  );
  const operational = relation ? isRelationOperational(relation) : false;

  const productQuery = useQuery({
    queryKey: ["catalogo-prodotto", sellerId, productId],
    enabled: operational,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select(CATALOG_SELECT)
        .eq("company_id", sellerId)
        .eq("publish_status", "pubblicato")
        .eq("b2b_visible", true)
        .eq("id", productId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as CatalogProductRow | null) ?? null;
    },
  });

  const priceQuery = useQuery({
    queryKey: ["catalogo-prezzo", sellerId, productId],
    enabled: operational && Boolean(productQuery.data),
    queryFn: () => fetchAssignedPrices(sellerId, [productId]),
  });

  const unitsQuery = useQuery({
    queryKey: ["catalogo-um-preferita", buyerId, sellerId, productId],
    enabled: operational && Boolean(buyerId),
    queryFn: () => fetchUnitPreferences(buyerId!, sellerId),
  });

  const chooseUnit = useMutation({
    mutationFn: async (productSaleUnitId: string) => {
      if (!buyerId) throw new Error("Azienda non disponibile");
      await saveUnitPreference({
        buyerCompanyId: buyerId,
        sellerCompanyId: sellerId,
        productId,
        productSaleUnitId,
        userId: identity?.userId ?? null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["catalogo-um-preferita", buyerId] });
      void queryClient.invalidateQueries({ queryKey: ["catalogo-um-preferite", buyerId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const imageQuery = useQuery({
    queryKey: ["catalogo-immagine", sellerId, productId],
    enabled: operational && hasAssignedCatalogImage(productQuery.data),
    queryFn: async () => {
      const result = await signImages({
        data: { sellerCompanyId: sellerId, productIds: [productId], thumbnail: false },
      });
      return result[0]?.url ?? null;
    },
  });

  const favoriteQuery = useQuery({
    queryKey: ["catalogo-preferito", buyerId, productId],
    enabled: operational && Boolean(buyerId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buyer_product_favorites")
        .select("id")
        .eq("buyer_company_id", buyerId!)
        .eq("product_id", productId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data);
    },
  });

  // Solo lettura: esiste un collegamento attivo di un nostro prodotto a questo articolo?
  const linkQuery = useQuery({
    queryKey: ["catalogo-preferito", buyerId, productId, "collegato"],
    enabled: operational && Boolean(buyerId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_supplier_links")
        .select("id, products!product_supplier_links_product_id_fkey(code, description)")
        .eq("company_id", buyerId!)
        .eq("b2b_item_id", productId)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const own = (data as unknown as { products: { code: string; description: string | null } | null }).products;
      return { linkId: data.id as string, code: own?.code ?? "", description: own?.description ?? null };
    },
  });

  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (!buyerId) throw new Error("Azienda non disponibile");
      return toggleCatalogFavorite({
        buyerCompanyId: buyerId,
        sellerCompanyId: sellerId,
        productId,
        userId: identity?.userId ?? null,
        isFavorite: Boolean(favoriteQuery.data),
      });
    },
    onSuccess: (result) => {
      toast.success(favoriteToggleMessage(result));
      invalidateAfterFavoriteChange(queryClient, buyerId);
    },
    onError: (error: Error) => toast.error(error.message),
  });


  if (!operational) {
    return (
      <AppShell title="Prodotto" description="Questo catalogo non è disponibile.">
        <Button asChild size="sm">
          <Link to="/collegamenti">Vai a Collegamenti</Link>
        </Button>
      </AppShell>
    );
  }

  const product = productQuery.data;
  const price = priceQuery.data?.get(productId) ?? null;
  const units = product ? sortedSaleUnits(product) : [];
  const selectedUnit = product
    ? resolveSaleUnit(product, unitsQuery.data?.get(productId))
    : null;

  return (
    <AppShell
      title={product?.description ?? product?.code ?? "Prodotto"}
      description={relation?.sellerCompanyName ?? "Catalogo del fornitore"}
      actions={
        <Button asChild variant="outline" size="sm">
          <Link to="/acquisti/catalogo/$sellerId" params={{ sellerId }}>
            Torna al catalogo
          </Link>
        </Button>
      }
    >
      {productQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Caricamento…</p>
      ) : !product ? (
        <p className="text-sm text-muted-foreground">
          Prodotto non disponibile: il fornitore potrebbe averlo nascosto dalla vetrina.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_1fr]">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {imageQuery.data ? (
              <img src={imageQuery.data} alt={product.description ?? product.code} className="w-full object-cover" />
            ) : (
              <div className="grid aspect-square place-items-center bg-muted">
                <ImageOff className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {product.code}
              </Badge>
              {product.category ? <Badge variant="secondary">{product.category}</Badge> : null}
              {product.commercial_availability === "on_order" ? <Badge variant="secondary">Su ordinazione</Badge> : null}
              {product.commercial_availability === "temporarily_unavailable" ? (
                <Badge variant="outline">Temporaneamente non disponibile · non ordinabile</Badge>
              ) : null}
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs uppercase text-muted-foreground">Prezzo</p>
              {price === null ? (
                <p className="text-sm">Prezzo di vendita non inserito</p>
              ) : (
                <p className="text-2xl font-semibold tabular-nums">
                  {euro(price)}
                  {priceUnitCode(product) ? (
                    <span className="text-base font-medium">/{priceUnitCode(product)}</span>
                  ) : null}
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Il prezzo resta riferito a questa U.M. qualunque sia il formato ordinato. Peso e
                totale definitivi sono determinati alla preparazione.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs uppercase text-muted-foreground">Unità di misura</p>
              <div className="mt-2 max-w-52">
                <UnitPicker
                  units={units}
                  value={selectedUnit?.id ?? null}
                  fallbackLabel={product.danea_um}
                  onChange={(unitId) => chooseUnit.mutate(unitId)}
                />
              </div>
              {units.length ? (
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {units.map((unit, index) => {
                    const conversion = conversionLabel(unit, product.danea_um);
                    return (
                      <li key={unit.id ?? index}>
                        <span className="font-medium text-foreground">
                          {unit.units_of_measure?.code ?? "—"}
                        </span>
                        {unit.units_of_measure?.description
                          ? ` · ${unit.units_of_measure.description}`
                          : ""}
                        {unit.is_default ? " · predefinita del fornitore" : ""}
                        {conversion ? ` · ${conversion}` : ""}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>


            {product.customer_note?.trim() ? (
              <div className="rounded-xl border border-border bg-card p-4 text-sm">
                <p className="text-xs uppercase text-muted-foreground">Nota del fornitore</p>
                <p className="mt-1 break-words">{product.customer_note.trim()}</p>
              </div>
            ) : null}

            {product.description_html || product.notes ? (
              <div className="rounded-xl border border-border bg-card p-4 text-sm">
                <p className="text-xs uppercase text-muted-foreground">Descrizione</p>
                <p className="mt-1 whitespace-pre-line">
                  {product.description_html ?? product.notes}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <FavoriteButton
                active={Boolean(favoriteQuery.data)}
                size="default"
                label={favoriteQuery.data ? "Nei preferiti" : "Preferito"}
                onToggle={() => toggleFavorite.mutate()}
              />
              {linkQuery.data ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium">
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Collegato a {linkQuery.data.code}
                  {linkQuery.data.description ? ` · ${linkQuery.data.description}` : ""}
                  {isAdmin && buyerId ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" size="sm" variant="ghost" className="h-6 w-6 px-0" aria-label="Azioni collegamento">
                          <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem className="text-destructive" onSelect={() => setUnlinkId(linkQuery.data?.linkId ?? null)}>
                          <X aria-hidden="true" /> Scollega dal prodotto
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </span>
              ) : null}
              {favoriteQuery.data && linkQuery.data === null ? (
                <span className="rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium">
                  Collegamento da completare
                </span>
              ) : null}
              {isAdmin ? (
                <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
                  <PackagePlus className="h-4 w-4" aria-hidden="true" />
                  Aggiungi ai miei prodotti
                </Button>
              ) : null}
              <Button variant="outline" size="sm" disabled title="Disponibile a breve">
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                Aggiungi alla lista della spesa · a breve
              </Button>
            </div>

            <div>
              <AddToOwnProductsDialog
                open={addOpen}
                onOpenChange={setAddOpen}
                buyerCompanyId={buyerId}
                sellerCompanyId={sellerId}
                sellerProduct={{ id: productId, code: product.code, description: product.description }}
                userId={identity?.userId ?? null}
              />
              {buyerId ? (
                <UnlinkSupplierDialog
                  companyId={buyerId}
                  linkId={unlinkId}
                  supplierName={relation?.sellerCompanyName ?? "Il fornitore"}
                  mode="b2b"
                  onClose={() => setUnlinkId(null)}
                  onDone={async () => {
                    await queryClient.invalidateQueries({ queryKey: ["catalogo-preferito", buyerId] });
                  }}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
