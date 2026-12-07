import { useMemo, useState } from "react";
import { CircleCheck, FlaskConical, PackagePlus, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { planOrderCheck, proposeChoices, type CheckChoice, type CheckChoices, type CheckDdtLine, type CheckOrderLine } from "./order-check-logic";

// Dati finti: nessuna lettura e nessuna scrittura. Stesso schema del caso reale (articolo consegnato ma non ordinato)
// più un articolo con codice diverso, per mostrare l'abbinamento a mano.
const ORDER: CheckOrderLine[] = [
  { id: "o1", code: "0964", name: "POMODORI RISO", qty: 2, um: "cassa" },
  { id: "o2", code: "1696", name: "INSALATA IN BUSTA 300GR", qty: 2, um: "confezione" },
  { id: "o3", code: "0246", name: "BASILICO A MAZZI", qty: 2, um: "mazzo" },
];
const DDT: CheckDdtLine[] = [
  { id: "d1", code: "0246", name: "BASILICO A MAZZI", qty: 2, um: "mazzo" },
  { id: "d2", code: "1696", name: "INSALATA IN BUSTA 300GR", qty: 2, um: "confezione" },
  { id: "d3", code: "0965", name: "POMODORI RISO ITALIA", qty: 15.3, um: "kg" },
  { id: "d4", code: "1763", name: "FRAGOLE 250GR", qty: 2, um: "vaschetta" },
];
const EXTRA = "extra";
const qty = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 });
const amount = (line: { qty: number; um: string }) => `${qty.format(line.qty)} ${line.um}`;

export function OrderCheckMockup() {
  const [choices, setChoices] = useState<CheckChoices>(() => proposeChoices(DDT, ORDER));
  const [closed, setClosed] = useState(false);
  const plan = useMemo(() => planOrderCheck(DDT, ORDER, choices), [choices]);
  const proposed = useMemo(() => proposeChoices(DDT, ORDER), []);

  const choose = (lineId: string, value: string) => {
    const next: CheckChoice = value === EXTRA ? { kind: "extra" } : { kind: "match", orderLineId: value };
    setChoices((current) => ({ ...current, [lineId]: next }));
  };
  const reset = () => { setChoices(proposeChoices(DDT, ORDER)); setClosed(false); };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Anteprima con dati finti: puoi provare tutto, non viene salvato nulla.
      </p>

      <Card className="border-warning/50">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
            ORD-2026-00009 · Trattoria Esempio
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            DDT n. 16994 consegnato. La chiusura automatica si è fermata: due righe del DDT non corrispondono all'ordine.
          </p>
        </CardHeader>
      </Card>

      {closed ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CircleCheck className="size-4 shrink-0 text-stage-ready" aria-hidden="true" />
              Ordine chiuso
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              {plan.toLoad.length === 1 ? "1 riga ordinata caricata" : `${plan.toLoad.length} righe ordinate caricate`} nel magazzino del cliente.
            </p>
            {plan.extras.length ? (
              <p>
                Il cliente riceve un avviso: «Nel DDT n. 16994 c'è un articolo che non avevi ordinato:{" "}
                {plan.extras.map((line) => `${line.name} (${amount(line)})`).join(", ")}. Non è stato caricato in magazzino.»
              </p>
            ) : null}
            {plan.notDelivered.length ? (
              <p>Segnate come non arrivate: {plan.notDelivered.map((line) => line.name).join(", ")}.</p>
            ) : null}
            <Button type="button" variant="outline" className="min-h-11" onClick={reset}>Ricomincia la prova</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Righe del DDT</CardTitle>
              <p className="text-sm text-muted-foreground">Per ogni riga scegli a cosa corrisponde nell'ordine.</p>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {DDT.map((line) => {
                  const choice = choices[line.id] ?? null;
                  const value = choice ? (choice.kind === "extra" ? EXTRA : choice.orderLineId) : undefined;
                  const automatic = proposed[line.id] !== null;
                  const conflict = choice?.kind === "match" && plan.conflicts.some((o) => o.id === choice.orderLineId);
                  return (
                    <li key={line.id} className="space-y-2 py-3">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <div className="min-w-0">
                          <p className="break-words font-medium">{line.name}</p>
                          <p className="text-xs text-muted-foreground">Codice {line.code} · {amount(line)}</p>
                        </div>
                        {automatic ? <Badge variant="secondary" className="shrink-0">Abbinata</Badge>
                          : choice?.kind === "extra" ? <Badge variant="outline" className="shrink-0">Articolo in più</Badge>
                          : choice ? <Badge variant="secondary" className="shrink-0">Abbinata a mano</Badge>
                          : <Badge className="shrink-0 bg-warning text-warning-foreground">Da decidere</Badge>}
                      </div>
                      {automatic ? null : (
                        <Select value={value ?? ""} onValueChange={(next) => choose(line.id, next)}>
                          <SelectTrigger className="min-h-11 w-full" aria-label={`A cosa corrisponde ${line.name}`}>
                            <SelectValue placeholder="A cosa corrisponde?" />
                          </SelectTrigger>
                          <SelectContent>
                            {ORDER.map((o) => (
                              <SelectItem key={o.id} value={o.id}>{o.name} · ordinati {amount(o)}</SelectItem>
                            ))}
                            <SelectItem value={EXTRA}>Non era nell'ordine (articolo in più)</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      {conflict ? <p className="text-xs text-destructive">Questa riga dell'ordine è già stata scelta per un'altra riga del DDT.</p> : null}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <PackagePlus className="size-4 shrink-0" aria-hidden="true" />
                Cosa succede se chiudi
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>{plan.toLoad.length === 1 ? "1 riga ordinata viene caricata" : `${plan.toLoad.length} righe ordinate vengono caricate`} nel magazzino del cliente.</p>
              {plan.extras.map((line) => (
                <p key={line.id}>{line.name} ({amount(line)}) resta fuori dal carico e viene segnalato al cliente.</p>
              ))}
              {plan.notDelivered.map((line) => (
                <p key={line.id} className="text-muted-foreground">{line.name}: nessuna riga del DDT, risulta non arrivata.</p>
              ))}
              {plan.undecided.length ? (
                <p className="text-muted-foreground">
                  {plan.undecided.length === 1 ? "Manca ancora 1 scelta." : `Mancano ancora ${plan.undecided.length} scelte.`}
                </p>
              ) : null}
              <Button type="button" className="min-h-11 w-full" disabled={!plan.canClose} onClick={() => setClosed(true)}>
                Chiudi il resto
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
