import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { extractOrderRef, mergeDocument, normalizeLines, resolveDocType, resolveOrderLink } from "@/lib/incassi/incassi-link";
import { IncassiDocumentBody } from "@/lib/incassi/incassi-document-schema";

const source = "trevi_incassi";

export type SaveIncassiDocumentResult =
  | { status: "collegato"; orderNumber: string | null }
  | { status: "da_controllare"; reason: string }
  | { status: "gia_presente" }
  | { status: "cliente_non_collegato" }
  | { status: "dati_non_validi"; details: string[] }
  | { status: "errore_interno" };

/** Unica procedura di salvataggio usata sia dal push pubblico sia dal prelievo manuale. */
export async function saveIncassiDocument(
  seller: string,
  raw: unknown,
  options: { insertOnly?: boolean; requireLinkedCustomer?: boolean } = {},
): Promise<SaveIncassiDocumentResult> {
  const parsed = IncassiDocumentBody.safeParse(raw);
  if (!parsed.success) {
    return { status: "dati_non_validi", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  }
  const b = parsed.data;

  const { data: existing, error: readErr } = await supabaseAdmin.from("supplier_delivery_documents")
    .select("doc_type, doc_number, doc_date, customer_code, notes_raw, prepared_at, in_carico_at, consegna_stato, consegna_at, lines")
    .eq("source", source).eq("external_id", b.external_id).maybeSingle();
  if (readErr) return { status: "errore_interno" };
  // Il prelievo manuale non aggiorna mai un documento esistente: in particolare non tocca i DDT già abbinati.
  if (existing && options.insertOnly) return { status: "gia_presente" };

  if (options.requireLinkedCustomer) {
    const { data: relation, error: relationError } = await supabaseAdmin.rpc("_incassi_doc_relation", {
      _seller: seller,
      _customer_code: b.customer_code ?? "",
    });
    if (relationError) return { status: "errore_interno" };
    if (!relation) return { status: "cliente_non_collegato" };
  }

  const docType = resolveDocType(existing as never, b.doc_type);
  if (!docType) return { status: "dati_non_validi", details: ["doc_type: obbligatorio per un documento nuovo"] };

  const { data: units } = await supabaseAdmin.from("units_of_measure").select("code").eq("company_id", seller);
  const known = (units ?? []).map((u) => String((u as { code: string }).code));
  const merged = mergeDocument(existing as never, {
    doc_type: docType,
    doc_number: b.doc_number ?? null,
    doc_date: b.doc_date ?? null,
    customer_code: b.customer_code ?? null,
    notes_raw: b.notes ?? null,
    prepared_at: b.prepared_at ?? null,
    in_carico_at: b.in_carico_at ?? null,
    consegna_stato: b.consegna?.stato ?? null,
    consegna_at: b.consegna?.at ?? null,
    lines: b.lines ? normalizeLines(b.lines, known) : [],
  });

  const orderRef = extractOrderRef(merged.notes_raw);
  let candidates: { order_id: string; buyer_company_id: string }[] = [];
  if (merged.customer_code?.trim() && orderRef) {
    const { data, error } = await supabaseAdmin.rpc("incassi_find_orders", {
      _seller: seller,
      _customer_code: merged.customer_code,
      _order_ref: orderRef,
    });
    if (error) return { status: "errore_interno" };
    candidates = data ?? [];
  }
  const link = resolveOrderLink(merged.customer_code, orderRef, candidates);
  const payload = {
    source,
    external_id: b.external_id,
    seller_company_id: seller,
    ...merged,
    lines: merged.lines as never,
    order_ref: orderRef,
    purchase_order_id: link.orderId,
    buyer_company_id: link.buyerCompanyId,
    link_status: link.status,
    link_reason: link.reason,
    has_lines_to_review: merged.lines.some((l) => l.needs_review),
    updated_at: new Date().toISOString(),
  };

  if (options.insertOnly) {
    const { error } = await supabaseAdmin.from("supplier_delivery_documents").insert(payload);
    // Un push concorrente può aver inserito lo stesso external_id dopo la lettura: non lo sovrascriviamo.
    if (error?.code === "23505") return { status: "gia_presente" };
    if (error) return { status: "errore_interno" };
  } else {
    const { error } = await supabaseAdmin.from("supplier_delivery_documents")
      .upsert(payload, { onConflict: "source,external_id" });
    if (error) return { status: "errore_interno" };
  }

  if (link.status === "collegato") return { status: "collegato", orderNumber: orderRef };
  return { status: "da_controllare", reason: link.reason };
}
