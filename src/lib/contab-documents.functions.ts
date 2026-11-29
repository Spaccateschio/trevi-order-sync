import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ContabDoc, ContabPay, ContabSaldo } from "@/lib/incassi/contabilita-view";

export type MyContabilita = { available: boolean; documenti: ContabDoc[]; pagamenti: ContabPay[]; saldi: ContabSaldo[] };

/** Sola lettura con la sessione dell'utente: la RLS mostra solo il proprio codice cliente e mai i documenti annullati. */
export const getMyContabilita = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyContabilita> => {
    const sb = context.supabase;
    const [docs, pays, saldi] = await Promise.all([
      sb.from("hub_contab_documenti").select("documento_id, tipo, sottotipo, numero, anno, data, totale, pagato, residuo, abbuono, rettifiche, stato_pagamento, scadenza, fattura, destinazione").eq("annullato", false).order("data", { ascending: false }).limit(3000),
      sb.from("hub_contab_pagamenti").select("pagamento_id, data, importo, metodo, documento").order("data", { ascending: false }).limit(3000),
      sb.from("hub_contab_saldi").select("saldo_id, luogo_id, luogo_nome, totale, saldo, credito, aggiornato_at").limit(500),
    ]);
    if (docs.error || pays.error || saldi.error) throw new Error("Dati in aggiornamento");
    const documenti = (docs.data ?? []) as unknown as ContabDoc[];
    const s = (saldi.data ?? []) as ContabSaldo[];
    return { available: documenti.length > 0 || s.length > 0, documenti, pagamenti: (pays.data ?? []) as unknown as ContabPay[], saldi: s };
  });
