-- Chiusura automatica dopo 1 ora dalla consegna (strada A: attore «sistema» nelle funzioni del carico).
-- Il flag app.system_receipt_order vale solo dentro la transazione di auto_close_delivered_orders e solo
-- senza utente collegato: con un utente (auth.uid() valorizzato) il comportamento manuale è identico a prima.
CREATE OR REPLACE FUNCTION public._system_receipt_order() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT CASE WHEN auth.uid() IS NULL THEN NULLIF(current_setting('app.system_receipt_order', true), '')::uuid END
$fn$;
CREATE OR REPLACE FUNCTION public._system_receipt_company(_company_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.purchase_orders o
                  WHERE o.id = public._system_receipt_order() AND o.company_id = _company_id)
$fn$;
REVOKE ALL ON FUNCTION public._system_receipt_order() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._system_receipt_company(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._system_receipt_order() TO service_role;
GRANT EXECUTE ON FUNCTION public._system_receipt_company(uuid) TO service_role;

-- Attivazione per azienda fornitrice: nessuna riga o activated_at NULL = regola spenta.
CREATE TABLE public.delivery_auto_close_settings (
  seller_company_id uuid PRIMARY KEY REFERENCES public.companies(id),
  activated_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.delivery_auto_close_settings TO authenticated;
GRANT ALL ON public.delivery_auto_close_settings TO service_role;
ALTER TABLE public.delivery_auto_close_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY delivery_auto_close_settings_read ON public.delivery_auto_close_settings
  FOR SELECT TO authenticated USING (public.is_company_member(seller_company_id));

-- Ordini che la chiusura automatica non ha potuto chiudere: sola lettura per il fornitore.
CREATE TABLE public.purchase_order_auto_close_issues (
  order_id uuid PRIMARY KEY REFERENCES public.purchase_orders(id),
  seller_company_id uuid NOT NULL REFERENCES public.companies(id),
  buyer_company_id uuid NOT NULL REFERENCES public.companies(id),
  reason text NOT NULL,
  first_detected_at timestamptz NOT NULL DEFAULT now(),
  last_checked_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX purchase_order_auto_close_issues_seller_idx ON public.purchase_order_auto_close_issues (seller_company_id) WHERE resolved_at IS NULL;
CREATE INDEX purchase_order_auto_close_issues_buyer_idx ON public.purchase_order_auto_close_issues (buyer_company_id);
GRANT SELECT ON public.purchase_order_auto_close_issues TO authenticated;
GRANT ALL ON public.purchase_order_auto_close_issues TO service_role;
ALTER TABLE public.purchase_order_auto_close_issues ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchase_order_auto_close_issues_read ON public.purchase_order_auto_close_issues
  FOR SELECT TO authenticated USING (public.is_company_member(seller_company_id));

CREATE OR REPLACE FUNCTION public.seller_auto_close_issues()
RETURNS TABLE(order_id uuid, order_number text, danea_number integer, customer text, delivery_date date,
              reason text, first_detected_at timestamptz, last_checked_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT i.order_id, o.number, o.danea_number, COALESCE(b.legal_name, 'Cliente'), o.delivery_date,
         i.reason, i.first_detected_at, i.last_checked_at
    FROM public.purchase_order_auto_close_issues i
    JOIN public.purchase_orders o ON o.id = i.order_id
    LEFT JOIN public.companies b ON b.id = i.buyer_company_id
   WHERE i.resolved_at IS NULL AND public.is_company_member(i.seller_company_id)
   ORDER BY i.first_detected_at
$fn$;
REVOKE ALL ON FUNCTION public.seller_auto_close_issues() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seller_auto_close_issues() TO authenticated, service_role;

-- Righe del carico ricavate dal DDT collegato. Abbinamento uno a uno sul codice articolo del fornitore;
-- qualunque dubbio ferma l'ordine con un motivo leggibile (prefisso DA_CONTROLLARE), senza scrivere nulla.
CREATE OR REPLACE FUNCTION public._auto_close_receive_lines(_order_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_o public.purchase_orders; v_doc public.supplier_delivery_documents; v_oi public.purchase_order_items;
  v_l jsonb; v_lines jsonb := '[]'::jsonb; v_n integer; v_code text; v_stock text; v_pur text; v_um text;
  v_q numeric; v_p numeric; v_out text; v_qty numeric; v_price numeric; v_cost numeric; v_pcode text; v_pqty numeric;
  v_name text;
BEGIN
  SELECT * INTO v_o FROM public.purchase_orders WHERE id = _order_id;
  SELECT count(*) INTO v_n FROM public.supplier_delivery_documents d
   WHERE d.purchase_order_id = _order_id AND d.consegna_stato IS DISTINCT FROM 'non_consegnato';
  IF v_n <> 1 THEN RAISE EXCEPTION 'DA_CONTROLLARE: più documenti collegati allo stesso ordine'; END IF;
  SELECT d.* INTO v_doc FROM public.supplier_delivery_documents d
   WHERE d.purchase_order_id = _order_id AND d.consegna_stato = 'consegnato' AND d.link_status = 'collegato'
     AND d.source = 'trevi_incassi' AND d.doc_type = 'ddt' AND d.buyer_company_id = v_o.company_id;
  IF v_doc.id IS NULL THEN RAISE EXCEPTION 'DA_CONTROLLARE: il documento di consegna non è un DDT valido per questo ordine'; END IF;
  IF jsonb_typeof(v_doc.lines) IS DISTINCT FROM 'array' OR jsonb_array_length(v_doc.lines) = 0 THEN
    RAISE EXCEPTION 'DA_CONTROLLARE: DDT n. % senza righe', COALESCE(v_doc.doc_number, '—'); END IF;
  SELECT x->>'description' INTO v_name FROM jsonb_array_elements(v_doc.lines) x
   WHERE (SELECT count(*) FROM public.purchase_order_items oi WHERE oi.order_id = _order_id
            AND upper(btrim(oi.supplier_product_code)) = upper(btrim(x->>'code'))) <> 1 LIMIT 1;
  IF FOUND THEN RAISE EXCEPTION 'DA_CONTROLLARE: il DDT n. % ha una riga non abbinabile all''ordine (%)', COALESCE(v_doc.doc_number, '—'), COALESCE(v_name, 'senza descrizione'); END IF;
  FOR v_oi IN SELECT * FROM public.purchase_order_items WHERE order_id = _order_id ORDER BY created_at, id LOOP
    v_name := COALESCE(v_oi.product_name, v_oi.supplier_product_code, 'riga');
    v_code := upper(btrim(COALESCE(v_oi.supplier_product_code, '')));
    IF v_code = '' THEN RAISE EXCEPTION 'DA_CONTROLLARE: riga d''ordine senza codice articolo del fornitore (%)', v_name; END IF;
    SELECT count(*) INTO v_n FROM jsonb_array_elements(v_doc.lines) x WHERE upper(btrim(x->>'code')) = v_code;
    IF v_n <> 1 THEN RAISE EXCEPTION 'DA_CONTROLLARE: riga d''ordine non presente una sola volta nel DDT n. % (%)', COALESCE(v_doc.doc_number, '—'), v_name; END IF;
    SELECT x INTO v_l FROM jsonb_array_elements(v_doc.lines) x WHERE upper(btrim(x->>'code')) = v_code;
    IF jsonb_typeof(v_l->'qty') IS DISTINCT FROM 'number' OR (v_l->>'qty')::numeric <= 0 OR COALESCE(v_l->>'needs_review', 'false') = 'true' THEN
      RAISE EXCEPTION 'DA_CONTROLLARE: quantità del DDT da controllare (%)', v_name; END IF;
    v_q := (v_l->>'qty')::numeric;
    v_um := lower(btrim(COALESCE(NULLIF(v_l->>'um_normalized', ''), v_l->>'um', '')));
    v_stock := lower(btrim(COALESCE(v_oi.unit_code, '')));
    v_pur := lower(btrim(COALESCE(v_oi.purchase_unit_code, v_oi.unit_code, '')));
    v_p := COALESCE(v_oi.purchase_quantity, v_oi.ordered_quantity);
    IF v_stock = '' OR v_p IS NULL OR v_p <= 0 THEN RAISE EXCEPTION 'DA_CONTROLLARE: riga d''ordine senza U.M. di magazzino o quantità (%)', v_name; END IF;
    IF v_um = '' OR v_um <> v_stock THEN
      RAISE EXCEPTION 'DA_CONTROLLARE: U.M. del DDT (%) non riconducibile al magazzino (%) per %', COALESCE(NULLIF(v_um, ''), '—'), v_stock, v_name; END IF;
    v_price := CASE WHEN jsonb_typeof(v_l->'price') = 'number' THEN (v_l->>'price')::numeric END;
    IF v_pur = v_stock THEN
      -- Stessa unità: la quantità arrivata è quella del DDT.
      v_qty := v_q;
      v_out := CASE WHEN v_q = v_p THEN 'ok' WHEN v_q < v_p THEN 'parziale' WHEN v_stock = 'kg' THEN 'eccedenza' END;
      IF v_out IS NULL THEN RAISE EXCEPTION 'DA_CONTROLLARE: quantità del DDT superiore all''ordinato (%)', v_name; END IF;
    ELSE
      -- Casse/pezzi ordinati: arrivati «come ordinato»; i kg di magazzino sono quelli del DDT.
      v_qty := v_p; v_out := 'ok';
    END IF;
    IF v_out = 'eccedenza' THEN
      v_cost := v_price; v_pcode := 'kg'; v_pqty := v_qty;
    ELSIF v_price IS NOT NULL THEN
      v_cost := v_price; v_pcode := v_oi.unit_code; v_pqty := v_q;
    ELSE
      v_cost := v_oi.unit_cost; v_pcode := v_oi.price_unit_code;
      v_pqty := CASE WHEN v_pcode IS NULL THEN NULL WHEN lower(v_pcode) = v_pur THEN v_qty WHEN lower(v_pcode) = v_stock THEN v_q END;
    END IF;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'order_item_id', v_oi.id, 'delivery_item_id', NULL, 'version', v_oi.updated_at,
      'receipt_id', NULL, 'receipt_item_id', NULL, 'receipt_version', NULL, 'receipt_item_version', NULL,
      'excess_confirmed', v_out = 'eccedenza', 'ddt_document_id', CASE WHEN v_out = 'eccedenza' THEN v_doc.id END,
      'outcome', v_out, 'quantity', v_qty, 'arrived_quantity', v_qty,
      'declared_stock_quantity', v_q, 'verified_quantity', v_q, 'missing_reason', NULL, 'reason', 'altro',
      'notes', NULL, 'producer', NULL, 'lot', NULL, 'expiry', NULL,
      'unit_cost', v_cost, 'price_unit_code', v_pcode, 'price_quantity', v_pqty,
      'substitute_product_id', NULL, 'substitute_quantity', NULL));
  END LOOP;
  IF jsonb_array_length(v_lines) = 0 THEN RAISE EXCEPTION 'DA_CONTROLLARE: ordine senza righe'; END IF;
  RETURN v_lines;
END $fn$;
REVOKE ALL ON FUNCTION public._auto_close_receive_lines(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._auto_close_receive_lines(uuid) TO service_role;

-- Esecuzione periodica: solo sistema (service_role, nessun utente). Con la regola spenta esce subito.
CREATE OR REPLACE FUNCTION public.auto_close_delivered_orders(_limit integer DEFAULT 25, _only_order uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_c record; v_o public.purchase_orders; v_doc public.supplier_delivery_documents; v_lines jsonb; v_res jsonb;
  v_closed integer := 0; v_retro integer := 0; v_review integer := 0; v_msg text; v_retroactive boolean;
BEGIN
  IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.delivery_auto_close_settings WHERE activated_at IS NOT NULL AND activated_at <= now()) THEN
    RETURN jsonb_build_object('attiva', false);
  END IF;
  FOR v_c IN
    SELECT o.id, s.activated_at, r.seller_company_id
      FROM public.purchase_orders o
      JOIN public.supplier_customer_relations r ON r.id = o.relation_id
      JOIN public.delivery_auto_close_settings s ON s.seller_company_id = r.seller_company_id
       AND s.activated_at IS NOT NULL AND s.activated_at <= now()
     WHERE o.status IN ('inviato', 'parzialmente_consegnato')
       AND (_only_order IS NULL OR o.id = _only_order)
       AND EXISTS (SELECT 1 FROM public.supplier_delivery_documents d
                    WHERE d.purchase_order_id = o.id AND d.seller_company_id = r.seller_company_id
                      AND d.link_status = 'collegato' AND d.consegna_stato = 'consegnato'
                      AND d.consegna_at <= now() - interval '60 minutes')
       AND NOT EXISTS (SELECT 1 FROM public.goods_receipts g WHERE g.order_id = o.id AND g.status = 'confermato')
       AND NOT EXISTS (SELECT 1 FROM public.purchase_delivery_disputes pd
                         JOIN public.purchase_delivery_items di ON di.id = pd.delivery_item_id
                         JOIN public.purchase_deliveries dl ON dl.id = di.delivery_id
                        WHERE dl.order_id = o.id AND pd.status = 'aperta')
       AND NOT EXISTS (SELECT 1 FROM public.purchase_order_auto_close_issues i
                        WHERE i.order_id = o.id AND i.resolved_at IS NULL
                          AND i.last_checked_at > now() - interval '55 minutes' AND _only_order IS NULL)
     ORDER BY o.sent_at
     LIMIT GREATEST(1, LEAST(COALESCE(_limit, 25), 200))
     FOR UPDATE OF o SKIP LOCKED
  LOOP
    BEGIN
      SELECT * INTO v_o FROM public.purchase_orders WHERE id = v_c.id;
      IF v_o.status NOT IN ('inviato', 'parzialmente_consegnato') THEN CONTINUE; END IF;
      SELECT d.* INTO v_doc FROM public.supplier_delivery_documents d
       WHERE d.purchase_order_id = v_o.id AND d.link_status = 'collegato' AND d.consegna_stato = 'consegnato'
       ORDER BY d.consegna_at DESC LIMIT 1;
      v_retroactive := v_doc.consegna_at < v_c.activated_at;
      v_res := NULL;
      IF NOT v_retroactive THEN
        v_lines := public._auto_close_receive_lines(v_o.id);
        PERFORM set_config('app.system_receipt_order', v_o.id::text, true);
        v_res := public.receive_purchase_order(v_o.id, v_lines, md5('auto_close:' || v_o.id::text)::uuid, v_o.updated_at,
                   NULL, NULL, 'Carico automatico: chiuso dopo 1 ora dalla consegna');
        PERFORM set_config('app.system_receipt_order', '', true);
      END IF;
      UPDATE public.purchase_orders SET status = 'consegnato'
       WHERE id = v_o.id AND status IN ('inviato', 'parzialmente_consegnato');
      INSERT INTO public.purchase_order_changes (order_id, buyer_company_id, seller_company_id, field, label, old_value, new_value, changed_by)
      VALUES (v_o.id, v_o.company_id, v_c.seller_company_id,
              CASE WHEN v_retroactive THEN 'auto_closed_retroactive' ELSE 'auto_closed' END,
              CASE WHEN v_retroactive THEN 'Chiuso retroattivamente, senza carico (consegna precedente all''attivazione)'
                   ELSE 'Chiuso automaticamente dopo 1 ora dalla consegna' END,
              v_o.status::text, 'consegnato · DDT n. ' || COALESCE(v_doc.doc_number, '—'), NULL);
      INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
      VALUES (v_o.company_id, NULL, 'purchase_order.auto_closed', 'purchase_order', v_o.id,
              jsonb_build_object('actor', 'sistema', 'retroactive', v_retroactive, 'document_id', v_doc.id,
                                 'receipt_id', v_res->>'receipt_id'));
      UPDATE public.purchase_order_auto_close_issues SET resolved_at = now() WHERE order_id = v_o.id AND resolved_at IS NULL;
      IF v_retroactive THEN v_retro := v_retro + 1; ELSE v_closed := v_closed + 1; END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Tutto o niente: il blocco annulla ogni scrittura di questo ordine; resta solo il motivo.
      v_msg := regexp_replace(SQLERRM, '^DA_CONTROLLARE: ', '');
      PERFORM set_config('app.system_receipt_order', '', true);
      INSERT INTO public.purchase_order_auto_close_issues (order_id, seller_company_id, buyer_company_id, reason)
      SELECT o.id, v_c.seller_company_id, o.company_id, left(v_msg, 500) FROM public.purchase_orders o WHERE o.id = v_c.id
      ON CONFLICT (order_id) DO UPDATE SET reason = EXCLUDED.reason, last_checked_at = now(), resolved_at = NULL;
      v_review := v_review + 1;
    END;
  END LOOP;
  RETURN jsonb_build_object('attiva', true, 'chiusi_con_carico', v_closed, 'chiusi_retroattivi', v_retro, 'da_controllare', v_review);
END $fn$;
REVOKE ALL ON FUNCTION public.auto_close_delivered_orders(integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_close_delivered_orders(integer, uuid) TO service_role;

-- Funzioni del carico esistenti: unica modifica = ammettere l'attore «sistema» (vedi sopra).
-- Applicata come sostituzione esatta sul testo attuale di ogni funzione: se il testo non coincide la migrazione si ferma.
DO $do$
DECLARE r record; d text; n integer;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('public.receive_purchase_order(uuid,jsonb,uuid,timestamp with time zone,uuid,timestamp with time zone,text)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS DISTINCT FROM _order_id THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.receive_purchase_order(uuid,jsonb,uuid,timestamp with time zone,uuid,timestamp with time zone,text)', 'WHERE id = _order_id AND public.is_company_member(company_id) FOR UPDATE', 'WHERE id = _order_id AND (public.is_company_member(company_id) OR public._system_receipt_order() = id) FOR UPDATE'),
    ('public.open_purchase_delivery(uuid,purchase_delivery_origin,text)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.open_purchase_delivery(uuid,purchase_delivery_origin,text)', 'IF NOT public.can_declare_on_order(_order_id) THEN', 'IF NOT (public.can_declare_on_order(_order_id) OR public._system_receipt_order() = _order_id) THEN'),
    ('public.submit_purchase_delivery(uuid,text,text)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.submit_purchase_delivery(uuid,text,text)', 'IF NOT public.can_declare_on_order(v_order) THEN', 'IF NOT (public.can_declare_on_order(v_order) OR public._system_receipt_order() = v_order) THEN'),
    ('public.accept_purchase_delivery(uuid,uuid)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.accept_purchase_delivery(uuid,uuid)', 'NOT public.is_company_member(v_d.company_id)', 'NOT (public.is_company_member(v_d.company_id) OR public._system_receipt_company(v_d.company_id))'),
    ('public.open_goods_receipt(uuid,uuid)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.open_goods_receipt(uuid,uuid)', 'NOT public.is_company_member(v_d.company_id)', 'NOT (public.is_company_member(v_d.company_id) OR public._system_receipt_company(v_d.company_id))'),
    ('public.set_goods_receipt_item(uuid,numeric,text,text,date,numeric,text,uuid,uuid,text,numeric,boolean,boolean)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.set_goods_receipt_item(uuid,numeric,text,text,date,numeric,text,uuid,uuid,text,numeric,boolean,boolean)', 'NOT public.is_company_member(v_it.company_id)', 'NOT (public.is_company_member(v_it.company_id) OR public._system_receipt_company(v_it.company_id))'),
    ('public.confirm_goods_receipt(uuid,uuid)', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;', 'IF auth.uid() IS NULL AND public._system_receipt_order() IS NULL THEN RAISE EXCEPTION ''Accesso non consentito''; END IF;'),
    ('public.confirm_goods_receipt(uuid,uuid)', 'NOT public.is_company_member(v_r.company_id)', 'NOT (public.is_company_member(v_r.company_id) OR public._system_receipt_company(v_r.company_id))')
  ) v(sig, old, new) LOOP
    d := pg_get_functiondef(r.sig::regprocedure);
    n := (length(d) - length(replace(d, r.old, ''))) / length(r.old);
    IF n <> 1 THEN RAISE EXCEPTION 'Modifica non applicabile a %: % occorrenze di «%»', r.sig, n, r.old; END IF;
    EXECUTE replace(d, r.old, r.new);
  END LOOP;
END $do$;