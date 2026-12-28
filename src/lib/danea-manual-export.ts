/**
 * «Esporta file Danea»: regole pure del riepilogo e del file (nessun accesso al DB).
 * Il tracciato è quello dello scarico automatico (danea-orders-xml.ts); qui si decide solo
 * quali ordini entrano nel file e cosa mostrare prima dell'esportazione. Mai prezzi né totali.
 */
import { validateDaneaOrder, type DaneaOrderCandidate } from "./danea-orders-xml";

/** Timbro dell'ordine a metà preparazione: solo un avviso, non blocca nulla. */
export const DANEA_STAMP = "DA COMPLETARE";
export const DANEA_OTHER_ARCHIVE =
  "Archivio Danea diverso dagli altri ordini scelti: esportalo in un file a parte";

export type DaneaFileRow = {
  orderId: string;
  number: string | null;
  daneaNumber: number | null;
  customer: string;
  rows: number;
  incomplete: boolean;
  /** Ultimo scarico (file o automatico): presente = riscarico, da confermare. */
  downloadedAt: string | null;
  downloadedBy: string | null;
  downloadKind: "file" | "automatico" | null;
  /** Motivi per cui l'ordine resta fuori dal file; vuoto = entra. */
  reasons: string[];
};
export type DaneaFilePlan = { rows: DaneaFileRow[]; validIds: string[]; redownloads: number };

/**
 * Un file vale per un solo archivio Danea: comanda quello del primo ordine che lo indica,
 * gli ordini di un altro archivio restano fuori con il motivo (gli altri escono comunque).
 */
export function planDaneaFile(candidates: DaneaOrderCandidate[]): DaneaFilePlan {
  const archive = candidates.find((o) => o.archive_id)?.archive_id ?? null;
  const rows = candidates.map((o): DaneaFileRow => {
    const reasons = validateDaneaOrder(o);
    if (archive && o.archive_id && o.archive_id !== archive) reasons.push(DANEA_OTHER_ARCHIVE);
    return {
      orderId: o.order_id,
      number: o.number,
      daneaNumber: typeof o.danea_number === "number" ? o.danea_number : null,
      customer: o.customer?.name ?? o.buyer_name ?? "Cliente",
      rows: o.lines.length,
      incomplete: o.incomplete === true,
      downloadedAt: o.downloaded_at ?? null,
      downloadedBy: o.downloaded_by ?? null,
      downloadKind: o.download_kind ?? null,
      reasons,
    };
  });
  const validIds = rows.filter((r) => !r.reasons.length).map((r) => r.orderId);
  return {
    rows,
    validIds,
    redownloads: rows.filter((r) => !r.reasons.length && r.downloadedAt).length,
  };
}

const two = (n: number) => String(n).padStart(2, "0");

/** Nome del file: estensione .DefXml, per «Importa documenti Easyfatt-Xml» di Danea. Ora italiana. */
export function daneaFileName(at: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return `ordini-danea-${get("year")}${two(get("month"))}${two(get("day"))}-${two(get("hour"))}${two(get("minute"))}.DefXml`;
}

/** «28/12 07:40» in ora italiana, per «Scaricato in Danea» e «già scaricato il …». */
export function daneaDownloadedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(",", "");
}
