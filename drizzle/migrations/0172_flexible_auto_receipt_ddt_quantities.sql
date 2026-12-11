CREATE OR REPLACE FUNCTION public._auto_close_receive_lines(_order_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
 v_match jsonb; v_m jsonb; v_oi public.purchase_order_items; v_lines jsonb := '[]'::jsonb;
 v_q numeric; v_p numeric; v_qty numeric; v_price numeric; v_cost numeric; v_pcode text; v_pqty numeric; v_pur text; v_stock text;
BEGIN
 v_match := public.ddt_order_line_matches(_order_id);
 IF v_match->>'document_state' IS DISTINCT FROM 'un_documento' THEN
  RAISE EXCEPTION 'DA_CONTROLLARE: %', COALESCE(v_match->>'document_state_reason', 'documento di consegna da controllare');
 END IF;
 FOR v_m IN SELECT x FROM jsonb_array_elements(v_match->'lines') x WHERE x->>'status' IN ('abbinata','differenza','eccedenza') AND NOT EXISTS (SELECT 1 FROM public.goods_receipt_items ri JOIN public.goods_receipts r ON r.id=ri.receipt_id WHERE r.order_id=_order_id AND r.status='confermato' AND ri.order_item_id=(x->>'order_item_id')::uuid AND ri.verified_quantity>0) ORDER BY (x->>'order_position')::integer LOOP
  SELECT * INTO v_oi FROM public.purchase_order_items WHERE id=(v_m->>'order_item_id')::uuid AND order_id=_order_id;
  CONTINUE WHEN v_oi.id IS NULL;
  v_q := (v_m->>'quantity')::numeric; v_p := (v_m->>'ordered_quantity')::numeric;
  v_stock := lower(btrim(COALESCE(v_oi.unit_code, '')));
  v_pur := lower(btrim(COALESCE(v_oi.purchase_unit_code,v_oi.unit_code,'')));
  v_qty := CASE WHEN v_m->>'quantity_basis'='magazzino' THEN v_p ELSE v_q END;
  v_price := CASE WHEN jsonb_typeof(v_m->'price')='number' THEN (v_m->>'price')::numeric END;
  IF v_price IS NOT NULL THEN
   v_cost := v_price; v_pcode := v_oi.unit_code; v_pqty := v_q;
  ELSE
   v_cost := v_oi.unit_cost; v_pcode := v_oi.price_unit_code;
   v_pqty := CASE WHEN v_pcode IS NULL THEN NULL WHEN lower(v_pcode)=v_pur THEN v_qty WHEN lower(v_pcode)=v_stock THEN v_q END;
  END IF;
  v_lines := v_lines || jsonb_build_array(jsonb_build_object(
   'order_item_id',v_oi.id,'delivery_item_id',NULL,'version',v_oi.updated_at,
   'receipt_id',NULL,'receipt_item_id',NULL,'receipt_version',NULL,'receipt_item_version',NULL,
   'excess_confirmed',v_m->>'quantity_basis'<>'magazzino' AND v_qty>v_p,'ddt_document_id',CASE WHEN v_m->>'quantity_basis'<>'magazzino' AND v_qty>v_p THEN (v_m->>'document_id')::uuid END,
   'outcome',CASE WHEN v_m->>'quantity_basis'='magazzino' OR v_qty=v_p THEN 'ok' WHEN v_qty>v_p THEN 'eccedenza' ELSE 'parziale' END,'quantity',v_qty,'arrived_quantity',v_qty,
   'declared_stock_quantity',v_q,'verified_quantity',v_q,'missing_reason',NULL,'reason','altro',
   'notes',NULL,'producer',NULL,'lot',NULL,'expiry',NULL,
   'unit_cost',v_cost,'price_unit_code',v_pcode,'price_quantity',v_pqty,
   'substitute_product_id',NULL,'substitute_quantity',NULL));
 END LOOP;
 RETURN v_lines;
END $fn$;
CREATE OR REPLACE FUNCTION public.auto_close_delivered_orders(_limit integer DEFAULT 25,_only_order uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE
 v_c record; v_o public.purchase_orders; v_doc public.supplier_delivery_documents; v_lines jsonb; v_res jsonb; v_match jsonb;
 v_closed integer:=0; v_retro integer:=0; v_review integer:=0; v_partial integer:=0; v_msg text; v_retroactive boolean;
 v_total integer; v_done integer; v_all boolean;
BEGIN
 IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.delivery_auto_close_settings WHERE activated_at IS NOT NULL AND activated_at<=now()) THEN RETURN jsonb_build_object('attiva',false); END IF;
 FOR v_c IN
  SELECT o.id,s.activated_at,r.seller_company_id FROM public.purchase_orders o
  JOIN public.supplier_customer_relations r ON r.id=o.relation_id
  JOIN public.delivery_auto_close_settings s ON s.seller_company_id=r.seller_company_id AND s.activated_at IS NOT NULL AND s.activated_at<=now()
  WHERE o.status IN ('inviato','parzialmente_consegnato') AND (_only_order IS NULL OR o.id=_only_order)
   AND EXISTS (SELECT 1 FROM public.supplier_delivery_documents d WHERE d.purchase_order_id=o.id AND d.seller_company_id=r.seller_company_id AND d.link_status='collegato' AND d.consegna_stato='consegnato' AND GREATEST(d.consegna_at,COALESCE(d.consegna_registrata_at,d.consegna_at))<=now()-interval '60 minutes')
   AND NOT EXISTS (SELECT 1 FROM public.goods_receipts g WHERE g.order_id=o.id AND g.status='confermato' AND (EXISTS (SELECT 1 FROM public.goods_receipt_items ri WHERE ri.receipt_id=g.id AND ri.verified_quantity>0 AND ri.auto_confirmed_at IS NULL) OR EXISTS (SELECT 1 FROM public.audit_events a WHERE a.entity_id=g.id AND a.action='purchase_order.received_atomic' AND a.actor_user_id IS NOT NULL)))
   AND NOT EXISTS (SELECT 1 FROM public.purchase_delivery_disputes pd JOIN public.purchase_delivery_items di ON di.id=pd.delivery_item_id JOIN public.purchase_deliveries dl ON dl.id=di.delivery_id WHERE dl.order_id=o.id AND pd.status='aperta')
   AND NOT EXISTS (SELECT 1 FROM public.purchase_order_auto_close_issues i WHERE i.order_id=o.id AND i.resolved_at IS NULL AND i.last_checked_at>now()-interval '55 minutes' AND _only_order IS NULL)
  ORDER BY o.sent_at LIMIT GREATEST(1,LEAST(COALESCE(_limit,25),200)) FOR UPDATE OF o SKIP LOCKED
 LOOP
  BEGIN
   SELECT * INTO v_o FROM public.purchase_orders WHERE id=v_c.id;
   IF v_o.status NOT IN ('inviato','parzialmente_consegnato') THEN CONTINUE; END IF;
   SELECT d.* INTO v_doc FROM public.supplier_delivery_documents d WHERE d.purchase_order_id=v_o.id AND d.link_status='collegato' AND d.consegna_stato='consegnato' ORDER BY d.consegna_at DESC LIMIT 1;
   v_retroactive:=GREATEST(v_doc.consegna_at,COALESCE(v_doc.consegna_registrata_at,v_doc.consegna_at))<v_c.activated_at;
   v_res:=NULL; v_all:=true; v_total:=NULL; v_done:=NULL;
   IF NOT v_retroactive THEN
    v_lines:=public._auto_close_receive_lines(v_o.id);
    IF jsonb_array_length(v_lines)=0 THEN CONTINUE; END IF;
    v_match:=public.ddt_order_line_matches(v_o.id);
    v_total:=jsonb_array_length(v_match->'lines');
    v_done:=jsonb_array_length(v_lines)+(SELECT count(DISTINCT ri.order_item_id) FROM public.goods_receipt_items ri JOIN public.goods_receipts r ON r.id=ri.receipt_id WHERE r.order_id=v_o.id AND r.status='confermato' AND ri.verified_quantity>0 AND ri.order_item_id IS NOT NULL);
    v_all:=v_done=v_total AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_match->'extra_lines') x WHERE COALESCE((x->>'already_loaded')::boolean,false) IS NOT TRUE);
    PERFORM set_config('app.system_receipt_order',v_o.id::text,true);
    v_res:=public.receive_purchase_order(v_o.id,v_lines,md5('auto_close:'||v_o.id::text||':'||v_o.updated_at::text||':'||v_lines::text)::uuid,v_o.updated_at,NULL,NULL,'Carico automatico: righe confermate dopo 1 ora dalla consegna');
    PERFORM set_config('app.system_receipt_order','',true);
    UPDATE public.goods_receipt_items SET auto_confirmed_at=now() WHERE receipt_id=(v_res->>'receipt_id')::uuid AND verified_quantity>0 AND auto_confirmed_at IS NULL;
   END IF;
   IF v_all THEN UPDATE public.purchase_orders SET status='consegnato' WHERE id=v_o.id AND status IN ('inviato','parzialmente_consegnato');
   ELSE UPDATE public.purchase_orders SET status='parzialmente_consegnato' WHERE id=v_o.id AND status IN ('inviato','consegnato'); END IF;
   INSERT INTO public.purchase_order_changes(order_id,buyer_company_id,seller_company_id,field,label,old_value,new_value,changed_by)
   VALUES(v_o.id,v_o.company_id,v_c.seller_company_id,
    CASE WHEN v_retroactive THEN 'auto_closed_retroactive' WHEN v_all THEN 'auto_closed' ELSE 'auto_confirmed_partial' END,
    CASE WHEN v_retroactive THEN 'Chiuso retroattivamente, senza carico (consegna precedente all''attivazione)' WHEN v_all THEN 'Chiuso automaticamente dopo 1 ora dalla consegna' ELSE format('Confermate automaticamente %s righe su %s dopo 1 ora dalla consegna: le altre restano da confermare',v_done,v_total) END,
    v_o.status::text,CASE WHEN v_all THEN 'consegnato' ELSE 'parzialmente consegnato' END||' · DDT n. '||COALESCE(v_doc.doc_number,'—'),NULL);
   INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
   VALUES(v_o.company_id,NULL,'purchase_order.auto_closed','purchase_order',v_o.id,jsonb_build_object('actor','sistema','retroactive',v_retroactive,'document_id',v_doc.id,'receipt_id',v_res->>'receipt_id','partial',NOT v_all,'confirmed_lines',v_done,'order_lines',v_total));
   UPDATE public.purchase_order_auto_close_issues SET resolved_at=now() WHERE order_id=v_o.id AND resolved_at IS NULL;
   IF v_retroactive THEN v_retro:=v_retro+1; ELSIF v_all THEN v_closed:=v_closed+1; ELSE v_partial:=v_partial+1; END IF;
  EXCEPTION WHEN OTHERS THEN
   v_msg:=regexp_replace(SQLERRM,'^DA_CONTROLLARE: ','');
   PERFORM set_config('app.system_receipt_order','',true);
   INSERT INTO public.purchase_order_auto_close_issues(order_id,seller_company_id,buyer_company_id,reason)
   SELECT o.id,v_c.seller_company_id,o.company_id,left(v_msg,500) FROM public.purchase_orders o WHERE o.id=v_c.id
   ON CONFLICT(order_id) DO UPDATE SET reason=EXCLUDED.reason,last_checked_at=now(),resolved_at=NULL;
   v_review:=v_review+1;
  END;
 END LOOP;
 RETURN jsonb_build_object('attiva',true,'chiusi_con_carico',v_closed,'confermati_in_parte',v_partial,'chiusi_retroattivi',v_retro,'da_controllare',v_review);
END $fn$;
CREATE OR REPLACE FUNCTION public.receive_purchase_order(_order_id uuid, _lines jsonb, _request_key uuid, _order_version timestamp with time zone, _delivery_id uuid DEFAULT NULL::uuid, _delivery_version timestamp with time zone DEFAULT NULL::timestamp with time zone, _notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_o public.purchase_orders; v_d public.purchase_deliveries; v_di public.purchase_delivery_items;
  v_oi public.purchase_order_items; v_ri public.goods_receipt_items; v_p public.products;
  v_line jsonb; v_id uuid; v_receipt uuid; v_dispute uuid; v_unit uuid; v_code text;
  v_qty numeric; v_arrived numeric; v_verified numeric; v_declared numeric; v_base numeric;
  v_outcome text; v_reason public.purchase_dispute_reason; v_basis numeric; v_seen jsonb;
  v_ddt public.supplier_delivery_documents; v_ddt_line jsonb; v_ddt_count integer; v_ddt_qty numeric; v_excess_lines jsonb := '[]'::jsonb; v_new boolean; v_editable boolean; v_price_id uuid; v_replacement uuid; v_replacements jsonb := '{}'::jsonb; v_receipt_version timestamptz; v_receipt_record public.goods_receipts; v_fingerprint text;
  v_match jsonb; v_m jsonb; v_x jsonb; v_extra_id uuid; v_extra_items jsonb := '{}'::jsonb; v_extra_lines jsonb := '[]'::jsonb; v_extra_oi public.purchase_order_items;
BEGIN
  IF auth.uid() IS NULL AND public._system_receipt_order() IS DISTINCT FROM _order_id THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  SELECT * INTO v_o FROM public.purchase_orders WHERE id = _order_id AND (public.is_company_member(company_id) OR public._system_receipt_order() = id) FOR UPDATE;
  IF v_o.id IS NULL THEN RAISE EXCEPTION 'Ordine non trovato nell’azienda acquirente'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('receive_purchase_order:' || _order_id::text, 0));
  IF _request_key IS NULL THEN RAISE EXCEPTION 'Chiave di conferma obbligatoria'; END IF;
  SELECT jsonb_build_object('receipt_id', entity_id, 'delivery_id', detail->>'delivery_id', 'duplicate', true)
    INTO v_seen FROM public.audit_events WHERE company_id = v_o.company_id
    AND action = 'purchase_order.received_atomic' AND detail->>'order_id' = _order_id::text
    AND detail->>'request_key' = _request_key::text LIMIT 1;
  v_fingerprint := md5(jsonb_build_object('lines',_lines,'delivery_id',_notes)::text);
  v_fingerprint := md5(jsonb_build_object('lines',_lines,'delivery_id',_delivery_id,'notes',_notes)::text);
  IF v_seen IS NOT NULL THEN
    IF EXISTS(SELECT 1 FROM public.audit_events WHERE entity_id=(v_seen->>'receipt_id')::uuid AND action='purchase_order.received_atomic' AND detail->>'request_key'=_request_key::text AND detail->>'fingerprint' IS NOT NULL AND detail->>'fingerprint'<>v_fingerprint) THEN RAISE EXCEPTION 'Chiave di conferma già utilizzata con quantità diverse'; END IF;
    RETURN v_seen;
  END IF;
  IF v_o.updated_at IS DISTINCT FROM _order_version THEN RAISE EXCEPTION 'L’ordine è cambiato: riapri la ricezione prima di confermare'; END IF;
  IF v_o.status NOT IN ('inviato','parzialmente_consegnato') THEN RAISE EXCEPTION 'L’ordine non è in attesa merce'; END IF;
  IF jsonb_typeof(_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(_lines) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Righe della ricezione non valide'; END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) x WHERE (x->>'verified_quantity')::numeric > 0 OR (x->>'substitute_quantity')::numeric > 0) THEN
    RAISE EXCEPTION 'Nessuna merce da caricare: indica almeno una quantità arrivata. Non è stato registrato nulla';
  END IF;
  v_new := _delivery_id IS NULL;
  IF NOT v_new THEN
    SELECT * INTO v_d FROM public.purchase_deliveries WHERE id = _delivery_id AND order_id = _order_id AND company_id = v_o.company_id FOR UPDATE;
    IF v_d.id IS NULL OR v_d.updated_at IS DISTINCT FROM _delivery_version THEN RAISE EXCEPTION 'La consegna è cambiata: riapri la ricezione'; END IF;
    IF v_d.status = 'bozza' AND v_d.origin <> 'operatore_interno' THEN RAISE EXCEPTION 'Il fornitore sta ancora compilando la consegna: attendi il suo dichiarato'; END IF;
    IF EXISTS (SELECT 1 FROM public.goods_receipts WHERE delivery_id = v_d.id AND status = 'confermato') THEN RAISE EXCEPTION 'Consegna già caricata'; END IF;
    PERFORM 1 FROM public.purchase_delivery_items WHERE delivery_id = v_d.id FOR UPDATE;
    IF jsonb_array_length(_lines) <> (SELECT count(*) FROM public.purchase_delivery_items WHERE delivery_id = v_d.id) THEN RAISE EXCEPTION 'Controlla tutte le righe della consegna'; END IF;
  ELSIF EXISTS (SELECT 1 FROM public.purchase_deliveries d WHERE d.order_id = _order_id AND NOT EXISTS (SELECT 1 FROM public.goods_receipts r WHERE r.delivery_id = d.id AND r.status = 'confermato')) THEN
    RAISE EXCEPTION 'C’è già una consegna da completare: riapri la ricezione';
  END IF;
  PERFORM 1 FROM public.purchase_order_items WHERE order_id = _order_id FOR UPDATE;
  IF (SELECT count(DISTINCT COALESCE(x->>'delivery_item_id', x->>'order_item_id', 'extra:' || (x->>'extra_line_position'))) FROM jsonb_array_elements(_lines) x) <> jsonb_array_length(_lines) THEN RAISE EXCEPTION 'Riga duplicata nella ricezione'; END IF;
  FOR v_line IN SELECT value FROM jsonb_array_elements(_lines) LOOP
    v_outcome := v_line->>'outcome'; v_qty := (v_line->>'quantity')::numeric;
    v_arrived := (v_line->>'arrived_quantity')::numeric; v_verified := (v_line->>'verified_quantity')::numeric;
    v_declared := (v_line->>'declared_stock_quantity')::numeric;
    IF v_outcome IS NULL OR v_outcome NOT IN ('ok','parziale','mancante','danneggiato','eccedenza') OR v_qty IS NULL OR v_arrived IS NULL OR v_verified IS NULL OR v_qty < 0 OR v_arrived < 0 OR v_verified < 0 OR v_declared < 0 OR v_qty > v_arrived THEN RAISE EXCEPTION 'Esito o quantità non valida'; END IF;
    IF v_qty::text IN ('NaN','Infinity','-Infinity') OR v_arrived::text IN ('NaN','Infinity','-Infinity') OR v_verified::text IN ('NaN','Infinity','-Infinity') OR v_declared::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Quantità non valida'; END IF;
    IF (v_line->>'unit_cost')::numeric < 0 OR (v_line->>'price_quantity')::numeric <= 0 THEN RAISE EXCEPTION 'Prezzo o quantità del prezzo non valida'; END IF;
    PERFORM (v_line->>'expiry')::date;
    IF v_outcome IN ('ok','parziale') AND v_qty <> v_arrived THEN RAISE EXCEPTION 'Quantità arrivata e accettata incoerenti'; END IF;
    IF v_outcome='mancante' AND v_arrived<>0 THEN RAISE EXCEPTION 'Una riga mancante deve avere quantità arrivata zero'; END IF;
    IF (v_line->>'unit_cost')::numeric::text IN ('NaN','Infinity','-Infinity') OR (v_line->>'price_quantity')::numeric::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Prezzo non valido'; END IF;
    IF v_line->>'substitute_product_id' IS NOT NULL AND ((v_line->>'substitute_quantity')::numeric IS NULL OR (v_line->>'substitute_quantity')::numeric <= 0 OR (v_line->>'substitute_quantity')::numeric::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'Quantità sostitutiva non valida'; END IF;
    IF v_line->>'substitute_product_id' IS NULL AND v_line->>'substitute_quantity' IS NOT NULL THEN RAISE EXCEPTION 'Prodotto sostitutivo mancante'; END IF;
    v_reason := (v_line->>'reason')::public.purchase_dispute_reason;
    IF v_reason IS NULL THEN RAISE EXCEPTION 'Motivo della contestazione non valido'; END IF;
    IF v_outcome = 'mancante' AND (v_qty <> 0 OR v_verified <> 0 OR NULLIF(btrim(v_line->>'missing_reason'), '') IS NULL) THEN RAISE EXCEPTION 'Indica il motivo della mancanza'; END IF;
    IF v_qty > 0 AND v_verified <= 0 THEN RAISE EXCEPTION 'Indica la quantità effettivamente verificata in magazzino'; END IF;
    IF v_qty = 0 AND v_verified <> 0 THEN RAISE EXCEPTION 'Una riga non arrivata non può generare giacenza'; END IF;
    IF v_line->>'extra_line_position' IS NOT NULL THEN
      IF NOT v_new OR v_line->>'order_item_id' IS NOT NULL OR v_line->>'delivery_item_id' IS NOT NULL OR v_line->>'substitute_product_id' IS NOT NULL
        OR v_outcome <> 'ok' OR v_qty <= 0 OR v_qty <> v_arrived OR v_verified <> v_qty OR v_declared IS DISTINCT FROM v_qty THEN
        RAISE EXCEPTION 'Riga in più non valida: quantità o esito incoerenti';
      END IF;
      IF v_match IS NULL THEN
        PERFORM 1 FROM public.supplier_delivery_documents d WHERE d.purchase_order_id=_order_id AND d.buyer_company_id=v_o.company_id FOR SHARE;
        v_match := public.ddt_order_line_matches(_order_id);
      END IF;
      SELECT x INTO v_x FROM jsonb_array_elements(v_match->'extra_lines') x
        WHERE x->>'line_position' = v_line->>'extra_line_position' AND x->>'document_id' = v_line->>'ddt_document_id';
      IF v_x IS NULL THEN RAISE EXCEPTION 'Riga in più non valida: non è una riga in più di questo documento'; END IF;
      IF (v_x->>'loadable')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'Riga in più non caricabile: %', COALESCE(v_x->>'not_loadable_reason', 'da controllare'); END IF;
      IF v_qty > (v_x->>'quantity')::numeric THEN RAISE EXCEPTION 'Riga in più non valida: quantità superiore al documento'; END IF;
      CONTINUE;
    END IF;
    IF v_new THEN
      SELECT * INTO v_oi FROM public.purchase_order_items WHERE id = (v_line->>'order_item_id')::uuid AND order_id = _order_id;
      IF v_oi.id IS NULL OR v_oi.updated_at IS DISTINCT FROM (v_line->>'version')::timestamptz OR v_line->>'delivery_item_id' IS NOT NULL THEN RAISE EXCEPTION 'Riga non appartenente all’ordine o modificata'; END IF;
      SELECT GREATEST(0, COALESCE(v_oi.purchase_quantity, v_oi.ordered_quantity, 0) - COALESCE(sum(CASE WHEN v_oi.purchase_quantity IS NOT NULL THEN di.accepted_purchase_quantity ELSE ri.verified_quantity END),0)) INTO v_base
        FROM public.goods_receipt_items ri JOIN public.goods_receipts r ON r.id = ri.receipt_id LEFT JOIN public.purchase_delivery_items di ON di.id = ri.delivery_item_id
        WHERE ri.order_item_id = v_oi.id AND ri.product_id = v_oi.product_id AND r.status = 'confermato';
      v_code := COALESCE(v_oi.purchase_unit_code, v_oi.unit_code);
      IF v_oi.unit_code IS NULL THEN RAISE EXCEPTION 'La riga non contiene l’unità di magazzino: impossibile registrare la giacenza'; END IF;
    ELSE
      SELECT * INTO v_di FROM public.purchase_delivery_items WHERE id = (v_line->>'delivery_item_id')::uuid AND delivery_id = v_d.id;
      IF v_di.id IS NULL OR v_di.updated_at IS DISTINCT FROM (v_line->>'version')::timestamptz OR v_di.order_item_id IS DISTINCT FROM (v_line->>'order_item_id')::uuid THEN RAISE EXCEPTION 'Riga non appartenente alla consegna o modificata'; END IF;
      v_base := COALESCE(v_di.declared_purchase_quantity, v_di.declared_quantity, 0);
      v_code := COALESCE(v_di.purchase_unit_code, v_di.unit_code);
      IF v_di.unit_code IS NULL THEN RAISE EXCEPTION 'La riga non contiene l’unità di magazzino'; END IF;
      IF v_d.status IN ('accettata','chiusa_con_rifiuti') THEN
        v_base := COALESCE(v_di.accepted_purchase_quantity, v_di.accepted_quantity, v_base);
        IF v_qty <> v_base THEN RAISE EXCEPTION 'Consegna già accettata: completa il carico senza cambiare la decisione già registrata'; END IF;
      END IF;
      IF v_d.status <> 'bozza' AND v_declared IS DISTINCT FROM v_di.declared_quantity THEN RAISE EXCEPTION 'Il dichiarato del fornitore non può essere sovrascritto'; END IF;
    END IF;
    IF (v_arrived > v_base AND v_outcome <> 'eccedenza') OR (v_outcome = 'ok' AND v_arrived <> v_base) THEN RAISE EXCEPTION 'La quantità supera quella da ricevere o l’esito OK non coincide'; END IF;
    IF v_outcome = 'eccedenza' THEN
      IF NOT v_new THEN RAISE EXCEPTION 'Eccedenza non valida: consegna già dichiarata'; END IF;
      IF lower(btrim(COALESCE(v_code,'')))='' OR lower(btrim(v_code)) <> lower(btrim(COALESCE(v_oi.unit_code,''))) THEN
        RAISE EXCEPTION 'Eccedenza non valida: unità di acquisto e magazzino diverse';
      END IF;
      IF v_arrived <= v_base OR v_arrived <= COALESCE(v_oi.purchase_quantity,v_oi.ordered_quantity,0)
        OR v_qty <> v_arrived OR v_verified <> v_arrived OR v_declared IS DISTINCT FROM v_arrived THEN
        RAISE EXCEPTION 'Eccedenza non valida: quantità arrivata, buona e di magazzino devono coincidere e superare l’ordinato';
      END IF;
      IF v_line->'excess_confirmed' IS DISTINCT FROM 'true'::jsonb OR NULLIF(v_line->>'ddt_document_id','') IS NULL THEN
        RAISE EXCEPTION 'Eccedenza non valida: conferma esplicita e documento obbligatori';
      END IF;
      SELECT d.* INTO v_ddt FROM public.supplier_delivery_documents d
        JOIN public.supplier_customer_relations rel ON rel.id=v_o.relation_id
          AND rel.buyer_company_id=v_o.company_id AND rel.supplier_record_id=v_o.supplier_record_id
          AND rel.seller_company_id=d.seller_company_id
        WHERE d.id=(v_line->>'ddt_document_id')::uuid AND d.source='trevi_incassi' AND d.doc_type='ddt'
          AND d.purchase_order_id=_order_id AND d.buyer_company_id=v_o.company_id
          AND d.link_status='collegato' AND d.consegna_stato IS DISTINCT FROM 'non_consegnato'
        FOR SHARE OF d;
      IF v_ddt.id IS NULL THEN RAISE EXCEPTION 'Eccedenza non valida: DDT non appartenente a ordine, azienda e fornitore'; END IF;
      IF (SELECT count(*) FROM public.supplier_delivery_documents d WHERE d.purchase_order_id=_order_id
          AND d.buyer_company_id=v_o.company_id AND d.consegna_stato IS DISTINCT FROM 'non_consegnato') <> 1 THEN
        RAISE EXCEPTION 'Eccedenza non valida: più documenti da controllare';
      END IF;
      IF NULLIF(btrim(v_oi.supplier_product_code),'') IS NULL THEN
        RAISE EXCEPTION 'Eccedenza non valida: codice articolo mancante o ripetuto nell’ordine';
      END IF;
      IF v_match IS NULL THEN
        PERFORM 1 FROM public.supplier_delivery_documents d WHERE d.purchase_order_id=_order_id AND d.buyer_company_id=v_o.company_id FOR SHARE;
        v_match := public.ddt_order_line_matches(_order_id);
      END IF;
      SELECT x INTO v_m FROM jsonb_array_elements(v_match->'lines') x WHERE x->>'order_item_id'=v_oi.id::text;
      IF v_m IS NULL OR v_m->>'line_position' IS NULL OR v_m->>'document_id' IS DISTINCT FROM v_ddt.id::text THEN
        RAISE EXCEPTION 'Eccedenza non valida: riga DDT mancante o ripetuta';
      END IF;
      SELECT t.x INTO v_ddt_line FROM jsonb_array_elements(v_ddt.lines) WITH ORDINALITY AS t(x, ord) WHERE t.ord=(v_m->>'line_position')::bigint;
      IF v_m->>'status' NOT IN ('abbinata','differenza','eccedenza') OR lower(btrim(COALESCE(v_m->>'unit_normalized',''))) <> (CASE WHEN lower(btrim(v_oi.unit_code)) IN ('pz','pezzo','pezzi') THEN 'pz' ELSE lower(btrim(v_oi.unit_code)) END) OR jsonb_typeof(v_ddt_line->'qty') IS DISTINCT FROM 'number' THEN
        RAISE EXCEPTION 'Eccedenza non valida: unità o quantità del DDT da controllare';
      END IF;
      v_ddt_qty := (v_ddt_line->>'qty')::numeric;
      IF v_ddt_qty <= COALESCE(v_oi.purchase_quantity,v_oi.ordered_quantity,0) OR v_arrived > v_ddt_qty THEN
        RAISE EXCEPTION 'Eccedenza non valida: quantità superiore al DDT';
      END IF;
      v_excess_lines := v_excess_lines || jsonb_build_array(jsonb_build_object(
        'order_item_id',v_oi.id,'ordered',COALESCE(v_oi.purchase_quantity,v_oi.ordered_quantity),
        'arrived',v_arrived,'ddt_document_id',v_ddt.id));
    END IF;
    IF v_outcome = 'parziale' AND (v_arrived <= 0 OR v_arrived >= v_base) THEN RAISE EXCEPTION 'Indica una quantità parziale'; END IF;
    IF lower(v_code) = lower(CASE WHEN v_new THEN v_oi.unit_code ELSE v_di.unit_code END) AND v_verified <> v_qty THEN RAISE EXCEPTION 'Quantità incoerenti nella stessa unità'; END IF;
    IF (v_new OR v_d.status = 'bozza') AND v_declared IS NOT NULL AND v_verified > v_declared THEN RAISE EXCEPTION 'Quantità buona superiore alla quantità arrivata'; END IF;
    SELECT * INTO v_receipt_record FROM public.goods_receipts WHERE delivery_id=v_d.id FOR UPDATE;
    IF v_receipt_record.id IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(v_receipt_record.id::text,0));
      SELECT * INTO v_receipt_record FROM public.goods_receipts WHERE id=v_receipt_record.id;
    END IF;
    IF v_receipt_record.id IS DISTINCT FROM (v_line->>'receipt_id')::uuid OR v_receipt_record.updated_at IS DISTINCT FROM (v_line->>'receipt_version')::timestamptz THEN RAISE EXCEPTION 'Il carico in bozza è cambiato: riapri la ricezione'; END IF;
    SELECT * INTO v_ri FROM public.goods_receipt_items WHERE receipt_id=v_receipt_record.id AND delivery_item_id=(v_line->>'delivery_item_id')::uuid FOR UPDATE;
    IF v_ri.id IS DISTINCT FROM (v_line->>'receipt_item_id')::uuid OR v_ri.updated_at IS DISTINCT FROM (v_line->>'receipt_item_version')::timestamptz THEN RAISE EXCEPTION 'Una riga del carico è cambiata: riapri la ricezione'; END IF;
    IF v_line->>'substitute_product_id' IS NOT NULL THEN
      IF v_outcome <> 'mancante' OR (NOT v_new AND v_d.status <> 'bozza') OR v_line->>'order_item_id' IS NULL OR (v_line->>'substitute_quantity')::numeric <= 0 THEN RAISE EXCEPTION 'Sostituzione non valida'; END IF;
      SELECT * INTO v_p FROM public.products WHERE id = (v_line->>'substitute_product_id')::uuid AND company_id = v_o.company_id AND archive_id = v_o.archive_id;
      IF v_p.id IS NULL OR v_p.stock_unit_id IS NULL THEN RAISE EXCEPTION 'Prodotto sostitutivo non disponibile nell’archivio o senza unità di magazzino'; END IF;
      IF NOT EXISTS (SELECT 1 FROM public.product_supplier_links WHERE company_id = v_o.company_id AND product_id = v_p.id AND supplier_record_id = v_o.supplier_record_id AND is_active) THEN RAISE EXCEPTION 'Collega prima il fornitore al prodotto sostitutivo'; END IF;
    END IF;
  END LOOP;
  IF v_new THEN
    IF EXISTS (SELECT 1 FROM public.purchase_order_items oi WHERE oi.order_id = _order_id AND COALESCE(oi.purchase_quantity,oi.ordered_quantity,0) > COALESCE((SELECT sum(CASE WHEN oi.purchase_quantity IS NOT NULL THEN di.accepted_purchase_quantity ELSE ri.verified_quantity END) FROM public.goods_receipt_items ri JOIN public.goods_receipts r ON r.id=ri.receipt_id LEFT JOIN public.purchase_delivery_items di ON di.id=ri.delivery_item_id WHERE ri.order_item_id=oi.id AND ri.product_id=oi.product_id AND r.status='confermato'),0) AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) x WHERE (x->>'order_item_id')::uuid=oi.id)) AND public._system_receipt_order() IS DISTINCT FROM _order_id THEN RAISE EXCEPTION 'Controlla tutte le righe da ricevere'; END IF;
    v_id := public.open_purchase_delivery(_order_id, 'operatore_interno', NULL);
    SELECT * INTO v_d FROM public.purchase_deliveries WHERE id = v_id;
    FOR v_di IN SELECT * FROM public.purchase_delivery_items WHERE delivery_id = v_id LOOP
      IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) x WHERE (x->>'order_item_id')::uuid=v_di.order_item_id) THEN
        PERFORM public._delivery_set_item_core(v_di.id, 0, NULL, NULL, NULL, NULL, NULL, NULL, auth.uid(), NULL, 0);
      END IF;
    END LOOP;
    FOR v_line IN SELECT value FROM jsonb_array_elements(_lines) WHERE value->>'extra_line_position' IS NOT NULL LOOP
      SELECT x INTO v_x FROM jsonb_array_elements(v_match->'extra_lines') x
        WHERE x->>'line_position' = v_line->>'extra_line_position' AND x->>'document_id' = v_line->>'ddt_document_id';
      SELECT * INTO v_extra_oi FROM public.purchase_order_items WHERE id = (v_x->>'same_code_order_item_id')::uuid AND order_id = _order_id;
      IF v_extra_oi.id IS NULL OR v_extra_oi.unit_code IS NULL THEN RAISE EXCEPTION 'Riga in più non caricabile: prodotto o unità di magazzino mancanti'; END IF;
      v_extra_id := public.add_purchase_delivery_extra_item(v_id, v_extra_oi.product_id, (v_line->>'quantity')::numeric, 'aggiunta_fornitore', NULL,
        COALESCE(v_extra_oi.stock_unit_id, v_extra_oi.unit_id), v_extra_oi.unit_code, v_line->>'producer', v_line->>'lot',
        'Riga in più nel documento ' || COALESCE(v_x->>'doc_number', '') || ', riga ' || (v_x->>'line_position'), NULL);
      v_extra_items := v_extra_items || jsonb_build_object(v_line->>'extra_line_position', v_extra_id);
      v_extra_lines := v_extra_lines || jsonb_build_array(jsonb_build_object('ddt_document_id', (v_x->>'document_id')::uuid,
        'line_position', (v_x->>'line_position')::integer, 'quantity', (v_line->>'quantity')::numeric, 'delivery_item_id', v_extra_id));
    END LOOP;
  END IF;
  v_id := v_d.id; v_editable := v_d.status = 'bozza';
  FOR v_line IN SELECT value FROM jsonb_array_elements(_lines) LOOP
    CONTINUE WHEN v_line->>'extra_line_position' IS NOT NULL;
    SELECT * INTO v_di FROM public.purchase_delivery_items WHERE delivery_id = v_id AND
      ((v_new AND order_item_id = (v_line->>'order_item_id')::uuid) OR (NOT v_new AND id = (v_line->>'delivery_item_id')::uuid));
    IF v_editable THEN
      PERFORM public._delivery_set_item_core(v_di.id, (v_line->>'declared_stock_quantity')::numeric, NULL,
        v_line->>'producer', v_line->>'lot', (v_line->>'expiry')::date, v_line->>'notes', v_line->>'missing_reason', auth.uid(), NULL, (v_line->>'arrived_quantity')::numeric);
      IF v_line->>'substitute_product_id' IS NOT NULL THEN
        SELECT * INTO v_p FROM public.products WHERE id=(v_line->>'substitute_product_id')::uuid;
        SELECT code INTO v_code FROM public.units_of_measure WHERE id=v_p.stock_unit_id;
        v_replacement := public.add_purchase_delivery_extra_item(v_id, v_p.id, (v_line->>'substitute_quantity')::numeric,
          'sostituzione', v_di.order_item_id, v_p.stock_unit_id, v_code, v_line->>'producer', v_line->>'lot', 'Sostituzione al ricevimento', NULL);
        v_replacements := v_replacements || jsonb_build_object(v_di.id::text, v_replacement);
      END IF;
    END IF;
  END LOOP;
  IF v_editable THEN PERFORM public.submit_purchase_delivery(v_id, _notes, NULL); END IF;
  IF v_d.status NOT IN ('accettata','chiusa_con_rifiuti') THEN
    FOR v_line IN SELECT value FROM jsonb_array_elements(_lines) LOOP
      CONTINUE WHEN v_line->>'extra_line_position' IS NOT NULL;
      SELECT * INTO v_di FROM public.purchase_delivery_items WHERE delivery_id = v_id AND
        ((v_new AND order_item_id = (v_line->>'order_item_id')::uuid) OR (NOT v_new AND id = (v_line->>'delivery_item_id')::uuid));
      v_qty := (v_line->>'quantity')::numeric;
      v_basis := CASE WHEN v_di.declared_quantity IS NULL AND v_di.purchase_unit_id IS NOT NULL THEN v_qty ELSE (v_line->>'verified_quantity')::numeric END;
      IF v_line->>'outcome' = 'danneggiato' OR v_basis IS DISTINCT FROM COALESCE(v_di.declared_quantity,v_di.declared_purchase_quantity) OR EXISTS (SELECT 1 FROM public.purchase_delivery_disputes WHERE delivery_item_id=v_di.id AND status='aperta') THEN
        SELECT id INTO v_dispute FROM public.purchase_delivery_disputes WHERE delivery_item_id=v_di.id AND status='aperta' ORDER BY opened_at LIMIT 1;
        IF v_dispute IS NULL THEN
          v_reason := CASE WHEN v_line->>'outcome'='danneggiato' THEN (v_line->>'reason')::public.purchase_dispute_reason WHEN v_qty=0 THEN 'non_consegnato'::public.purchase_dispute_reason WHEN v_basis > COALESCE(v_di.declared_quantity,v_di.declared_purchase_quantity,0) THEN 'quantita_superiore'::public.purchase_dispute_reason ELSE 'quantita_inferiore'::public.purchase_dispute_reason END;
          v_dispute := public.dispute_purchase_delivery_item(v_di.id, v_reason, COALESCE(v_line->>'notes',v_line->>'missing_reason'), auth.uid());
        END IF;
        FOR v_dispute IN SELECT id FROM public.purchase_delivery_disputes WHERE delivery_item_id=v_di.id AND status='aperta' ORDER BY opened_at FOR UPDATE LOOP
          PERFORM public.resolve_purchase_delivery_dispute(v_dispute, CASE WHEN v_qty=0 THEN 'rifiutata' ELSE 'rettificata' END, v_basis, COALESCE(v_line->>'notes',v_line->>'missing_reason'), auth.uid());
        END LOOP;
      END IF;
      UPDATE public.purchase_delivery_items SET accepted_purchase_quantity = CASE WHEN purchase_unit_id IS NOT NULL THEN v_qty ELSE accepted_purchase_quantity END WHERE id=v_di.id;
    END LOOP;
    PERFORM public.accept_purchase_delivery(v_id, auth.uid());
  END IF;
  v_receipt := public.open_goods_receipt(v_id, auth.uid());
  FOR v_line IN SELECT value FROM jsonb_array_elements(_lines) LOOP
    IF v_line->>'extra_line_position' IS NOT NULL THEN
      SELECT * INTO v_di FROM public.purchase_delivery_items WHERE delivery_id = v_id AND id = (v_extra_items->>(v_line->>'extra_line_position'))::uuid;
      SELECT x INTO v_x FROM jsonb_array_elements(v_match->'extra_lines') x
        WHERE x->>'line_position' = v_line->>'extra_line_position' AND x->>'document_id' = v_line->>'ddt_document_id';
      v_line := v_line || jsonb_build_object('unit_cost', v_x->'price',
        'price_unit_code', CASE WHEN v_x->'price' <> 'null'::jsonb THEN v_di.unit_code END,
        'price_quantity', CASE WHEN v_x->'price' <> 'null'::jsonb THEN v_line->'quantity' END, 'notes', NULL);
    ELSE
      SELECT * INTO v_di FROM public.purchase_delivery_items WHERE delivery_id = v_id AND
        ((v_new AND order_item_id = (v_line->>'order_item_id')::uuid) OR (NOT v_new AND id = (v_line->>'delivery_item_id')::uuid));
    END IF;
    v_verified := (v_line->>'verified_quantity')::numeric;
    SELECT * INTO v_ri FROM public.goods_receipt_items WHERE receipt_id=v_receipt AND delivery_item_id=v_di.id;
    IF v_ri.id IS NULL AND v_verified > 0 THEN
      IF v_di.status='rifiutata' OR v_di.accepted_quantity IS NOT NULL OR v_di.declared_quantity IS NOT NULL OR v_di.purchase_unit_id IS NULL OR COALESCE(v_di.accepted_purchase_quantity,0)<=0 THEN RAISE EXCEPTION 'Riga non ammessa al carico: quantità accettata o unità incoerenti'; END IF;
      INSERT INTO public.goods_receipt_items(company_id,receipt_id,delivery_item_id,order_item_id,product_id,verified_quantity,unit_id,unit_code,stock_unit_id)
      VALUES(v_o.company_id,v_receipt,v_di.id,v_di.order_item_id,v_di.product_id,v_verified,v_di.unit_id,v_di.unit_code,v_di.unit_id) RETURNING * INTO v_ri;
    END IF;
    IF v_ri.id IS NOT NULL THEN
      SELECT id INTO v_price_id FROM public.units_of_measure WHERE company_id=v_o.company_id AND status='attivo' AND lower(code)=lower(v_line->>'price_unit_code') ORDER BY created_at LIMIT 1;
      PERFORM public.set_goods_receipt_item(v_ri.id, v_verified, v_line->>'producer', v_line->>'lot', (v_line->>'expiry')::date,
        (v_line->>'unit_cost')::numeric, v_line->>'notes', auth.uid(), v_price_id, v_line->>'price_unit_code', (v_line->>'price_quantity')::numeric,
        v_line->>'price_unit_code' IS NULL, v_line->>'price_quantity' IS NULL);
      UPDATE public.goods_receipt_items SET unit_cost=(v_line->>'unit_cost')::numeric, producer_name=v_line->>'producer',
        producer_lot_code=v_line->>'lot', expiry_date=(v_line->>'expiry')::date WHERE id=v_ri.id;
    END IF;
  END LOOP;
  FOR v_di IN SELECT * FROM public.purchase_delivery_items WHERE delivery_id=v_id AND line_type='sostituzione' AND replaces_order_item_id IS NOT NULL LOOP
    IF NOT EXISTS(SELECT 1 FROM public.purchase_order_items WHERE id=v_di.replaces_order_item_id AND order_id=_order_id) THEN RAISE EXCEPTION 'La sostituzione non appartiene a questo ordine'; END IF;
    UPDATE public.goods_receipt_items SET order_item_id=v_di.replaces_order_item_id WHERE receipt_id=v_receipt AND delivery_item_id=v_di.id;
  END LOOP;
  FOR v_line IN SELECT value FROM jsonb_array_elements(_lines) LOOP
    SELECT * INTO v_di FROM public.purchase_delivery_items WHERE delivery_id=v_id AND ((v_new AND order_item_id=(v_line->>'order_item_id')::uuid) OR (NOT v_new AND id=(v_line->>'delivery_item_id')::uuid));
    v_replacement := (v_replacements->>v_di.id::text)::uuid;
    IF v_replacement IS NOT NULL THEN
      SELECT * INTO v_ri FROM public.goods_receipt_items WHERE receipt_id=v_receipt AND delivery_item_id=v_replacement;
      IF v_ri.id IS NULL THEN RAISE EXCEPTION 'Riga sostitutiva non presente nel carico'; END IF;
      UPDATE public.goods_receipt_items SET order_item_id=(v_line->>'order_item_id')::uuid WHERE id=v_ri.id;
      SELECT id INTO v_price_id FROM public.units_of_measure WHERE company_id=v_o.company_id AND status='attivo' AND lower(code)=lower(v_line->>'price_unit_code') ORDER BY created_at LIMIT 1;
      PERFORM public.set_goods_receipt_item(v_ri.id,(v_line->>'substitute_quantity')::numeric,v_line->>'producer',v_line->>'lot',(v_line->>'expiry')::date,(v_line->>'unit_cost')::numeric,'Sostituzione al ricevimento',auth.uid(),v_price_id,v_line->>'price_unit_code',(v_line->>'price_quantity')::numeric,v_line->>'price_unit_code' IS NULL,v_line->>'price_quantity' IS NULL);
      UPDATE public.goods_receipt_items SET unit_cost=(v_line->>'unit_cost')::numeric,expiry_date=(v_line->>'expiry')::date WHERE id=v_ri.id;
    END IF;
  END LOOP;
  PERFORM public.confirm_goods_receipt(v_receipt, auth.uid());
  IF v_replacements <> '{}'::jsonb OR EXISTS(SELECT 1 FROM public.purchase_delivery_items WHERE delivery_id=v_id AND line_type='sostituzione') OR EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) x WHERE x->>'outcome' IN ('parziale','mancante') OR (x->>'quantity')::numeric < (x->>'arrived_quantity')::numeric) THEN
    UPDATE public.purchase_orders SET status='parzialmente_consegnato' WHERE id=_order_id;
  END IF;
  IF v_new AND v_replacements='{}'::jsonb THEN
    v_match := public.ddt_order_line_matches(_order_id);
    IF v_match->>'document_state'='un_documento'
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_match->'extra_lines') x WHERE COALESCE((x->>'already_loaded')::boolean,false) IS NOT TRUE AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_extra_lines) e WHERE e->>'ddt_document_id'=x->>'document_id' AND e->>'line_position'=x->>'line_position'))
       AND NOT EXISTS (SELECT 1 FROM public.purchase_order_items oi WHERE oi.order_id=_order_id AND NOT (
         COALESCE((SELECT sum(CASE WHEN oi.purchase_quantity IS NOT NULL THEN di.accepted_purchase_quantity ELSE ri.verified_quantity END) FROM public.goods_receipt_items ri JOIN public.goods_receipts r ON r.id=ri.receipt_id LEFT JOIN public.purchase_delivery_items di ON di.id=ri.delivery_item_id WHERE r.order_id=_order_id AND r.status='confermato' AND ri.order_item_id=oi.id AND ri.product_id=oi.product_id),0) >= COALESCE(oi.purchase_quantity,oi.ordered_quantity,0)
         OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_match->'lines') x WHERE x->>'order_item_id'=oi.id::text AND x->>'status' IN ('abbinata','differenza','eccedenza') AND (x->>'quantity')::numeric > 0 AND (x->>'quantity')::numeric=(SELECT sum(ri.verified_quantity) FROM public.goods_receipt_items ri JOIN public.goods_receipts r ON r.id=ri.receipt_id WHERE r.order_id=_order_id AND r.status='confermato' AND ri.order_item_id=oi.id AND ri.product_id=oi.product_id))
       )) THEN
      UPDATE public.purchase_orders SET status='consegnato' WHERE id=_order_id AND status='parzialmente_consegnato';
    END IF;
  END IF;
  INSERT INTO public.audit_events(company_id,actor_user_id,action,entity_type,entity_id,detail)
    VALUES(v_o.company_id,auth.uid(),'purchase_order.received_atomic','goods_receipt',v_receipt,
      jsonb_build_object('order_id',_order_id,'delivery_id',v_id,'request_key',_request_key,'fingerprint',v_fingerprint) || CASE WHEN jsonb_array_length(v_excess_lines)>0 THEN jsonb_build_object('excess_lines',v_excess_lines) ELSE '{}'::jsonb END
      || CASE WHEN jsonb_array_length(v_extra_lines)>0 THEN jsonb_build_object('extra_lines',v_extra_lines) ELSE '{}'::jsonb END);
  RETURN jsonb_build_object('receipt_id',v_receipt,'delivery_id',v_id,'duplicate',false);
END;
$function$;