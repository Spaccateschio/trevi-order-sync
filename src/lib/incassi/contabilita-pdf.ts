import { z } from "zod";

export const INCASSI_PDF_ENDPOINT = "https://trevi-incassi.lovable.app/api/public/hub/pdf";
export const PDF_NOT_AVAILABLE = "PDF non disponibile per questo documento";
export const PDF_RETRY = "Riprova tra poco";
export const PDF_NOT_UPLOADED = "Documento non ancora caricato";

/** 404 di Incassi = documento senza file: il cliente può chiederne il caricamento. */
export function isPdfNotUploaded(status: number): boolean {
  return status === 404;
}

/** ha_pdf: false → non caricato subito; true → Scarica PDF; null/assente → si prova il link. */
export function pdfInitialState(haPdf: boolean | null | undefined): "missing" | "download" | "try" {
  if (haPdf === false) return "missing";
  if (haPdf === true) return "download";
  return "try";
}

const incassiPdfResponseSchema = z.object({
  url: z.string().url().refine((value) => value.startsWith("https://"), "Il link deve usare HTTPS"),
  scade_tra: z.number().int().positive(),
}).strict();

/** Accetta soltanto il contratto 200 previsto: nessun percorso file o altro campo arriva al browser. */
export function parseIncassiPdfResponse(value: unknown) {
  return incassiPdfResponseSchema.parse(value);
}

export function incassiPdfErrorMessage(status: number): string {
  if (status === 404) return PDF_NOT_AVAILABLE;
  return PDF_RETRY;
}

/** Body strict concordato con Incassi: esattamente questi due campi. */
export function incassiPdfPayload(customerCode: string, documentoId: string) {
  return { codice_cliente: customerCode, documento_id: documentoId };
}
