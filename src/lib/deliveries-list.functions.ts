import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isDay, type DeliveryDoc } from "@/lib/deliveries-list";

const PAGE = 1000;
const MAX_PAGES = 5;

/**
 * Elenco Consegne di un giorno: sola lettura, sempre con la sessione dell'utente.
 * L'RLS dei documenti (membro dell'azienda fornitrice) e quella delle aziende decidono cosa si vede; nessuna scrittura e nessuna chiamata verso Incassi.
 */
export const getDeliveriesOfDay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyId: z.string().uuid(), day: z.string().refine(isDay, "Data non valida") }).parse(input))
  .handler(async ({ data, context }): Promise<DeliveryDoc[]> => {
    const db = context.supabase;
    const { data: member, error: memberError } = await db.rpc("is_company_member", { _company_id: data.companyId });
    if (memberError || !member) throw new Error("Consegne riservate all'azienda");

    const rows = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const { data: chunk, error } = await db
        .from("supplier_delivery_documents")
        .select("id, doc_type, doc_number, doc_date, customer_code, buyer_company_id, purchase_order_id, link_status, prepared_at, in_carico_at, consegna_stato, consegna_at")
        .eq("seller_company_id", data.companyId)
        .eq("doc_date", data.day)
        .order("doc_number", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw new Error("Non è stato possibile leggere le consegne");
      rows.push(...(chunk ?? []));
      if ((chunk?.length ?? 0) < PAGE) break;
    }

    const buyerIds = [...new Set(rows.flatMap((r) => (r.buyer_company_id ? [r.buyer_company_id] : [])))];
    const names = new Map<string, string>();
    if (buyerIds.length) {
      // Se il nome non è leggibile per l'utente resta il codice cliente.
      const { data: companies } = await db.from("companies").select("id, legal_name").in("id", buyerIds);
      for (const company of companies ?? []) names.set(company.id, company.legal_name);
    }

    return rows.map((r) => ({
      id: r.id,
      docType: r.doc_type,
      docNumber: r.doc_number,
      docDate: r.doc_date,
      customerCode: r.customer_code,
      buyerName: r.buyer_company_id ? (names.get(r.buyer_company_id) ?? null) : null,
      purchaseOrderId: r.purchase_order_id,
      linkStatus: r.link_status,
      preparedAt: r.prepared_at,
      inCaricoAt: r.in_carico_at,
      consegnaStato: r.consegna_stato,
      consegnaAt: r.consegna_at,
    }));
  });
