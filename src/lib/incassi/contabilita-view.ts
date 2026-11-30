/** Regole pure di presentazione della pagina Documenti e fatture (nessun dato interno). */
export type ContabDoc = {
  documento_id: string; tipo: string | null; sottotipo: string | null; numero: string | null; anno: number | null; data: string | null;
  totale: number | null; pagato: number | null; residuo: number | null; abbuono: number | null; rettifiche: number | null;
  stato_pagamento: string | null; scadenza: string | null;
  fattura: { id: string; numero: string; anno: number; data: string } | null;
  destinazione: { id: string; nome: string; indirizzo: string | null } | null;
  ha_pdf?: boolean | null;
};
export type ContabPay = { pagamento_id: string; data: string | null; importo: number | null; metodo: string | null; documento: { id: string; tipo: string; numero: string; anno: number; data: string } | null };
export type ContabSaldo = { saldo_id: string; luogo_id: string | null; luogo_nome: string | null; totale: boolean; saldo: number | null; credito: number | null; aggiornato_at: string | null };
export type Period = "mese" | "mese_scorso" | "anno" | "altro" | "tutti";

export const shortDate = (d: string) => { const [y, m, g] = d.slice(0, 10).split("-"); return `${g}/${m}/${y?.slice(2)}`; };

export function paymentsFor(docId: string, pays: ContabPay[]) { return pays.filter((p) => p.documento?.id === docId); }

/** Testo di stato della riga DDT. */
export function docStatus(d: ContabDoc, pays: ContabPay[]): string {
  if (d.fattura) return `→ Fatt. ${d.fattura.numero} del ${shortDate(d.fattura.data)}`;
  if (d.stato_pagamento === "pagato") {
    const m = paymentsFor(d.documento_id, pays)[0]?.metodo;
    return m ? `Pagato · ${m}` : "Pagato";
  }
  if (d.stato_pagamento === "parziale") return "Pagato in parte";
  if (d.stato_pagamento === "fine_mese") return "Fine mese";
  return "Da pagare";
}

export function inPeriod(date: string | null, p: Period, today: Date): boolean {
  if (p === "tutti") return true;
  if (!date) return p === "altro";
  const [y, m] = date.split("-").map(Number) as [number, number];
  const ty = today.getFullYear(), tm = today.getMonth() + 1;
  const prevY = tm === 1 ? ty - 1 : ty, prevM = tm === 1 ? 12 : tm - 1;
  const cur = y === ty && m === tm, prev = y === prevY && m === prevM;
  if (p === "mese") return cur;
  if (p === "mese_scorso") return prev;
  if (p === "anno") return y === ty && !cur && !prev;
  return y !== ty && !prev;
}

export const isSummaryInvoice = (d: ContabDoc) => d.sottotipo === "fattura_riepilogativa";
export const isInvoice = (d: ContabDoc) => d.tipo === "I" && d.sottotipo !== "nota_credito";
export const isOpen = (d: ContabDoc) => (d.residuo ?? 0) > 0.005 && d.stato_pagamento !== "pagato";

/** Saldo totale cliente: null se non ancora arrivato (mai 0 inventato). */
export function customerTotal(saldi: ContabSaldo[]): number | null {
  const t = saldi.find((s) => s.totale);
  return t && typeof t.saldo === "number" ? t.saldo : null;
}

/** Riepilogo per destinazione per la vista Saldo e riscontri. */
export function byDestination(docs: ContabDoc[], saldi: ContabSaldo[]) {
  const map = new Map<string, { id: string; nome: string; documenti: number; totale: number; pagato: number; saldo: number | null }>();
  for (const d of docs) {
    const id = d.destinazione?.id ?? "-"; const nome = d.destinazione?.nome ?? "Senza destinazione";
    const r = map.get(id) ?? { id, nome, documenti: 0, totale: 0, pagato: 0, saldo: null };
    r.documenti += 1; r.totale = round(r.totale + (d.totale ?? 0)); r.pagato = round(r.pagato + (d.pagato ?? 0));
    map.set(id, r);
  }
  for (const s of saldi) if (!s.totale && s.luogo_id && map.has(s.luogo_id)) map.get(s.luogo_id)!.saldo = s.saldo;
  return [...map.values()];
}
const round = (n: number) => Math.round(n * 100) / 100;
