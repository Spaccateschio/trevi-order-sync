import { parseCsv, type SheetFormat } from "./danea-sheet";

/**
 * Legge il file scelto e restituisce le celle come testo (così i codici con zeri
 * iniziali restano tali quando Danea li esporta come testo).
 * La libreria per .ods/.xlsx viene caricata solo quando serve.
 */
export async function readSheetMatrix(buffer: ArrayBuffer, format: SheetFormat): Promise<string[][]> {
  if (format === "csv") {
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      // Danea su Windows esporta in genere con la codifica dell'Europa occidentale.
      text = new TextDecoder("windows-1252").decode(buffer);
    }
    return parseCsv(text);
  }
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(new Uint8Array(buffer), { type: "array" });
  const name = workbook.SheetNames[0];
  const sheet = name ? workbook.Sheets[name] : undefined;
  if (!sheet) throw new Error("Il file non contiene fogli");
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "", blankrows: false });
  return matrix.map((row) => row.map((cell) => String(cell ?? "")));
}
