import { describe, expect, test } from "vitest";

import { INCASSI_PDF_ENDPOINT, PDF_NOT_AVAILABLE, PDF_RETRY, incassiPdfErrorMessage, incassiPdfPayload, parseIncassiPdfResponse } from "./contabilita-pdf";

describe("PDF documento da Trevi Incassi", () => {
  test("usa soltanto l'endpoint concordato", () => {
    expect(INCASSI_PDF_ENDPOINT).toBe("https://trevi-incassi.lovable.app/api/public/hub/pdf");
  });

  test("il body contiene esattamente codice cliente e documento", () => {
    expect(incassiPdfPayload("C01", "2bf30346-b0e9-4f3b-b5d3-f35f72a0280a")).toEqual({
      codice_cliente: "C01",
      documento_id: "2bf30346-b0e9-4f3b-b5d3-f35f72a0280a",
    });
  });

  test("accetta un link firmato HTTPS con scadenza", () => {
    expect(parseIncassiPdfResponse({ url: "https://example.com/documento-firmato", scade_tra: 300 }))
      .toEqual({ url: "https://example.com/documento-firmato", scade_tra: 300 });
  });

  test("rifiuta percorsi di file, link non HTTPS e campi non previsti", () => {
    expect(() => parseIncassiPdfResponse({ url: "/bucket/documento.pdf", scade_tra: 300 })).toThrow();
    expect(() => parseIncassiPdfResponse({ url: "http://example.com/documento", scade_tra: 300 })).toThrow();
    expect(() => parseIncassiPdfResponse({ url: "https://example.com/documento", scade_tra: 300, path: "interno" })).toThrow();
  });

  test("404 e indisponibilità hanno i messaggi richiesti", () => {
    expect(incassiPdfErrorMessage(404)).toBe(PDF_NOT_AVAILABLE);
    expect(incassiPdfErrorMessage(429)).toBe(PDF_RETRY);
    expect(incassiPdfErrorMessage(503)).toBe(PDF_RETRY);
    expect(incassiPdfErrorMessage(400)).toBe(PDF_RETRY);
    expect(incassiPdfErrorMessage(401)).toBe(PDF_RETRY);
  });
});
