import { expect, test } from "vitest";
import { isPdfNotUploaded, pdfInitialState } from "./contabilita-pdf";

test("404 = documento non ancora caricato", () => {
  expect(isPdfNotUploaded(404)).toBe(true);
  expect(isPdfNotUploaded(429)).toBe(false);
});
test("ha_pdf decide lo stato iniziale", () => {
  expect(pdfInitialState(false)).toBe("missing");
  expect(pdfInitialState(true)).toBe("download");
  expect(pdfInitialState(null)).toBe("try");
  expect(pdfInitialState(undefined)).toBe("try");
});
