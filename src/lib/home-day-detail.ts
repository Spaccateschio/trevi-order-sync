/** Pannelli dei riquadri della home: sola lettura da home_day_detail, qui solo mappatura e testi. */
export const HOME_PANELS = {
  toPrepare: { title: "Da preparare", empty: "Nessun ordine da preparare.", page: "/operativo" },
  inProgress: { title: "In lavorazione", empty: "Nessun ordine in lavorazione.", page: "/operativo" },
  readyToday: { title: "Pronti oggi", empty: "Nessun ordine pronto oggi.", page: "/operativo" },
  deliveriesToday: { title: "Consegne di oggi", empty: "Nessun DDT con la data di oggi.", page: "/consegne" },
  deliveriesRemaining: { title: "Da consegnare", empty: "Nessun DDT da consegnare.", page: "/consegne" },
  deliveredToday: { title: "Consegnati oggi", empty: "Nessun DDT consegnato oggi.", page: "/consegne" },
  collectedToday: { title: "Incassato oggi", empty: "Nessun pagamento registrato oggi.", page: null },
  invoicedToday: { title: "Fatturato oggi", empty: "Nessun DDT con la data di oggi.", page: null },
  topProducts: { title: "Più venduti oggi", empty: "Nessun prodotto nei DDT di oggi.", page: null },
  pendingDdt: { title: "DDT da abbinare", empty: "Nessun DDT da abbinare.", page: "/vendite/ordini-clienti" },
  pendingDdtLinked: { title: "DDT da abbinare", empty: "Nessun DDT da abbinare.", page: "/vendite/ordini-clienti" },
  pendingDdtOther: { title: "DDT di clienti non collegati", empty: "Nessun DDT di clienti non collegati.", page: "/vendite/ordini-clienti" },
  autoCloseIssues: { title: "Ordini da controllare", empty: "Nessun ordine da controllare.", page: "/vendite/ordini-clienti" },
  changeRequests: { title: "Richieste di modifica", empty: "Nessuna richiesta di modifica.", page: "/vendite/ordini-clienti" },
} as const satisfies Record<string, { title: string; empty: string; page: "/operativo" | "/consegne" | "/vendite/ordini-clienti" | null }>;

export type HomePanelKey = keyof typeof HOME_PANELS;

/** Riga pronta da mostrare; orderId presente solo quando la riga apre un ordine in «Ordini clienti». */
/** group: intestazione mostrata quando cambia (classifica separata per unità di misura). */
export type HomeDetailRow = { key: string; title: string; subtitle: string | null; trailing: string | null; orderId: string | null; group?: string | null;
  /** Solo consegne: categoria decisa dal database. */ category?: DeliveryCategory; /** Testo a destra in grigio (informazione, non errore). */ muted?: boolean };

/** Le tre categorie dei DDT di oggi, nell'ordine delle schede. */
export const DELIVERY_TABS = [
  { key: "da_consegnare", label: "Da consegnare", empty: "Nessun DDT da consegnare." },
  { key: "consegnato", label: "Consegnate", empty: "Nessun DDT consegnato." },
  { key: "non_comunicato", label: "Stato non comunicato", empty: "Incassi ha comunicato lo stato di tutti i DDT." },
] as const;
export type DeliveryCategory = (typeof DELIVERY_TABS)[number]["key"];

/** Categoria della riga: senza un valore riconosciuto dal database resta «non comunicato», mai «da consegnare». */
export function deliveryCategory(value: unknown): DeliveryCategory {
  return value === "consegnato" || value === "da_consegnare" ? value : "non_comunicato";
}

/** Righe divise nelle tre schede, ordine conservato. */
export function groupDeliveries(rows: HomeDetailRow[]): Record<DeliveryCategory, HomeDetailRow[]> {
  const groups: Record<DeliveryCategory, HomeDetailRow[]> = { da_consegnare: [], consegnato: [], non_comunicato: [] };
  for (const row of rows) groups[row.category ?? "non_comunicato"].push(row);
  return groups;
}

/** Scheda da aprire: la prima con qualcosa dentro, nell'ordine delle schede. */
export function defaultDeliveryTab(groups: Record<DeliveryCategory, HomeDetailRow[]>): DeliveryCategory {
  return DELIVERY_TABS.find((tab) => groups[tab.key].length > 0)?.key ?? "da_consegnare";
}
export type HomeDayDetail = { canSeeAmounts: boolean; rows: HomeDetailRow[] };

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const numberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const qty = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 });
const clock = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
const dayMonth = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit" });

/** Importo di una riga: «—» quando il database non lo ha consegnato. */
export function formatDetailAmount(value: number | null) {
  return value === null ? "—" : euro.format(value);
}

const instant = (value: unknown) => {
  const raw = text(value);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
};
const timeOf = (value: unknown) => {
  const date = instant(value);
  return date ? clock.format(date) : null;
};
const dayTimeOf = (value: unknown) => {
  const date = instant(value);
  return date ? `${dayMonth.format(date)} ${clock.format(date)}` : null;
};
/** Data senza orario (AAAA-MM-GG): nessun fuso da applicare. */
const plainDay = (value: unknown) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text(value) ?? "");
  return match ? `${match[3]}/${match[2]}` : null;
};
const join = (parts: (string | null)[]) => parts.filter((part): part is string => Boolean(part)).join(" · ") || null;

const customerOf = (row: Record<string, unknown>) => {
  const code = text(row["customerCode"]);
  return text(row["customer"]) ?? (code ? `Cliente ${code}` : "Cliente");
};

const METHODS: Record<string, string> = { contanti: "Contanti", assegno: "Assegno", bonifico: "Bonifico", carta: "Carta" };

/** Stato di consegna: solo ciò che Trevi Incassi ha comunicato, mai uno stato dedotto. */
export function deliveryStateLabel(state: unknown, at: unknown) {
  if (state === "consegnato") return join(["Consegnato", timeOf(at)]) ?? "Consegnato";
  if (state === "in_carico") return join(["In carico", timeOf(at)]) ?? "In carico";
  if (state === "non_consegnato") return join(["Non consegnato", timeOf(at)]) ?? "Non consegnato";
  if (state === "da_prendere_in_carico") return "Da prendere in carico";
  return "Stato non comunicato da Incassi";
}

function mapRow(panel: HomePanelKey, row: Record<string, unknown>, canSeeAmounts: boolean, index: number): HomeDetailRow {
  const amount = (value: unknown) => formatDetailAmount(canSeeAmounts ? numberOrNull(value) : null);
  const orderId = text(row["orderId"]);
  const number = text(row["number"]);
  const base = { key: `${panel}-${index}`, orderId };
  switch (panel) {
    case "toPrepare":
    case "inProgress": {
      const from = text(row["deliveryFrom"])?.slice(0, 5) ?? null;
      const delivery = plainDay(row["deliveryDate"]);
      return { ...base, title: customerOf(row), subtitle: join([number, (() => { const sent = dayTimeOf(row["sentAt"]); return sent ? `inviato ${sent}` : null; })()]), trailing: delivery ? `Consegna ${[delivery, from].filter(Boolean).join(" ")}` : null };
    }
    case "readyToday":
      return { ...base, title: customerOf(row), subtitle: number, trailing: timeOf(row["readyAt"]) };
    case "deliveriesToday":
    case "deliveriesRemaining": {
      const category = deliveryCategory(row["category"]);
      return { ...base, title: customerOf(row), subtitle: number ? `DDT ${number}` : null, category, muted: category === "non_comunicato",
        trailing: deliveryStateLabel(category === "non_comunicato" ? null : row["state"], row["at"]) };
    }
    case "deliveredToday":
      return { ...base, title: customerOf(row), subtitle: number ? `DDT ${number}` : null, trailing: timeOf(row["at"]) };
    case "collectedToday": {
      const method = text(row["method"]);
      const doc = text(row["docNumber"]);
      return { ...base, title: customerOf(row), subtitle: join([method ? (METHODS[method] ?? method) : null, doc ? `doc. ${doc}` : null, timeOf(row["at"])]), trailing: amount(row["amount"]) };
    }
    case "invoicedToday":
      return { ...base, title: customerOf(row), subtitle: number ? `DDT ${number}` : null, trailing: amount(row["total"]) };
    case "topProducts": {
      // Una quantità per unità di misura: unità diverse non si sommano mai.
      const quantities = Array.isArray(row["quantities"]) ? row["quantities"] : [];
      const parts = quantities.flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const item = entry as Record<string, unknown>;
        const value = numberOrNull(item["qty"]);
        return value === null ? [] : [[qty.format(value), text(item["um"])].filter(Boolean).join(" ")];
      });
      return { ...base, title: text(row["name"]) ?? "Prodotto", subtitle: parts.join(" · ") || null, trailing: amount(row["value"]) };
    }
    case "pendingDdt":
    case "pendingDdtLinked":
    case "pendingDdtOther":
      return { ...base, title: customerOf(row), subtitle: number ? `DDT ${number}` : null, trailing: plainDay(row["date"]) };
    case "autoCloseIssues":
      return { ...base, title: join([number, customerOf(row)]) ?? "Ordine", subtitle: text(row["reason"]), trailing: dayTimeOf(row["at"]) };
    case "changeRequests":
      return { ...base, title: join([number, customerOf(row)]) ?? "Ordine", subtitle: text(row["note"]) ?? "Senza nota", trailing: dayTimeOf(row["at"]) };
  }
}

/** null quando la risposta non è leggibile. Senza un sì esplicito del database gli importi restano «—». */
export function parseHomeDayDetail(panel: HomePanelKey, raw: unknown): HomeDayDetail | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  const canSeeAmounts = data["canSeeAmounts"] === true;
  const rows = Array.isArray(data["rows"]) ? data["rows"] : [];
  return {
    canSeeAmounts,
    rows: rows.flatMap((row, index) => (row && typeof row === "object" && !Array.isArray(row) ? [mapRow(panel, row as Record<string, unknown>, canSeeAmounts, index)] : [])),
  };
}

/** Elenchi per periodo (home_period_detail): fatturato, incassato e primi 10 prodotti. */
export const HOME_PERIOD_PANELS = {
  invoiced: { title: "Fatturato", empty: "Nessun DDT nel periodo." },
  collected: { title: "Incassato", empty: "Nessun pagamento registrato nel periodo." },
  topProducts: { title: "Primi 10 prodotti", empty: "Nessun prodotto nei DDT arrivati in app nel periodo." },
} as const;
export type HomePeriodPanelKey = keyof typeof HOME_PERIOD_PANELS;

const weekDay = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" });
const longDay = (value: unknown) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text(value) ?? "");
  return match ? weekDay.format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))) : null;
};

/** null quando il database non risponde (blocco non visibile o periodo sconosciuto). Il valore in euro dei prodotti compare solo se consegnato. */
export function parseHomePeriodDetail(panel: HomePeriodPanelKey, raw: unknown): HomeDayDetail | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  const canSeeAmounts = data["canSeeAmounts"] === true;
  const byDay = data["byDay"] === true;
  const amount = (value: unknown) => formatDetailAmount(canSeeAmounts ? numberOrNull(value) : null);
  const rows = (Array.isArray(data["rows"]) ? data["rows"] : []).flatMap((entry, index): HomeDetailRow[] => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const row = entry as Record<string, unknown>;
    const base = { key: `${panel}-${index}`, orderId: null };
    if (panel === "topProducts") {
      const um = text(row["um"]);
      const quantity = numberOrNull(row["qty"]);
      const value = canSeeAmounts ? numberOrNull(row["value"]) : null;
      return [{ ...base, group: um ? `Venduti a ${um}` : "Senza unità di misura", title: `${numberOrNull(row["pos"]) ?? index + 1}. ${text(row["name"]) ?? "Prodotto"}`,
        subtitle: quantity === null ? null : [qty.format(quantity), um].filter(Boolean).join(" "), trailing: value === null ? null : formatDetailAmount(value) }];
    }
    if (byDay) {
      const n = numberOrNull(row["count"]) ?? 0;
      const unit = panel === "invoiced" ? "DDT" : n === 1 ? "pagamento" : "pagamenti";
      return [{ ...base, title: longDay(row["day"]) ?? "Giorno", subtitle: `${n} ${unit}`, trailing: amount(row["total"]) }];
    }
    if (panel === "invoiced") {
      const number = text(row["number"]);
      return [{ ...base, title: customerOf(row), subtitle: number ? `DDT ${number}` : null, trailing: amount(row["total"]) }];
    }
    const method = text(row["method"]);
    const doc = text(row["docNumber"]);
    return [{ ...base, title: customerOf(row), subtitle: join([method ? (METHODS[method] ?? method) : null, doc ? `doc. ${doc}` : null, timeOf(row["at"])]), trailing: amount(row["amount"]) }];
  });
  return { canSeeAmounts, rows };
}
