import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { INCASSI_PDF_ENDPOINT, PDF_NOT_AVAILABLE, PDF_NOT_UPLOADED, PDF_RETRY, incassiPdfErrorMessage, isPdfNotUploaded, incassiPdfPayload, parseIncassiPdfResponse } from "@/lib/incassi/contabilita-pdf";
import type { ContabDoc, ContabPay, ContabSaldo } from "@/lib/incassi/contabilita-view";

export type MyContabilita = { available: boolean; documenti: ContabDoc[]; pagamenti: ContabPay[]; saldi: ContabSaldo[] };

/** Sola lettura con la sessione dell'utente: la RLS mostra solo il proprio codice cliente e mai i documenti annullati. */
export const getMyContabilita = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyContabilita> => {
    const sb = context.supabase;
    const [docs, pays, saldi] = await Promise.all([
      sb.from("hub_contab_documenti").select("documento_id, tipo, sottotipo, numero, anno, data, totale, pagato, residuo, abbuono, rettifiche, stato_pagamento, scadenza, fattura, destinazione, ha_pdf").eq("annullato", false).order("data", { ascending: false }).limit(3000),
      sb.from("hub_contab_pagamenti").select("pagamento_id, data, importo, metodo, documento").order("data", { ascending: false }).limit(3000),
      sb.from("hub_contab_saldi").select("saldo_id, luogo_id, luogo_nome, totale, saldo, credito, aggiornato_at").limit(500),
    ]);
    if (docs.error || pays.error || saldi.error) throw new Error("Dati in aggiornamento");
    const documenti = (docs.data ?? []) as unknown as ContabDoc[];
    const s = (saldi.data ?? []) as ContabSaldo[];
    return { available: documenti.length > 0 || s.length > 0, documenti, pagamenti: (pays.data ?? []) as unknown as ContabPay[], saldi: s };
  });

export type ContabPdfResult = { ok: true; url: string } | { ok: false; message: string; notUploaded?: boolean };

/** Chiede il link firmato soltanto per un documento del cliente autenticato; non salva né registra il link. */
export const getContabDocumentPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ documentoId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }): Promise<ContabPdfResult> => {
    const { data: codes, error: codesError } = await context.supabase.rpc("my_contab_customer_codes");
    if (codesError) return { ok: false, message: PDF_RETRY };
    const allowed = new Set((codes ?? []).map((row) => row.code.trim().toLowerCase()));

    // La RLS ripete lo stesso controllo: un documento altrui o annullato risulta assente.
    const { data: doc, error: docError } = await context.supabase.from("hub_contab_documenti")
      .select("documento_id, customer_code").eq("documento_id", data.documentoId).eq("annullato", false).maybeSingle();
    if (docError) return { ok: false, message: PDF_RETRY };
    if (!doc || !allowed.has(doc.customer_code.trim().toLowerCase())) return { ok: false, message: PDF_NOT_AVAILABLE };

    const key = process.env["TREVI_INCASSI_KEY"];
    if (!key) return { ok: false, message: PDF_RETRY };
    try {
      const response = await fetch(INCASSI_PDF_ENDPOINT, {
        method: "POST",
        headers: { "x-incassi-key": key, "Content-Type": "application/json" },
        body: JSON.stringify(incassiPdfPayload(doc.customer_code, doc.documento_id)),
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        if (isPdfNotUploaded(response.status)) return { ok: false, message: PDF_NOT_UPLOADED, notUploaded: true };
        return { ok: false, message: incassiPdfErrorMessage(response.status) };
      }
      const parsed = parseIncassiPdfResponse(await response.json());
      // Documento caricato in Incassi: chiude da sola l'eventuale richiesta aperta (solo server).
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.rpc("auto_close_contab_document_request", { _documento_id: doc.documento_id });
      } catch { /* la chiusura automatica non blocca il PDF */ }
      return { ok: true, url: parsed.url };
    } catch {
      return { ok: false, message: PDF_RETRY };
    }
  });

const docId = z.object({ documentoId: z.string().trim().min(1).max(120) }).strict();

export type MyDocRequest = { open: boolean; createdAt: string | null };

/** Richiesta aperta del cliente per quel documento (RLS: solo il proprio codice cliente). */
export const getMyDocumentRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => docId.parse(input))
  .handler(async ({ data, context }): Promise<MyDocRequest> => {
    const { data: row } = await context.supabase.from("hub_contab_doc_requests")
      .select("created_at").eq("documento_id", data.documentoId).eq("stato", "aperta").maybeSingle();
    return { open: !!row, createdAt: row?.created_at ?? null };
  });

export type RequestDocResult = { ok: true; createdAt: string; already: boolean } | { ok: false; message: string };

/** Crea la richiesta di caricamento: il database verifica proprietà, unicità e limite giornaliero. */
export const requestContabDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => docId.parse(input))
  .handler(async ({ data, context }): Promise<RequestDocResult> => {
    const { data: res, error } = await context.supabase.rpc("request_contab_document", { _documento_id: data.documentoId });
    if (error) {
      const m = error.message.includes("limite") ? "Hai raggiunto il limite di richieste per oggi" : error.message.includes("non disponibile") ? "Documento non disponibile" : "Riprova tra poco";
      return { ok: false, message: m };
    }
    const r = res as { status: string; created_at: string };
    return { ok: true, createdAt: r.created_at, already: r.status === "gia_inviata" };
  });

export type SellerDocRequest = { id: string; createdAt: string; customerName: string; documento: string | null };

export const listSellerDocumentRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SellerDocRequest[]> => {
    const { data, error } = await context.supabase.rpc("list_seller_document_requests");
    if (error) throw new Error("Richieste non disponibili");
    return (data ?? []).map((r) => ({ id: r.id, createdAt: r.created_at, customerName: r.customer_name, documento: r.documento }));
  });

export const closeDocumentRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("close_contab_document_request", { _id: data.id });
    if (error) throw new Error("Richiesta non trovata");
    return { ok: true };
  });
