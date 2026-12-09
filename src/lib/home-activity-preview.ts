/** Proposta (solo anteprima): testi delle card attività della Home. Regole pure, nessuna lettura. Date in formato AAAA-MM-GG, giorno di Roma. */
export type ActivityCardText = {
  /** Numero grande; null quando al suo posto va l'avviso. */
  value: string | null;
  /** Avviso al posto del numero: lavoro rimasto aperto da un giorno passato. */
  alert: string | null;
  /** Riga sempre visibile sotto il titolo. */
  description: string;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
function previousDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
/** «di ieri» oppure «del 5/12». */
function pastDayText(day: string, today: string) {
  return day === previousDay(today) ? "di ieri" : `del ${shortDate(day)}`;
}

export type OpenShoppingList = { deliveryDate: string | null; withQuantity: number; total: number };

/** Il numero conta solo la lista con consegna oggi o futura; una lista con consegna passata non è lavoro di oggi. */
export function shoppingCardText(list: OpenShoppingList | null, today: string): ActivityCardText {
  if (!list) return { value: null, alert: null, description: "Nessuna lista aperta" };
  if (list.deliveryDate !== null && list.deliveryDate < today) {
    return { value: null, alert: `Lista ${pastDayText(list.deliveryDate, today)} da chiudere`, description: `Consegna del ${shortDate(list.deliveryDate)} già passata` };
  }
  if (list.withQuantity === 0) return { value: "0", alert: null, description: "Nessuna quantità inserita" };
  return { value: String(list.withQuantity), alert: null, description: `${list.withQuantity} da ordinare su ${plural(list.total, "prodotto", "prodotti")}` };
}

export type DayWork = { todo: number; total: number; overdue: number; oldestOverdueDay: string | null };

function dayWorkText(work: DayWork, today: string, words: { todo: string; one: string; many: string; none: string; empty: string }): ActivityCardText {
  const overdueText = work.overdue > 0
    ? `${plural(work.overdue, words.one, words.many)} ${work.oldestOverdueDay ? pastDayText(work.oldestOverdueDay, today) : "dei giorni scorsi"} da chiudere`
    : null;
  // Solo arretrati: l'avviso prende il posto del numero, come per la Lista della Spesa.
  if (work.todo === 0 && overdueText) return { value: null, alert: overdueText, description: work.total === 0 ? words.empty : words.none };
  const base = work.total === 0 ? words.empty : work.todo === 0 ? words.none : `${work.todo} ${words.todo} su ${plural(work.total, words.one, words.many)} di oggi`;
  return { value: String(work.todo), alert: null, description: work.overdue > 0 ? `${base} · ${plural(work.overdue, "arretrato", "arretrati")}` : base };
}

export function preparationCardText(work: DayWork, today: string): ActivityCardText {
  return dayWorkText(work, today, { todo: "da preparare", one: "ordine", many: "ordini", none: "Nessun ordine da preparare", empty: "Nessun ordine per oggi" });
}

/** I DDT senza stato da Incassi non sono mai «da consegnare»: lo dice la descrizione. */
export function deliveriesCardText(work: DayWork & { unreported: number }, today: string): ActivityCardText {
  const text = dayWorkText(work, today, { todo: "da consegnare", one: "DDT", many: "DDT", none: "Nessuna consegna da fare", empty: "Nessun DDT per oggi" });
  if (work.todo === 0 && work.overdue === 0 && work.unreported > 0) return { value: null, alert: null, description: `Stato non comunicato per ${work.unreported} DDT` };
  return text;
}
