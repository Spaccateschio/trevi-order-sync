import {
  preparationAddressLabel,
  preparationCardTone,
  preparationMissingAmount,
  preparationOriginLines,
  preparationStatus,
  preparationWeighingLabel,
  type PreparationBundle,
  type PreparationOrder,
} from "@/lib/preparation";
import { preparationDeliveryLine } from "@/lib/preparation-days";

const PRINT_STATE = { todo: "Da preparare", partial: "Parziale", done: "Completato", unavailable: "NON DISPONIBILE", finished: "Non ne ho altro" } as const;
const esc = (value: unknown) =>
  String(value ?? "—").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
const number = (value: number | null) =>
  value === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(value);
export function preparationPrintHtml(
  orders: PreparationOrder[],
  members: PreparationBundle["members"],
) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Preparazione ordini — Trevi Fruit</title>
  <style>@page{margin:14mm}body{font-family:system-ui,sans-serif;color:CanvasText;background:Canvas;margin:0}section{break-after:page}section:last-child{break-after:auto}h1{font-size:18pt}p{font-size:11pt}table{width:100%;border-collapse:collapse}th,td{border:1px solid currentColor;padding:6px;text-align:left;font-size:11pt;overflow-wrap:break-word}tr{break-inside:avoid}thead{display:table-header-group}.missing{font-weight:700}.product-code{font-size:9pt}</style></head><body>${orders.map((o) => `<section><h1>${esc(o.customer)} — ${esc(o.number)}</h1><p>Consegna: ${esc(preparationDeliveryLine(o))}</p><p>${esc(preparationAddressLabel(o))}</p><p>${preparationStatus(o)} · Preparatore: ${esc(members.find((m) => m.id === o.assignedMemberId)?.name ?? "Non assegnato")}</p>${o.notes ? `<p><strong>Nota del cliente:</strong> ${esc(o.notes)}</p>` : ""}<table><thead><tr><th>Prodotto</th><th>Ordinato</th><th>Preparato</th><th>Mancante</th><th>Peso kg</th><th>Da dove viene</th><th>Stato</th></tr></thead><tbody>${o.lines.map((l) => `<tr class="${l.state === "missing" ? "missing" : ""}"><td>${esc(l.name)}${l.added ? " <strong>(aggiunto)</strong>" : ""}${l.code ? `<br><span class="product-code">Codice: ${esc(l.code)}</span>` : ""}${l.notes ? `<br>Nota: ${esc(l.notes)}` : ""}${l.preparerNote ? `<br>Nota interna: ${esc(l.preparerNote)}` : ""}</td><td>${number(l.requested)} ${esc(l.orderUnit ?? l.unit)}</td><td>${l.state === "confirmed" && l.prepared !== null ? `${number(l.prepared)} ${esc(l.unit)}` : "—"}</td><td>${l.state === "missing" ? "Tutto" : (preparationMissingAmount(l) ?? 0) > 0 ? `${number(preparationMissingAmount(l))} ${esc(l.unit)}` : "—"}</td><td>${l.weighing?.grossKg != null && l.state === "confirmed" ? esc(preparationWeighingLabel(l.weighing, l.weight)) : number(l.weight)}</td><td>${preparationOriginLines(l.origins).map(esc).join("<br>") || "—"}</td><td>${l.sourceChanged ? "Ordine modificato — da verificare" : esc(l.outcome === "resume" ? "Da riprendere" : l.outcome === "replace" ? "Da sostituire" : PRINT_STATE[preparationCardTone(l)])}</td></tr>`).join("")}</tbody></table><p>Trevi Fruit · Dati di preparazione salvati${o.exportedAt ? " · Scaricato da Danea" : ""}</p></section>`).join("")}</body></html>`;
}
export function printPreparation(
  orders: PreparationOrder[],
  members: PreparationBundle["members"],
) {
  if (!orders.length) return;
  printHtml(preparationPrintHtml(orders, members));
}
/** Apre la finestra di stampa del dispositivo per una pagina già pronta. */
export function printHtml(html: string) {
  const isTouch = window.matchMedia?.("(pointer: coarse)").matches;
  // Su telefoni/tablet la stampa da iframe nascosto spesso non parte: si apre una finestra.
  if (isTouch) {
    const popup = window.open("", "_blank");
    if (popup) {
      popup.document.open();
      popup.document.write(
        html.replace("</body>", "<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body>"),
      );
      popup.document.close();
      return;
    }
  }
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  const cleanup = () => frame.remove();
  frame.contentWindow?.addEventListener("afterprint", cleanup);
  window.setTimeout(cleanup, 60000);
  window.setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  }, 300);
}
