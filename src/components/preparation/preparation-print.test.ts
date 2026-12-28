import { describe, expect, it } from "vitest";
import type { PreparationLine, PreparationOrder } from "@/lib/preparation";
import { preparationPrintHtml } from "./preparation-print";

const id = "00000000-0000-4000-8000-000000000001";
const line: PreparationLine = {
  id,
  name: "Limoni",
  code: "LIM-01",
  requested: 10,
  unit: "kg",
  unitId: id,
  notes: null,
  sellerProductId: null,
  prepared: 10,
  weight: 10,
  state: "confirmed",
  version: 0,
  confirmedBy: null,
  confirmedAt: null,
  sourceChanged: false,
};
const order: PreparationOrder = {
  id,
  number: "TEST",
  customer: "Cliente",
  deliveryDate: null,
  timeFrom: null,
  timeTo: null,
  address: null,
  notes: null,
  exportedAt: null,
  status: "inviato",
  sourceSignature: "a".repeat(32),
  version: 0,
  assignedMemberId: null,
  readyAt: null,
  lines: [line],
  events: [],
};

describe("Stampa Preparazione", () => {
  it("mostra il codice del prodotto e il codice di provenienza", () => {
    const html = preparationPrintHtml(
      [
        {
          ...order,
          lines: [
            {
              ...line,
              origins: [
                {
                  lotId: null,
                  supplierId: null,
                  supplierName: "Garbaglia",
                  code: "R-261226-001",
                  quantity: null,
                  proposed: false,
                  generated: true,
                },
              ],
            },
          ],
        },
      ],
      [],
    );
    expect(html).toContain('Codice: LIM-01');
    expect(html).toContain("Garbaglia · R-261226-001");
  });

  it("non scrive un codice vuoto quando il prodotto non ne ha uno", () => {
    const html = preparationPrintHtml([{ ...order, lines: [{ ...line, code: null }] }], []);
    expect(html).not.toContain("Codice: —");
  });
});

it("stampa l'indirizzo solo ordine in modo riconoscibile", () => {
  const html = preparationPrintHtml([{ ...order, address: "Via Prova 42, Roma", addressKind: "solo_ordine" }], []);
  expect(html).toContain("Indirizzo solo per quest&#39;ordine: Via Prova 42, Roma");
});
