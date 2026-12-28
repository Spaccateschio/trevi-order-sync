import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Delete, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { searchPreparationCatalog } from "@/lib/preparation.functions";
import {
  parsePreparationQuantity,
  preparationAddUnits,
  preparationKeypad,
  type PreparationCatalogItem,
  type PreparationKey,
} from "@/lib/preparation";

const KEYS: PreparationKey[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "back"];

/** Aggiunta di un articolo del catalogo del fornitore: non tocca gli articoli ordinati dal cliente. */
export function PreparationAddItemDialog({
  orderId,
  units,
  busy,
  onClose,
  onAdd,
}: {
  orderId: string;
  units: string[];
  busy: boolean;
  onClose: () => void;
  onAdd: (productId: string, quantity: number, unitCode: string) => void;
}) {
  const search = useServerFn(searchPreparationCatalog);
  const [text, setText] = useState("");
  const [product, setProduct] = useState<PreparationCatalogItem | null>(null);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const term = text.trim();
  const results = useQuery({
    queryKey: ["preparation-catalog", orderId, term],
    queryFn: () => search({ data: { orderId, query: term } }),
    staleTime: 30000,
  });
  const amount = parsePreparationQuantity(quantity);
  const valid = amount !== null && Number.isFinite(amount) && amount > 0 && Boolean(unit.trim());
  const unitChoices = preparationAddUnits(product?.unit, units);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto border-2 border-primary text-foreground max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none"
        onKeyDown={(event) => {
          if (!product || event.target instanceof HTMLInputElement) return;
          if (/^[0-9]$/.test(event.key))
            setQuantity((v) => preparationKeypad(v, event.key as PreparationKey));
          else if (event.key === "," || event.key === ".")
            setQuantity((v) => preparationKeypad(v, ","));
          else if (event.key === "Backspace") setQuantity((v) => preparationKeypad(v, "back"));
          else return;
          event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Aggiungi articolo</DialogTitle>
          <DialogDescription className="text-foreground">
            {product
              ? "Scrivi quantità e unità. Gli articoli ordinati dal cliente non cambiano."
              : "Cerca nel tuo catalogo per nome o codice."}
          </DialogDescription>
        </DialogHeader>
        {!product ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                autoFocus
                aria-label="Cerca nel catalogo"
                placeholder="Nome o codice"
                className="pl-9"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            {results.isPending ? (
              <p role="status" className="py-3 text-sm">
                Ricerca…
              </p>
            ) : results.isError ? (
              <p role="alert" className="py-3 text-sm text-destructive">
                {results.error.message}
              </p>
            ) : results.data.length === 0 ? (
              <p className="py-3 text-sm">Nessun prodotto trovato nel catalogo.</p>
            ) : (
              <ul className="divide-y divide-border" aria-label="Prodotti del catalogo">
                {results.data.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5 text-left hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      onClick={() => {
                        setProduct(item);
                        setUnit(item.unit ?? "");
                        setQuantity("");
                      }}
                    >
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold">
                          {item.name ?? "Prodotto"}
                        </span>
                        <span className="block text-xs">{item.code ?? "Senza codice"}</span>
                      </span>
                      <span className="shrink-0 text-xs font-medium">{item.unit ?? "—"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setProduct(null)}>
              <ArrowLeft className="size-4" />
              Cambia prodotto
            </Button>
            <p className="break-words font-semibold">{product.name ?? "Prodotto"}</p>
            <div role="group" aria-label="Unità di misura" className="flex flex-wrap gap-1">
              {unitChoices.map((code) => (
                <Button
                  key={code}
                  size="sm"
                  variant={unit === code ? "default" : "outline"}
                  aria-pressed={unit === code}
                  onClick={() => setUnit(code)}
                >
                  {code}
                </Button>
              ))}
            </div>
            {!unitChoices.length && (
              <Input
                aria-label="Unità di misura scritta"
                placeholder="Scrivi l'unità"
                maxLength={20}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            )}
            <div className="rounded-md border-2 border-primary bg-primary/5 px-3 py-2">
              <span className="block text-xs">Quantità da dare ({unit || "—"})</span>
              <span data-testid="prep-add-quantity" className="block text-3xl font-semibold">
                {quantity || "0"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Tastierino">
              {KEYS.map((key) => (
                <Button
                  key={key}
                  variant="outline"
                  className="h-11 text-xl font-semibold"
                  aria-label={key === "back" ? "Cancella" : key === "," ? "Virgola" : key}
                  onClick={() => setQuantity((v) => preparationKeypad(v, key))}
                >
                  {key === "back" ? <Delete className="size-5" /> : key}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={onClose}>
                Annulla
              </Button>
              <Button
                disabled={busy || !valid}
                onClick={() => {
                  if (valid && amount !== null) onAdd(product.id, amount, unit.trim());
                }}
              >
                Aggiungi all'ordine
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
