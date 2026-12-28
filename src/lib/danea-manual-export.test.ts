import { describe, expect, it } from "vitest";
import {
  buildDaneaOrdersXml,
  daneaPreparedNote,
  type DaneaOrderCandidate,
  type DaneaOrderLine,
} from "./danea-orders-xml";
import {
  DANEA_OTHER_ARCHIVE,
  DANEA_STAMP,
  daneaDownloadedLabel,
  daneaFileName,
  planDaneaFile,
} from "./danea-manual-export";
import { preparationToComplete, preparationToSendDanea, withDaneaState } from "./preparation";

const line = (over: Partial<DaneaOrderLine> = {}): DaneaOrderLine => ({
  item_id: "i1",
  seller_code: "ZUC",
  description: "Zucchine",
  quantity: 9,
  unit: "kg",
  price: null,
  price_unit: "kg",
  vat_code: "4",
  vat_perc: 4,
  notes: null,
  ...over,
});
const order = (over: Partial<DaneaOrderCandidate> = {}): DaneaOrderCandidate => ({
  order_id: "o1",
  number: "ORD-2026-00012",
  danea_number: 41,
  sent_at: "2026-12-27T08:00:00Z",
  order_date: "2026-12-27",
  delivery_date: "2026-12-28",
  delivery_time_from: null,
  delivery_time_to: null,
  delivery_address_text: null,
  notes: null,
  buyer_name: "Bar Prova",
  customer: {
    code: "C001", name: "Bar Prova", address: null, postcode: null, city: null, province: null,
    country: null, fiscal_code: null, vat_code: null, email: null, phone: null, sdi_code: null,
    pec: null, archive_ok: true,
  },
  lines: [line()],
  ...over,
});

describe("Esporta file Danea", () => {
  it("riga lavorata: esce il preparato e la nota dice quanto era ordinato", () => {
    const worked = line({ quantity: 6.5, unit: "kg", ordered_quantity: 9, ordered_unit: "kg" });
    expect(daneaPreparedNote(worked)).toBe("ordinato 9 kg");
    const xml = buildDaneaOrdersXml(null, [order({ lines: [worked] })]).xml;
    expect(xml).toContain("<Qty>6.5</Qty>");
    expect(xml).toContain("<Notes>ordinato 9 kg – ");
  });

  it("riga non toccata: esce la quantità ordinata con la nota breve di sempre", () => {
    expect(daneaPreparedNote(line())).toBe("9 kg");
    expect(buildDaneaOrdersXml(null, [order()]).xml).toContain("<Qty>9</Qty>");
  });

  it("riga «Aggiunto»: entra nel file con la sua nota", () => {
    const added = line({ item_id: "a1", seller_code: "CIP", description: "Cipolle", quantity: 2, added: true });
    const xml = buildDaneaOrdersXml(null, [order({ lines: [line(), added] })]).xml;
    expect(xml).toContain("<Code>CIP</Code>");
    expect(xml).toContain("<Notes>Aggiunto in preparazione – ");
  });

  it("stesso numero Danea anche al riscarico, che conserva il formato del primo scarico", () => {
    const worked = line({ quantity: 6.5, ordered_quantity: 9, ordered_unit: "kg" });
    const first = buildDaneaOrdersXml(null, [order({ lines: [worked] })]).xml;
    const again = buildDaneaOrdersXml(null, [
      order({ lines: [worked], already_exported: true, legacy_format: false }),
    ]).xml;
    expect(again).toBe(first);
    expect(first).toContain("<Number>41</Number>");
  });

  it("ordini scaricati con la regola di prima: riscarico senza prefisso, come prima", () => {
    const xml = buildDaneaOrdersXml(null, [order({ already_exported: true })]).xml;
    expect(xml).not.toContain("<Notes>9 kg");
  });

  it("riepilogo: un ordine con un controllo non superato resta fuori, gli altri escono", () => {
    const plan = planDaneaFile([
      order(),
      order({ order_id: "o2", customer: null }),
      order({ order_id: "o3", incomplete: true, downloaded_at: "2026-12-27T06:40:00Z", download_kind: "file" }),
    ]);
    expect(plan.validIds).toEqual(["o1", "o3"]);
    expect(plan.rows[1]?.reasons.length).toBeGreaterThan(0);
    expect(plan.rows[2]).toMatchObject({ incomplete: true, downloadKind: "file" });
    expect(plan.redownloads).toBe(1);
  });

  it("un file vale per un solo archivio Danea", () => {
    const plan = planDaneaFile([order({ archive_id: "a" }), order({ order_id: "o2", archive_id: "b" })]);
    expect(plan.validIds).toEqual(["o1"]);
    expect(plan.rows[1]?.reasons).toContain(DANEA_OTHER_ARCHIVE);
  });

  it("nome del file con estensione .DefXml e ora italiana", () => {
    expect(daneaFileName(new Date("2026-12-28T06:40:00Z"))).toBe("ordini-danea-20261228-0740.DefXml");
    expect(daneaDownloadedLabel("2026-12-28T06:40:00Z")).toBe("28/12 07:40");
  });
});

describe("Preparazione: timbro e tab «Da inviare a Danea»", () => {
  const prep = (stage: string, over: Record<string, unknown> = {}) => ({
    stage, readyAt: null, hasDdt: false, assignedMemberId: null, exportedAt: null,
    daneaRedownload: false,
    lines: [{ state: "pending", prepared: null, added: false }],
    ...over,
  }) as never;

  it("il timbro dice «DA COMPLETARE» e vale solo a preparazione iniziata e non conclusa", () => {
    expect(DANEA_STAMP).toBe("DA COMPLETARE");
    expect(preparationToComplete(prep("da_preparare"))).toBe(false);
    expect(preparationToComplete(prep("in_lavorazione"))).toBe(true);
    expect(preparationToComplete(prep("pronto"))).toBe(false);
  });

  it("nella tab: pronti non ancora scaricati e ordini da riscaricare; dopo lo scarico escono", () => {
    expect(preparationToSendDanea(prep("pronto"))).toBe(true);
    expect(preparationToSendDanea(prep("in_lavorazione"))).toBe(false);
    expect(preparationToSendDanea(prep("pronto", { exportedAt: "2026-12-28T06:40:00Z" }))).toBe(false);
    expect(preparationToSendDanea(prep("in_lavorazione", { exportedAt: "2026-12-28T06:40:00Z", daneaRedownload: true }))).toBe(true);
  });

  it("«Da riscaricare» solo per un ordine già scaricato", () => {
    const bundle = { orders: [{ id: "o1", exportedAt: null }, { id: "o2", exportedAt: "2026-12-28T06:40:00Z" }] } as never;
    const out = withDaneaState(bundle, [
      { orderId: "o1", kind: "file", redownload: true },
      { orderId: "o2", kind: "automatico", redownload: true },
    ]);
    expect(out.orders.map((o) => o.daneaRedownload)).toEqual([false, true]);
    expect(out.orders[1]?.daneaKind).toBe("automatico");
  });
});
