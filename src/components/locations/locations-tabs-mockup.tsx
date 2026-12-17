import { useMemo, useState } from "react";
import { Check, ClipboardList, LayoutGrid, Lock, MapPin, Pencil, Plus, ShoppingCart, Store, Truck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supplierColorVar, type SupplierColorCode } from "@/lib/supplier-color";
import { cn } from "@/lib/utils";

type Area = "inventario" | "lista";
export type Locale = { id: string; name: string; address: string };
type Product = { id: string; name: string; unit: string; supplier: string; price: string };

const SUMMARY = "riepilogo";

const SUPPLIERS: Record<string, { name: string; color: SupplierColorCode }> = {
  orto: { name: "Ortofrutta Esempio", color: "p09" },
  latte: { name: "Caseificio Esempio", color: "p06" },
  dispensa: { name: "Dispensa Esempio", color: "p03" },
};

const PRODUCTS: Product[] = [
  { id: "zucchine", name: "Zucchine", unit: "cassette", supplier: "orto", price: "18,00 €/cassetta" },
  { id: "pomodori", name: "Pomodori ciliegino", unit: "cassette", supplier: "orto", price: "22,50 €/cassetta" },
  { id: "limoni", name: "Limoni", unit: "kg", supplier: "orto", price: "1,90 €/kg" },
  { id: "insalata", name: "Insalata gentile", unit: "cassette", supplier: "orto", price: "9,00 €/cassetta" },
  { id: "mozzarella", name: "Mozzarella fiordilatte", unit: "kg", supplier: "latte", price: "8,40 €/kg" },
  { id: "burrata", name: "Burrata", unit: "pezzi", supplier: "latte", price: "1,60 €/pezzo" },
  { id: "farina", name: "Farina 00", unit: "sacchi", supplier: "dispensa", price: "21,00 €/sacco" },
  { id: "olio", name: "Olio extravergine", unit: "latte", supplier: "dispensa", price: "54,00 €/latta" },
];

const START_LOCALI: Locale[] = [
  { id: "centro", name: "Ristorante Centro", address: "Via Roma 12, Roma" },
  { id: "stazione", name: "Bar Stazione", address: "Piazza Esempio 4, Roma" },
  { id: "laboratorio", name: "Laboratorio", address: "Via Casilina 210, Roma" },
];

const START_VALUES: Record<Area, Record<string, string>> = {
  inventario: { "centro:zucchine": "2", "centro:limoni": "4,5", "centro:mozzarella": "3", "stazione:limoni": "6", "stazione:burrata": "10", "alder-bar:limoni": "3", "alder-bar:burrata": "6", "alder-cucina:zucchine": "1" },
  lista: { "centro:zucchine": "3", "centro:pomodori": "2", "centro:mozzarella": "5", "stazione:limoni": "8", "alder-bar:limoni": "5", "alder-cucina:zucchine": "2", "alder-cucina:farina": "1" },
};

const key = (localeId: string, productId: string) => `${localeId}:${productId}`;
const toNumber = (value: string | undefined) => {
  const n = Number((value ?? "").trim().replace(",", "."));
  return (value ?? "").trim() !== "" && Number.isFinite(n) ? n : null;
};
const show = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 2 });

/** Anteprima isolata: locali, prodotti e quantità sono esempi tenuti solo nello stato della pagina. */
/** `fixedArea` e `singleSite` servono allo spazio di un solo locale: l'area la sceglie il menu esterno e le schede dei locali non compaiono. */
export function LocationsTabsMockup({
  startLocali = START_LOCALI,
  showPrices = false,
  canManage = true,
  fixedArea,
  singleSite = false,
}: {
  startLocali?: Locale[];
  showPrices?: boolean;
  canManage?: boolean;
  fixedArea?: "inventario" | "lista";
  singleSite?: boolean;
}) {
  const [area, setArea] = useState<Area>(fixedArea ?? "inventario");
  const [locali, setLocali] = useState(startLocali);
  const [active, setActive] = useState<string>(startLocali[0]?.id ?? SUMMARY);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [values, setValues] = useState(START_VALUES);
  const [done, setDone] = useState<Record<Area, string[]>>({ inventario: [], lista: [] });
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", address: "" });
  const [reviewing, setReviewing] = useState(false);

  const current = locali.find((l) => l.id === active) ?? null;
  const areaValues = values[area];
  const filled = (localeId: string) => PRODUCTS.filter((p) => toNumber(areaValues[key(localeId, p.id)]) !== null);
  const isDone = (localeId: string) => done[area].includes(localeId);
  const locked = current ? isDone(current.id) : false;
  const inventory = area === "inventario";

  const ordersBySupplier = useMemo(() => {
    if (!current) return [];
    return Object.entries(SUPPLIERS)
      .map(([id, supplier]) => ({
        id,
        supplier,
        lines: PRODUCTS.filter((p) => p.supplier === id).flatMap((p) => {
          const n = toNumber(values.lista[key(current.id, p.id)]);
          return n !== null && n > 0 ? [{ product: p, quantity: n }] : [];
        }),
      }))
      .filter((group) => group.lines.length > 0);
  }, [current, values.lista]);

  function setValue(productId: string, value: string) {
    if (!current) return;
    setValues((all) => ({ ...all, [area]: { ...all[area], [key(current.id, productId)]: value } }));
  }

  function markDone(localeId: string, on: boolean) {
    setDone((all) => ({ ...all, [area]: on ? [...all[area], localeId] : all[area].filter((id) => id !== localeId) }));
  }

  function addLocale() {
    const name = draft.name.trim();
    if (!name) return;
    const id = `locale-${locali.length + 1}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    setLocali((list) => [...list, { id, name, address: draft.address.trim() }]);
    setActive(id);
    setAdding(false);
    setDraft({ name: "", address: "" });
    toast.success("Locale aggiunto nella demo");
  }

  function confirmBar() {
    if (!current) return;
    if (inventory) {
      markDone(current.id, true);
      toast.success(`Inventario di ${current.name} confermato nella demo`);
    } else setReviewing(true);
  }

  const tabClass = (selected: boolean) =>
    cn(
      "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
      selected ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card text-foreground hover:bg-muted",
    );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 pb-24">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">Anteprima — nessun salvataggio</Badge>
        <span className="text-xs text-muted-foreground">Locali, prodotti e quantità di esempio</span>
      </div>

      {fixedArea ? null : (
      <Tabs value={area} onValueChange={(value) => setArea(value === "lista" ? "lista" : "inventario")}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="inventario"><ClipboardList className="mr-1.5 size-4" aria-hidden="true" />Inventario</TabsTrigger>
          <TabsTrigger value="lista"><ShoppingCart className="mr-1.5 size-4" aria-hidden="true" />Lista della Spesa</TabsTrigger>
        </TabsList>
      </Tabs>
      )}

      {singleSite ? null : (
      <div role="tablist" aria-label="Locali" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        {locali.map((locale) => {
          const selected = locale.id === active;
          return (
            <button key={locale.id} type="button" role="tab" aria-selected={selected} onClick={() => { setActive(locale.id); setRenaming(null); }} className={tabClass(selected)}>
              {isDone(locale.id) ? <Check className="size-4" aria-hidden="true" /> : <Store className="size-4" aria-hidden="true" />}
              <span>{locale.name}</span>
              <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", selected ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground")}>
                {filled(locale.id).length}/{PRODUCTS.length}
              </span>
            </button>
          );
        })}
        <button type="button" role="tab" aria-selected={active === SUMMARY} onClick={() => setActive(SUMMARY)} className={tabClass(active === SUMMARY)}>
          <LayoutGrid className="size-4" aria-hidden="true" />
          <span>Riepilogo</span>
        </button>
        {canManage ? (
          <Button type="button" size="sm" variant="ghost" className="shrink-0 rounded-full" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />Locale
          </Button>
        ) : null}
      </div>
      )}

      {current ? (
        <>
          <section aria-label="Locale in lavorazione" className="rounded-lg border border-l-4 border-border border-l-primary bg-card p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{inventory ? "Stai contando" : "Stai ordinando per"}</p>
                {renaming === null ? (
                  <h2 className="flex items-center gap-1 font-display text-lg font-semibold">
                    <span className="truncate">{current.name}</span>
                    {canManage ? (
                      <Button type="button" size="icon" variant="ghost" className="size-7 shrink-0" aria-label={`Rinomina ${current.name}`} onClick={() => setRenaming(current.name)}>
                        <Pencil aria-hidden="true" />
                      </Button>
                    ) : null}
                  </h2>
                ) : (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const name = renaming.trim();
                      if (name) setLocali((list) => list.map((l) => (l.id === current.id ? { ...l, name } : l)));
                      setRenaming(null);
                    }}
                  >
                    <Input autoFocus aria-label="Nome del locale" className="h-8" value={renaming} onChange={(event) => setRenaming(event.target.value)} />
                    <Button type="submit" size="sm">Salva nella demo</Button>
                  </form>
                )}
                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  {current.address || "Indirizzo da inserire"}
                </p>
              </div>
              {locked ? (
                <Button type="button" size="sm" variant="outline" onClick={() => markDone(current.id, false)}>
                  <Lock aria-hidden="true" />Riapri
                </Button>
              ) : null}
            </div>
            {locked ? (
              <p className="mt-2 text-xs font-medium text-primary">
                {inventory ? "Inventario confermato per questo locale." : "Ordini generati per questo locale."}
              </p>
            ) : null}
          </section>

          <ul className="space-y-1.5">
            {PRODUCTS.map((product) => {
              const supplier = SUPPLIERS[product.supplier];
              const counted = toNumber(values.inventario[key(current.id, product.id)]);
              return (
                <li key={product.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-md border border-border bg-card py-2 pl-4 pr-3">
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={supplier ? { backgroundColor: supplierColorVar(supplier.color) } : undefined} />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold text-foreground/70">{supplier?.name}</p>
                    <p className="truncate text-sm font-medium">{product.name}</p>
                    {showPrices ? <p className="truncate text-xs text-muted-foreground">Prezzo indicativo {product.price}</p> : null}
                    {!inventory ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {counted === null ? "Non contato in questo locale" : `In questo locale: ${show(counted)} ${product.unit}`}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Input
                      inputMode="decimal"
                      aria-label={`${inventory ? "Quantità contata" : "Quantità da ordinare"} ${product.name}, ${current.name}`}
                      className="h-9 w-20 text-right tabular-nums"
                      placeholder="—"
                      disabled={locked}
                      value={areaValues[key(current.id, product.id)] ?? ""}
                      onChange={(event) => setValue(product.id, event.target.value)}
                    />
                    <span className="w-14 text-xs text-muted-foreground">{product.unit}</span>
                  </div>
                </li>
              );
            })}
          </ul>

          {!locked ? (
            <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 rounded-lg border border-border bg-background/95 p-2 shadow-md backdrop-blur lg:bottom-3">
              <Button type="button" className="w-full" disabled={filled(current.id).length === 0} onClick={confirmBar}>
                {inventory ? <Check aria-hidden="true" /> : <Truck aria-hidden="true" />}
                <span className="truncate">{inventory ? "Conferma inventario" : "Genera ordini"} · {current.name}</span>
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <section aria-label="Riepilogo dei locali" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {inventory
              ? "Quantità contate in ogni locale e totale dell'azienda. Ogni locale si conferma per conto suo."
              : "Quantità da ordinare per ogni locale. Parte un ordine per fornitore e per locale, con il suo indirizzo di consegna."}
          </p>
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Prodotto</th>
                  {locali.map((locale) => <th key={locale.id} className="whitespace-nowrap px-3 py-2 text-right font-medium">{locale.name}</th>)}
                  <th className="px-3 py-2 text-right font-medium">Totale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {PRODUCTS.map((product) => {
                  const numbers = locali.map((locale) => toNumber(areaValues[key(locale.id, product.id)]));
                  const known = numbers.filter((n): n is number => n !== null);
                  return (
                    <tr key={product.id}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">{product.name}</td>
                      {numbers.map((n, index) => (
                        <td key={locali[index]?.id ?? index} className="px-3 py-2 text-right tabular-nums text-muted-foreground">{n === null ? "—" : show(n)}</td>
                      ))}
                      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">
                        {known.length ? `${show(known.reduce((a, b) => a + b, 0))} ${product.unit}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-2 sm:grid-cols-3">
            {locali.map((locale) => {
              const count = filled(locale.id).length;
              const state = isDone(locale.id) ? (inventory ? "Confermato" : "Ordini generati") : count ? "In corso" : "Da iniziare";
              return (
                <li key={locale.id}>
                  <button type="button" onClick={() => setActive(locale.id)} className="w-full rounded-lg border border-border bg-card p-3 text-left hover:bg-muted">
                    <p className="truncate text-sm font-semibold">{locale.name}</p>
                    <p className="text-xs text-muted-foreground">{state} · {count} prodotti</p>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aggiungi locale</DialogTitle>
            <DialogDescription>Anteprima: il locale resta solo in questa pagina.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label className="block text-sm font-medium">Nome del locale<Input className="mt-1.5" value={draft.name} onChange={(event) => setDraft((d) => ({ ...d, name: event.target.value }))} placeholder="Pizzeria Mare" /></label>
            <label className="block text-sm font-medium">Indirizzo di consegna<Input className="mt-1.5" value={draft.address} onChange={(event) => setDraft((d) => ({ ...d, address: event.target.value }))} placeholder="Via, numero, città" /></label>
          </div>
          <DialogFooter>
            <Button type="button" disabled={!draft.name.trim()} onClick={addLocale}>Aggiungi nella demo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={reviewing} onOpenChange={setReviewing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ordini per {current?.name}</DialogTitle>
            <DialogDescription>Anteprima: nessun ordine viene creato o inviato.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] space-y-3 overflow-y-auto">
            {ordersBySupplier.length === 0 ? <p className="text-sm text-muted-foreground">Nessuna quantità maggiore di zero per questo locale.</p> : null}
            {ordersBySupplier.map((group) => (
              <section key={group.id} className="relative overflow-hidden rounded-md border border-border py-2 pl-4 pr-3">
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: supplierColorVar(group.supplier.color) }} />
                <h3 className="text-sm font-semibold">{group.supplier.name}</h3>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  Consegna a {current?.name}{current?.address ? ` — ${current.address}` : ""}
                </p>
                <ul className="mt-1.5 space-y-0.5 text-sm">
                  {group.lines.map((line) => (
                    <li key={line.product.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                      <span className="truncate">{line.product.name}</span>
                      <span className="tabular-nums">{show(line.quantity)} {line.product.unit}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <DialogFooter>
            <Button
              type="button"
              disabled={ordersBySupplier.length === 0}
              onClick={() => {
                if (current) {
                  markDone(current.id, true);
                  toast.success(`Ordini di ${current.name} generati nella demo`);
                }
                setReviewing(false);
              }}
            >
              Conferma nella demo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
