/**
 * Elenco «Prodotti» esportato da Danea Easyfatt in .ods, .xlsx o .csv.
 * Regole pure (nessun accesso ai dati): lettura delle righe e piano di importazione.
 * Il foglio non contiene id interno Danea, prezzi netto/lordo distinti, percentuale
 * IVA né costi fornitore: quei dati continuano ad arrivare solo dall'XML.
 */

export type SheetFormat = "ods" | "xlsx" | "csv";

export function sheetFormatOf(fileName: string): SheetFormat | null {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  return ext === "ods" || ext === "xlsx" || ext === "csv" ? ext : null;
}

export type SheetRow = {
  /** Numero di riga nel file (1 = prima riga), per i messaggi d'errore. */
  line: number;
  code: string;
  description: string;
  /** undefined = colonna assente nel file: il dato esistente non viene toccato. */
  um?: string | null;
  vatCode?: string | null;
  category?: string | null;
  subcategory?: string | null;
  ecommerce: boolean;
};

export type SheetIssue = { line: number | null; code: string | null; reason: string };

/** Lettore CSV minimo: separatore ; , o tabulazione, virgolette doppie, a capo nei campi. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const delimiter = [";", "\t", ","].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ";");

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]!;
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const normalizeHeader = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

type ColumnKey = "code" | "description" | "um" | "vatCode" | "category" | "subcategory" | "ecommerce";

const HEADER_NAMES: Record<ColumnKey, string[]> = {
  code: ["cod", "codice"],
  description: ["descrizione"],
  um: ["codudm", "udm", "um"],
  vatCode: ["codiva", "iva"],
  category: ["categoria"],
  subcategory: ["sottocategoria"],
  ecommerce: ["ecommerce", "pubblicasuecommerce"],
};

const YES = new Set(["si", "s", "true", "vero", "1", "x", "yes"]);

/** «Sì» (anche Si, S, Vero, X, 1) = pubblicato; vuoto, «No» o altro = non pubblicato. */
export function isEcommerceYes(value: string | null | undefined): boolean {
  return YES.has(normalizeHeader(value ?? ""));
}

const cellText = (row: readonly unknown[], index: number | undefined): string =>
  index === undefined ? "" : String(row[index] ?? "").trim();

/**
 * Legge le righe del foglio. Ogni errore blocca l'intera importazione:
 * non esiste un salvataggio parziale.
 */
export function parseDaneaSheet(matrix: readonly (readonly unknown[])[]): {
  rows: SheetRow[];
  errors: SheetIssue[];
} {
  const errors: SheetIssue[] = [];
  let headerIndex = -1;
  let columns: Partial<Record<ColumnKey, number>> = {};

  for (let i = 0; i < Math.min(matrix.length, 15) && headerIndex < 0; i += 1) {
    const found: Partial<Record<ColumnKey, number>> = {};
    (matrix[i] ?? []).forEach((cell, index) => {
      const name = normalizeHeader(String(cell ?? ""));
      for (const key of Object.keys(HEADER_NAMES) as ColumnKey[]) {
        if (found[key] === undefined && HEADER_NAMES[key].includes(name)) found[key] = index;
      }
    });
    if (found.code !== undefined && found.description !== undefined) {
      headerIndex = i;
      columns = found;
    }
  }

  if (headerIndex < 0) {
    return {
      rows: [],
      errors: [
        {
          line: null,
          code: null,
          reason:
            "Intestazioni non riconosciute: servono le colonne «Cod.» e «Descrizione» dell'elenco Prodotti di Danea",
        },
      ],
    };
  }
  if (columns.ecommerce === undefined) {
    errors.push({
      line: headerIndex + 1,
      code: null,
      reason:
        "Manca la colonna «E-commerce»: senza non si può sapere quali prodotti pubblicare. Aggiungila all'elenco in Danea ed esporta di nuovo",
    });
  }

  const rows: SheetRow[] = [];
  const firstLineByCode = new Map<string, number>();
  for (let i = headerIndex + 1; i < matrix.length; i += 1) {
    const raw = matrix[i] ?? [];
    if (!raw.some((cell) => String(cell ?? "").trim() !== "")) continue;
    const line = i + 1;
    const code = cellText(raw, columns.code);
    const description = cellText(raw, columns.description);
    if (!code) {
      errors.push({ line, code: null, reason: `Riga ${line}: manca il codice prodotto` });
      continue;
    }
    if (!description) {
      errors.push({ line, code, reason: `Riga ${line} (cod. ${code}): manca la descrizione` });
      continue;
    }
    const first = firstLineByCode.get(code);
    if (first !== undefined) {
      errors.push({
        line,
        code,
        reason: `Riga ${line}: il codice ${code} è già presente alla riga ${first}`,
      });
      continue;
    }
    firstLineByCode.set(code, line);
    const optional = (index: number | undefined) =>
      index === undefined ? undefined : cellText(raw, index) || null;
    const row: SheetRow = { line, code, description, ecommerce: isEcommerceYes(cellText(raw, columns.ecommerce)) };
    const um = optional(columns.um);
    const vatCode = optional(columns.vatCode);
    const category = optional(columns.category);
    const subcategory = optional(columns.subcategory);
    if (um !== undefined) row.um = um;
    if (vatCode !== undefined) row.vatCode = vatCode;
    if (category !== undefined) row.category = category;
    if (subcategory !== undefined) row.subcategory = subcategory;
    rows.push(row);
  }

  if (!rows.length && !errors.length) {
    errors.push({ line: null, code: null, reason: "Il file non contiene prodotti" });
  }
  return { rows, errors };
}

export type ExistingSheetProduct = {
  id: string;
  code: string;
  origin: string;
  publish_status: string;
  description: string | null;
  category: string | null;
  subcategory: string | null;
  danea_um: string | null;
  created_from_document_id: string | null;
  last_sync_run_id: string | null;
};

export type SheetPlan = {
  /** Nuovi: solo righe con E-commerce = Sì e codice non presente nell'archivio. */
  create: SheetRow[];
  update: { id: string; row: SheetRow }[];
  unchanged: number;
  /** Righe con E-commerce diverso da Sì e non presenti in Hub: non vengono create. */
  notInEcommerce: number;
  /** Pubblicati oggi che il file indica con E-commerce diverso da Sì (sempre applicati). */
  unpublishInFile: { id: string; code: string; description: string | null }[];
  /** Pubblicati oggi e assenti dal file: tolti solo con scelta esplicita. */
  missing: { id: string; code: string; description: string | null }[];
  publishedNow: number;
  publishedInFile: number;
  /** Il file copre meno del 90% dei pubblicati attuali. */
  partial: boolean;
  /** Valore iniziale della scelta «Togli dal catalogo i prodotti non presenti nel file». */
  removalsDefault: boolean;
  errors: SheetIssue[];
};

export const SHEET_COVERAGE_THRESHOLD = 0.9;

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim() === (b ?? "").trim();

const withoutLeadingZeros = (code: string) => code.replace(/^0+/, "");

/**
 * Confronta il file con i prodotti dell'archivio (chiave: archivio + codice).
 * Le rimozioni riguardano soltanto prodotti di origine Danea oggi pubblicati:
 * prodotti manuali o creati da DDT non vengono mai toccati.
 */
export function planSheetImport(rows: readonly SheetRow[], existing: readonly ExistingSheetProduct[]): SheetPlan {
  const byCode = new Map(existing.map((product) => [product.code, product]));
  const fileCodes = new Set(rows.map((row) => row.code));
  const plan: SheetPlan = {
    create: [],
    update: [],
    unchanged: 0,
    notInEcommerce: 0,
    unpublishInFile: [],
    missing: [],
    publishedNow: 0,
    publishedInFile: 0,
    partial: false,
    removalsDefault: false,
    errors: [],
  };

  for (const row of rows) {
    const product = byCode.get(row.code);
    if (!product) {
      const lostZeros =
        /^\d+$/.test(row.code) &&
        existing.find(
          (other) => /^\d+$/.test(other.code) && withoutLeadingZeros(other.code) === withoutLeadingZeros(row.code),
        );
      if (lostZeros) {
        plan.errors.push({
          line: row.line,
          code: row.code,
          reason: `Riga ${row.line}: il codice ${row.code} sembra il prodotto ${lostZeros.code} senza gli zeri iniziali. Esporta la colonna «Cod.» come testo, altrimenti nascerebbe un doppione`,
        });
        continue;
      }
      if (row.ecommerce) plan.create.push(row);
      else plan.notInEcommerce += 1;
      continue;
    }
    if (product.origin !== "danea") {
      plan.errors.push({
        line: row.line,
        code: row.code,
        reason: `Riga ${row.line}: il codice ${row.code} appartiene a un prodotto creato in Hub, non a Danea`,
      });
      continue;
    }
    const wasPublished = product.publish_status === "pubblicato";
    const changed =
      wasPublished !== row.ecommerce ||
      !same(product.description, row.description) ||
      (row.um !== undefined && !same(product.danea_um, row.um)) ||
      (row.category !== undefined && !same(product.category, row.category)) ||
      (row.subcategory !== undefined && !same(product.subcategory, row.subcategory));
    if (!changed) {
      plan.unchanged += 1;
      continue;
    }
    plan.update.push({ id: product.id, row });
    if (wasPublished && !row.ecommerce) {
      plan.unpublishInFile.push({ id: product.id, code: product.code, description: product.description });
    }
  }

  for (const product of existing) {
    if (product.origin !== "danea" || product.publish_status !== "pubblicato") continue;
    // Creato da DDT e non ancora coperto da un invio Danea: mai tra le rimozioni.
    if (product.created_from_document_id && !product.last_sync_run_id) continue;
    plan.publishedNow += 1;
    if (fileCodes.has(product.code)) plan.publishedInFile += 1;
    else plan.missing.push({ id: product.id, code: product.code, description: product.description });
  }

  plan.partial = plan.publishedNow > 0 && plan.publishedInFile / plan.publishedNow < SHEET_COVERAGE_THRESHOLD;
  plan.removalsDefault = !plan.partial && plan.missing.length > 0;
  return plan;
}

export type DaneaRunSummary = {
  source: string;
  mode: string;
  outcome: string;
  received_count: number;
  started_at: string;
};

/**
 * Nota discreta in Prodotti: l'ultimo invio riuscito della postazione Danea era
 * «solo modifiche» con 0 prodotti. Restituisce anche l'ultimo invio con prodotti.
 */
export function emptyDaneaSendNote(
  runs: readonly DaneaRunSummary[],
): { emptyAt: string; lastWithProductsAt: string | null } | null {
  const station = runs
    .filter((run) => run.source === "postazione" && run.outcome === "completato")
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  const last = station[0];
  if (!last || last.mode !== "incremental" || last.received_count > 0) return null;
  const withProducts = station.find((run) => run.received_count > 0);
  return { emptyAt: last.started_at, lastWithProductsAt: withProducts?.started_at ?? null };
}
