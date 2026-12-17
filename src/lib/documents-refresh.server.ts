import { INCASSI_DDT_ENDPOINT, PulledDdtResponse } from "@/lib/incassi/ddt-import";
import { documentsForCodes, refreshPeriod } from "@/lib/documents-freshness";

export type PullOutcome = { ok: true; created: number } | { ok: false };

/**
 * Una sola domanda al percorso di prelievo già esistente (lo stesso di pullIncassiDdt), dal giorno dell'ultimo documento salvato a oggi.
 * Si salvano solo i documenti dei codici cliente indicati e solo se nuovi (insertOnly): nulla di già presente viene modificato.
 */
export async function pullNewDocuments(input: {
  seller: string;
  key: string;
  codes: readonly string[];
  since: string | null;
  today: string;
  fetcher?: typeof fetch;
}): Promise<PullOutcome> {
  const period = refreshPeriod(input.since, input.today);
  let payload: unknown;
  try {
    const response = await (input.fetcher ?? fetch)(INCASSI_DDT_ENDPOINT, {
      method: "POST",
      headers: { "x-incassi-key": input.key, "Content-Type": "application/json" },
      body: JSON.stringify(period),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { ok: false };
    payload = await response.json();
  } catch {
    return { ok: false };
  }
  const parsed = PulledDdtResponse.safeParse(payload);
  if (!parsed.success) return { ok: false };

  const { saveIncassiDocument } = await import("@/lib/incassi/documents.server");
  let created = 0;
  for (const document of documentsForCodes(parsed.data.documenti, input.codes)) {
    const result = await saveIncassiDocument(input.seller, document, { insertOnly: true, requireLinkedCustomer: true });
    if (result.status === "collegato" || result.status === "da_controllare") created += 1;
    else if (result.status !== "gia_presente" && result.status !== "cliente_non_collegato") return { ok: false };
  }
  return { ok: true, created };
}
