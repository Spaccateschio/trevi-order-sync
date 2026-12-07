/** Regole dell'anteprima «Ordine da controllare» (dati finti, nessuna scrittura). */
export type CheckDdtLine = { id: string; code: string; name: string; qty: number; um: string };
export type CheckOrderLine = { id: string; code: string; name: string; qty: number; um: string };
/** Scelta per una riga del DDT: una riga dell'ordine, «extra» (non ordinato) oppure ancora da decidere. */
export type CheckChoice = { kind: "match"; orderLineId: string } | { kind: "extra" } | null;
export type CheckChoices = Record<string, CheckChoice>;

const norm = (code: string) => code.trim().toUpperCase();

/** Proposta iniziale: solo gli abbinamenti certi (stesso codice, una sola volta da entrambe le parti). Il resto lo decide la persona. */
export function proposeChoices(ddt: CheckDdtLine[], order: CheckOrderLine[]): CheckChoices {
  const choices: CheckChoices = {};
  for (const line of ddt) {
    const sameInOrder = order.filter((o) => norm(o.code) === norm(line.code));
    const sameInDdt = ddt.filter((d) => norm(d.code) === norm(line.code));
    const only = sameInOrder[0];
    choices[line.id] = only && sameInOrder.length === 1 && sameInDdt.length === 1 ? { kind: "match", orderLineId: only.id } : null;
  }
  return choices;
}

export type CheckPlan = {
  /** Righe ordinate che verrebbero caricate, con la riga del DDT scelta. */
  toLoad: { order: CheckOrderLine; ddt: CheckDdtLine }[];
  /** Articoli consegnati ma non ordinati: restano fuori dal carico e vengono segnalati al cliente. */
  extras: CheckDdtLine[];
  /** Righe del DDT ancora senza scelta. */
  undecided: CheckDdtLine[];
  /** Righe ordinate che non compaiono nel DDT: non arrivate. */
  notDelivered: CheckOrderLine[];
  /** Righe dell'ordine scelte per più di una riga del DDT. */
  conflicts: CheckOrderLine[];
  /** Si può chiudere solo senza righe da decidere e senza righe dell'ordine usate due volte. */
  canClose: boolean;
};

export function planOrderCheck(ddt: CheckDdtLine[], order: CheckOrderLine[], choices: CheckChoices): CheckPlan {
  const toLoad: CheckPlan["toLoad"] = [];
  const extras: CheckDdtLine[] = [];
  const undecided: CheckDdtLine[] = [];
  const used = new Map<string, number>();
  for (const line of ddt) {
    const choice = choices[line.id] ?? null;
    if (!choice) undecided.push(line);
    else if (choice.kind === "extra") extras.push(line);
    else {
      const target = order.find((o) => o.id === choice.orderLineId);
      if (!target) undecided.push(line);
      else {
        used.set(target.id, (used.get(target.id) ?? 0) + 1);
        toLoad.push({ order: target, ddt: line });
      }
    }
  }
  const conflicts = order.filter((o) => (used.get(o.id) ?? 0) > 1);
  const notDelivered = order.filter((o) => !used.has(o.id));
  return { toLoad, extras, undecided, notDelivered, conflicts, canClose: undecided.length === 0 && conflicts.length === 0 && toLoad.length > 0 };
}
