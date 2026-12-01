import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";

import {
  emptyDaneaSendNote,
  parseCsv,
  parseDaneaSheet,
  planSheetImport,
  sheetFormatOf,
  type ExistingSheetProduct,
} from "./danea-sheet";
import { readSheetMatrix } from "./danea-sheet-file";

const HEADER = ["Cod.", "Descrizione", "Cod. Udm", "Cod. Iva", "Listino 1", "Categoria", "Sottocategoria", "Fornitore", "Cod. prod. forn.", "E-commerce"];
const line = (code: string, description: string, ecommerce: string, um = "kg") => [code, description, um, "4", "1,50", "FRUTTA", "", "", "", ecommerce];

const existing = (code: string, over: Partial<ExistingSheetProduct> = {}): ExistingSheetProduct => ({
  id: `id-${code}`,
  code,
  origin: "danea",
  publish_status: "pubblicato",
  description: `PRODOTTO ${code}`,
  category: "FRUTTA",
  subcategory: null,
  danea_um: "kg",
  created_from_document_id: null,
  last_sync_run_id: "run",
  ...over,
});

const plan = (rows: string[][], products: ExistingSheetProduct[]) => {
  const parsed = parseDaneaSheet([HEADER, ...rows]);
  expect(parsed.errors).toEqual([]);
  return planSheetImport(parsed.rows, products);
};

describe("elenco Prodotti Danea: lettura", () => {
  it("riconosce i formati dal nome del file", () => {
    expect(sheetFormatOf("Prodotti.ODS")).toBe("ods");
    expect(sheetFormatOf("prodotti.xlsx")).toBe("xlsx");
    expect(sheetFormatOf("prodotti.csv")).toBe("csv");
    expect(sheetFormatOf("prodotti.xml")).toBeNull();
  });

  it("legge il csv con punto e virgola, virgolette e zeri iniziali", () => {
    const matrix = parseCsv('Cod.;Descrizione;Cod. Udm;E-commerce\r\n0263;"CICORIA; IT ""PAD.""";kg;Sì\r\n1765;FRAGOLINE IT VASCH.;pz;\r\n');
    const { rows, errors } = parseDaneaSheet(matrix);
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { line: 2, code: "0263", description: 'CICORIA; IT "PAD."', um: "kg", ecommerce: true },
      { line: 3, code: "1765", description: "FRAGOLINE IT VASCH.", um: "pz", ecommerce: false },
    ]);
  });

  it.each(["ods", "xlsx", "csv"] as const)("legge lo stesso elenco da .%s", async (format) => {
    const sheet = XLSX.utils.aoa_to_sheet([HEADER, line("0263", "CICORIA IT PAD.", "Sì"), line("1765", "FRAGOLINE IT VASCH.", "No", "pz")]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Prodotti");
    const bytes: Uint8Array =
      format === "csv"
        ? new TextEncoder().encode(XLSX.utils.sheet_to_csv(sheet, { FS: ";" }))
        : new Uint8Array(XLSX.write(book, { bookType: format, type: "array" }) as ArrayBuffer);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const { rows, errors } = parseDaneaSheet(await readSheetMatrix(buffer, format));
    expect(errors).toEqual([]);
    expect(rows.map((row) => [row.code, row.description, row.um, row.vatCode, row.category, row.ecommerce])).toEqual([
      ["0263", "CICORIA IT PAD.", "kg", "4", "FRUTTA", true],
      ["1765", "FRAGOLINE IT VASCH.", "pz", "4", "FRUTTA", false],
    ]);
  });

  it("segnala per riga i campi essenziali mancanti e i codici ripetuti", () => {
    const { errors } = parseDaneaSheet([HEADER, line("", "SENZA CODICE", "Sì"), line("0001", "", "Sì"), line("0002", "A", "Sì"), line("0002", "B", "Sì")]);
    expect(errors.map((issue) => issue.reason)).toEqual([
      "Riga 2: manca il codice prodotto",
      "Riga 3 (cod. 0001): manca la descrizione",
      "Riga 5: il codice 0002 è già presente alla riga 4",
    ]);
  });

  it("senza colonna E-commerce o senza intestazioni l'importazione è bloccata", () => {
    expect(parseDaneaSheet([["Cod.", "Descrizione"], ["1", "A"]]).errors).toHaveLength(1);
    expect(parseDaneaSheet([["a", "b"], ["1", "A"]]).errors[0]?.reason).toContain("Intestazioni non riconosciute");
  });
});

describe("elenco Prodotti Danea: piano", () => {
  it("nuovo solo con E-commerce Sì; aggiornato e invariato sui dati del foglio", () => {
    const result = plan(
      [line("1765", "FRAGOLINE IT VASCH.", "Sì"), line("0001", "PRODOTTO 0001", "Sì"), line("0002", "NOME NUOVO", "Sì"), line("9999", "MAI VISTO", "")],
      [existing("0001"), existing("0002")],
    );
    expect(result.create.map((row) => row.code)).toEqual(["1765"]);
    expect(result.update.map((item) => item.id)).toEqual(["id-0002"]);
    expect(result.unchanged).toBe(1);
    expect(result.notInEcommerce).toBe(1);
    expect(result.errors).toEqual([]);
  });

  it("E-commerce vuoto o No toglie il prodotto; Sì lo ripubblica", () => {
    const result = plan(
      [line("0001", "PRODOTTO 0001", "No"), line("0002", "PRODOTTO 0002", ""), line("0003", "PRODOTTO 0003", "Sì")],
      [existing("0001"), existing("0002"), existing("0003", { publish_status: "non_pubblicato" })],
    );
    expect(result.unpublishInFile.map((item) => item.code)).toEqual(["0001", "0002"]);
    expect(result.update.map((item) => [item.id, item.row.ecommerce])).toEqual([["id-0001", false], ["id-0002", false], ["id-0003", true]]);
    expect(result.missing).toEqual([]);
  });

  it("file completo: gli assenti sono proposti per la rimozione, accesa di default", () => {
    const products = Array.from({ length: 10 }, (_, i) => existing(`00${10 + i}`));
    const result = plan(products.slice(0, 9).map((p) => line(p.code, p.description!, "Sì")), products);
    expect(result.missing.map((item) => item.code)).toEqual(["0019"]);
    expect(result.partial).toBe(false);
    expect(result.removalsDefault).toBe(true);
  });

  it("file parziale (meno del 90% dei pubblicati): rimozione spenta con avviso", () => {
    const products = Array.from({ length: 10 }, (_, i) => existing(`00${10 + i}`));
    const result = plan(products.slice(0, 8).map((p) => line(p.code, p.description!, "Sì")), products);
    expect(result.missing).toHaveLength(2);
    expect(result.partial).toBe(true);
    expect(result.removalsDefault).toBe(false);
  });

  it("prodotti manuali o creati da DDT non entrano mai tra le rimozioni", () => {
    const result = plan(
      [line("0001", "PRODOTTO 0001", "Sì")],
      [existing("0001"), existing("00-005", { origin: "interno" }), existing("7001", { created_from_document_id: "ddt", last_sync_run_id: null })],
    );
    expect(result.missing).toEqual([]);
    expect(result.publishedNow).toBe(1);
  });

  it("codice di un prodotto non Danea o senza zeri iniziali: errore di riga, nessun doppione", () => {
    const parsed = parseDaneaSheet([HEADER, line("00-005", "INTERNO", "Sì"), line("263", "CICORIA", "Sì")]);
    const result = planSheetImport(parsed.rows, [existing("00-005", { origin: "interno" }), existing("0263")]);
    expect(result.create).toEqual([]);
    expect(result.errors.map((issue) => issue.line)).toEqual([2, 3]);
    expect(result.errors[1]?.reason).toContain("0263");
  });
});

describe("nota invio Danea vuoto", () => {
  const run = (started_at: string, received_count: number, over = {}) => ({ source: "postazione", mode: "incremental", outcome: "completato", received_count, started_at, ...over });
  it("ultimo invio incrementale con 0 prodotti: mostra anche l'ultimo con prodotti", () => {
    expect(emptyDaneaSendNote([run("2026-12-01T17:52:13Z", 0), run("2026-12-01T17:51:00Z", 0), run("2026-12-01T16:55:44Z", 95)])).toEqual({
      emptyAt: "2026-12-01T17:52:13Z",
      lastWithProductsAt: "2026-12-01T16:55:44Z",
    });
  });
  it("nessuna nota se l'ultimo invio aveva prodotti; le importazioni manuali non contano", () => {
    expect(emptyDaneaSendNote([run("2026-12-01T18:00:00Z", 3), run("2026-12-01T17:00:00Z", 0)])).toBeNull();
    expect(emptyDaneaSendNote([run("2026-12-01T19:00:00Z", 0, { source: "manuale" }), run("2026-12-01T18:00:00Z", 3)])).toBeNull();
  });
});
