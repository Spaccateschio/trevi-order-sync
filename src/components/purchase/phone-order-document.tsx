import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { phoneDocLines, phoneDocTotal, phoneOrderHeading, type PhoneOrderDocument } from "./phone-order-presentation";

const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const qtyFmt = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 });

/** Read-only DDT of phone orders (phone_order_document); empty map for normal orders. */
export function usePhoneOrderDocuments(orderIds: string[]) {
  return useQuery({
    queryKey: ["phone-order-document", orderIds.join(",")],
    enabled: orderIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("phone_order_document", { _order_ids: orderIds });
      if (error) throw new Error(error.message);
      return new Map<string, PhoneOrderDocument>((data ?? []).map((d) => [d.order_id, { ...d, lines: phoneDocLines(d.lines) }]));
    },
  });
}

/** Phone-order exception: DDT prices and amounts are shown (owner-approved). */
export function PhoneOrderDocumentBlock({ doc }: { doc: PhoneOrderDocument }) {
  const total = phoneDocTotal(doc.lines);
  return <section className="space-y-2">
    <h3 className="text-sm font-semibold">{phoneOrderHeading(doc)}</h3>
    {doc.lines.length ? <ul className="divide-y rounded-md border">
      {doc.lines.map((l, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2 text-sm">
        <div className="min-w-0">
          {l.description ? <p className="break-words font-medium">{l.description}</p> : null}
          {l.customerProductCode ? <p className="text-xs text-muted-foreground">Cod. {l.customerProductCode}</p> : null}
          <p className="text-xs text-muted-foreground">
            {l.qty != null ? `${qtyFmt.format(l.qty)}${l.um ? ` ${l.um}` : ""}` : null}
            {l.price != null ? `${l.qty != null ? " · " : ""}${eur.format(l.price)}${l.um ? `/${l.um}` : ""}` : null}
          </p>
        </div>
        {l.total != null ? <p className="shrink-0 font-medium">{eur.format(l.total)}</p> : null}
      </li>)}
    </ul> : null}
    {total != null ? <p className="flex justify-between text-sm font-semibold"><span>Totale documento</span><span>{eur.format(total)}</span></p> : null}
  </section>;
}
