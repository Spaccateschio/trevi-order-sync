/**
 * Personalizzazione della Dashboard amministratore: solo presentazione.
 * Regole pure (ordine, nascosti, righe); la scelta si salva in user_grid_preferences con chiave «admin-dashboard».
 */
export const ADMIN_DASHBOARD_GRID_KEY = "admin-dashboard";

export type AdminBlockGroup = "numeri" | "sezioni";
export type AdminBlock = { key: string; label: string; group: AdminBlockGroup; width: number };

/** Ordine predefinito = ordine di oggi. `width` in sesti di riga su computer (solo per le sezioni). */
export const ADMIN_BLOCKS: readonly AdminBlock[] = [
  { key: "spese", label: "Spese", group: "numeri", width: 1 },
  { key: "documenti", label: "Fatture e documenti", group: "numeri", width: 1 },
  { key: "daPagare", label: "Da pagare", group: "numeri", width: 1 },
  { key: "liste", label: "Liste realizzate", group: "numeri", width: 1 },
  { key: "inventari", label: "Inventari fatti", group: "numeri", width: 1 },
  { key: "grafico", label: "Grafico spese per azienda", group: "sezioni", width: 4 },
  { key: "perAzienda", label: "Schede per azienda", group: "sezioni", width: 2 },
  { key: "prodotti", label: "Prodotti più acquistati", group: "sezioni", width: 3 },
  { key: "attivita", label: "Chi ha fatto cosa", group: "sezioni", width: 3 },
  { key: "movimenti", label: "Movimenti recenti", group: "sezioni", width: 6 },
];
export const ADMIN_GROUP_LABEL: Record<AdminBlockGroup, string> = { numeri: "Numeri in alto", sezioni: "Sezioni" };

export type AdminLayout = { order: string[]; hidden: string[] };

const KEYS = ADMIN_BLOCKS.map((block) => block.key);
const groupOf = (key: string) => ADMIN_BLOCKS.find((block) => block.key === key)?.group;
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

export const defaultAdminLayout = (): AdminLayout => ({ order: [...KEYS], hidden: [] });

/** Ripulisce una scelta salvata: chiavi sconosciute tolte, doppioni tolti, riquadri nuovi in fondo e visibili. */
export function resolveAdminLayout(raw: unknown): AdminLayout {
  const source = raw && typeof raw === "object" ? (raw as { order?: unknown; hidden?: unknown }) : {};
  const order = [...new Set(texts(source.order).filter((key) => KEYS.includes(key)))];
  for (const key of KEYS) if (!order.includes(key)) order.push(key);
  return { order, hidden: [...new Set(texts(source.hidden).filter((key) => KEYS.includes(key)))] };
}

/** Riquadri di un gruppo nell'ordine scelto (anche i nascosti: servono al pannello). */
export function groupBlocks(layout: AdminLayout, group: AdminBlockGroup): AdminBlock[] {
  return layout.order.flatMap((key) => ADMIN_BLOCKS.filter((block) => block.key === key && block.group === group));
}
export const visibleBlocks = (layout: AdminLayout, group: AdminBlockGroup) => groupBlocks(layout, group).filter((block) => !layout.hidden.includes(block.key));

/** Sposta un riquadro di un posto dentro il proprio gruppo; ai bordi non cambia nulla. */
export function moveAdminBlock(layout: AdminLayout, key: string, direction: -1 | 1): AdminLayout {
  const group = groupOf(key);
  if (!group) return layout;
  const siblings = groupBlocks(layout, group).map((block) => block.key);
  const other = siblings[siblings.indexOf(key) + direction];
  if (!other) return layout;
  const order = [...layout.order];
  const a = order.indexOf(key);
  const b = order.indexOf(other);
  order[a] = other;
  order[b] = key;
  return { ...layout, order };
}

export function toggleAdminBlock(layout: AdminLayout, key: string, shown: boolean): AdminLayout {
  if (!KEYS.includes(key)) return layout;
  const hidden = layout.hidden.filter((item) => item !== key);
  return { ...layout, hidden: shown ? hidden : [...hidden, key] };
}

/** Righe da sei colonne su computer: una riga non resta mai con un buco, l'ultimo riquadro si allarga. */
export function packAdminRows(blocks: readonly { key: string; width: number }[]): { key: string; span: number }[] {
  const out: { key: string; span: number }[] = [];
  let used = 0;
  const close = () => {
    const last = out[out.length - 1];
    if (last && used > 0 && used < 6) last.span += 6 - used;
    used = 0;
  };
  for (const block of blocks) {
    const width = Math.max(1, Math.min(6, block.width));
    if (used + width > 6) close();
    out.push({ key: block.key, span: width });
    used += width;
    if (used === 6) used = 0;
  }
  close();
  return out;
}

/** Tra copia sul dispositivo e scelta salvata vince la più recente. */
export function newerAdminLayout(local: { layout: unknown; at: number }, remote: { order?: unknown; hidden?: unknown; at?: unknown } | null | undefined): unknown {
  const remoteAt = Number(remote?.at);
  return remote && Number.isFinite(remoteAt) && remoteAt > local.at ? remote : local.layout;
}
