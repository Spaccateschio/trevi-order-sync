-- Passo 3: abbinamento flessibile. Il codice ripetuto abbinato per posizione segue le regole delle altre righe
-- (non resta più «da controllare»); a una persona restano solo U.M. non riconducibile al magazzino e righe
-- che Incassi segna da controllare o senza quantità. In più: unità normalizzata e, per le righe in più,
-- se si possono caricare a parte e se sono già state caricate. Sola lettura, nessun dato scritto.
CREATE OR REPLACE FUNCTION public.ddt_order_line_matches(_order_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_o public.purchase_orders; v_doc public.supplier_delivery_documents;
  v_total integer; v_valid boolean := false; v_state text; v_state_reason text;
  v_docs jsonb; v_items jsonb; v_dl jsonb := '[]'::jsonb; v_lines jsonb := '[]'::jsonb; v_extra jsonb := '[]'::jsonb;
  v_ni integer; v_nd integer := 0; v_pair integer[]; v_exact boolean[]; v_used boolean[];
  i integer; j integer; v_it jsonb; v_l jsonb; v_code text;
  v_q numeric; v_u text; v_p numeric; v_pur text; v_stock text; v_n_ord integer; v_n_doc integer;
  v_status text; v_reason text; v_basis text; v_repeated boolean; v_same jsonb; v_loaded boolean; v_why text;
BEGIN
  SELECT * INTO v_o FROM public.purchase_orders WHERE id = _order_id;
  IF v_o.id IS NULL THEN RAISE EXCEPTION 'Ordine non trovato'; END IF;
  -- Utente: solo membri dell'azienda che ha fatto l'ordine. Senza utente: solo il sistema.
  IF auth.uid() IS NOT NULL THEN
    IF NOT public.is_company_member(v_o.company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  ELSIF COALESCE(auth.role(), 'service_role') <> 'service_role' THEN
    RAISE EXCEPTION 'Accesso non consentito';
  END IF;

  -- Righe d'ordine nell'ordine di comparsa.
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', oi.id, 'name', oi.product_name, 'raw_code', oi.supplier_product_code,
      'code', upper(btrim(COALESCE(oi.supplier_product_code, ''))),
      'p', COALESCE(oi.purchase_quantity, oi.ordered_quantity),
      'pur_raw', CASE WHEN oi.purchase_quantity IS NOT NULL THEN COALESCE(oi.purchase_unit_code, oi.unit_code) ELSE oi.unit_code END,
      'stock_raw', oi.unit_code) ORDER BY oi.created_at, oi.id), '[]'::jsonb)
    INTO v_items FROM public.purchase_order_items oi WHERE oi.order_id = _order_id;
  v_ni := jsonb_array_length(v_items);

  -- Documenti che contano per l'ordine (stesso conteggio prudente di oggi: qualunque documento non «non consegnato»).
  SELECT count(*), COALESCE(jsonb_agg(jsonb_build_object('document_id', d.id, 'doc_number', d.doc_number, 'doc_date', d.doc_date,
      'doc_type', d.doc_type, 'link_status', d.link_status, 'consegna_stato', d.consegna_stato, 'consegna_at', d.consegna_at)
      ORDER BY d.doc_date NULLS LAST, d.received_at, d.id), '[]'::jsonb)
    INTO v_total, v_docs FROM public.supplier_delivery_documents d
   WHERE d.purchase_order_id = _order_id AND d.buyer_company_id = v_o.company_id
     AND d.consegna_stato IS DISTINCT FROM 'non_consegnato';

  IF v_total = 0 THEN
    v_state := 'nessun_documento'; v_state_reason := 'Nessun documento di consegna collegato';
  ELSIF v_total > 1 THEN
    v_state := 'piu_documenti'; v_state_reason := 'Più documenti per questo ordine';
  ELSE
    -- Un solo documento: deve essere un DDT di Incassi collegato, dello stesso cliente e dello stesso fornitore.
    SELECT d.* INTO v_doc FROM public.supplier_delivery_documents d
      JOIN public.supplier_customer_relations rel ON rel.id = v_o.relation_id
       AND rel.buyer_company_id = v_o.company_id AND rel.supplier_record_id = v_o.supplier_record_id
       AND rel.seller_company_id = d.seller_company_id
     WHERE d.purchase_order_id = _order_id AND d.buyer_company_id = v_o.company_id
       AND d.consegna_stato IS DISTINCT FROM 'non_consegnato'
       AND d.source = 'trevi_incassi' AND d.doc_type = 'ddt' AND d.link_status = 'collegato';
    IF v_doc.id IS NULL THEN
      v_state := 'documento_non_valido'; v_state_reason := 'Il documento collegato non è un DDT valido per questo ordine';
    ELSIF jsonb_typeof(v_doc.lines) IS DISTINCT FROM 'array' OR jsonb_array_length(v_doc.lines) = 0 THEN
      v_state := 'documento_non_valido'; v_state_reason := 'DDT senza righe';
    ELSE
      v_state := 'un_documento'; v_valid := true;
      SELECT jsonb_agg(jsonb_build_object(
          'pos', x.ord, 'code', upper(btrim(COALESCE(x.l->>'code', ''))), 'raw_code', x.l->>'code',
          'description', x.l->>'description',
          'qty', CASE WHEN jsonb_typeof(x.l->'qty') = 'number' THEN x.l->'qty' END,
          'um', NULLIF(btrim(COALESCE(x.l->>'um', '')), ''),
          'u', (SELECT CASE WHEN t.v IN ('pz', 'pezzo', 'pezzi') THEN 'pz' ELSE t.v END
                  FROM (SELECT lower(btrim(COALESCE(NULLIF(x.l->>'um_normalized', ''), x.l->>'um', ''))) AS v) t),
          'price', CASE WHEN jsonb_typeof(x.l->'price') = 'number' THEN x.l->'price' END,
          'needs_review', COALESCE(x.l->>'needs_review', 'false') = 'true') ORDER BY x.ord)
        INTO v_dl FROM jsonb_array_elements(v_doc.lines) WITH ORDINALITY AS x(l, ord);
      v_nd := jsonb_array_length(v_dl);
    END IF;
  END IF;

  v_pair := array_fill(0, ARRAY[GREATEST(v_ni, 1)]);
  v_exact := array_fill(false, ARRAY[GREATEST(v_ni, 1)]);
  v_used := array_fill(false, ARRAY[GREATEST(v_nd, 1)]);

  IF v_valid THEN
    -- Primo giro: dentro lo stesso codice, coppie con stessa quantità e stessa unità.
    FOR i IN 1..v_ni LOOP
      v_it := v_items->(i - 1);
      CONTINUE WHEN v_it->>'code' = '' OR v_it->'p' = 'null'::jsonb;
      v_pur := lower(btrim(COALESCE(v_it->>'pur_raw', '')));
      IF v_pur IN ('pz', 'pezzo', 'pezzi') THEN v_pur := 'pz'; END IF;
      CONTINUE WHEN v_pur = '';
      FOR j IN 1..v_nd LOOP
        v_l := v_dl->(j - 1);
        IF NOT v_used[j] AND v_l->>'code' = v_it->>'code' AND v_l->'qty' <> 'null'::jsonb
           AND (v_l->>'qty')::numeric = (v_it->>'p')::numeric AND v_l->>'u' = v_pur THEN
          v_pair[i] := j; v_exact[i] := true; v_used[j] := true; EXIT;
        END IF;
      END LOOP;
    END LOOP;
    -- Secondo giro: le restanti, nell'ordine in cui compaiono. Una riga del DDT va a una sola riga d'ordine.
    FOR i IN 1..v_ni LOOP
      v_it := v_items->(i - 1);
      CONTINUE WHEN v_pair[i] <> 0 OR v_it->>'code' = '';
      FOR j IN 1..v_nd LOOP
        IF NOT v_used[j] AND (v_dl->(j - 1))->>'code' = v_it->>'code' THEN
          v_pair[i] := j; v_used[j] := true; EXIT;
        END IF;
      END LOOP;
    END LOOP;
  END IF;

  FOR i IN 1..v_ni LOOP
    v_it := v_items->(i - 1); v_code := v_it->>'code'; v_l := NULL; v_basis := NULL; v_repeated := false;
    v_p := (v_it->>'p')::numeric;
    v_pur := lower(btrim(COALESCE(v_it->>'pur_raw', '')));
    IF v_pur IN ('pz', 'pezzo', 'pezzi') THEN v_pur := 'pz'; END IF;
    v_stock := lower(btrim(COALESCE(v_it->>'stock_raw', '')));
    IF v_stock IN ('pz', 'pezzo', 'pezzi') THEN v_stock := 'pz'; END IF;
    IF NOT v_valid THEN
      v_status := CASE WHEN v_state = 'nessun_documento' THEN 'mancante' ELSE 'da_controllare' END;
      v_reason := v_state_reason;
    ELSIF v_code = '' THEN
      v_status := 'mancante'; v_reason := 'Riga d''ordine senza codice articolo del fornitore';
    ELSE
      SELECT count(*) INTO v_n_ord FROM jsonb_array_elements(v_items) x WHERE x->>'code' = v_code;
      SELECT count(*) INTO v_n_doc FROM jsonb_array_elements(v_dl) x WHERE x->>'code' = v_code;
      v_repeated := v_n_ord > 1 OR v_n_doc > 1;
      IF v_pair[i] = 0 THEN
        v_status := 'mancante';
        v_reason := CASE WHEN v_n_doc = 0 THEN 'Articolo non presente nel documento'
                         ELSE 'Codice ripetuto nell''ordine: nel documento non c''è una riga per questa' END;
      ELSE
        v_l := v_dl->(v_pair[i] - 1);
        v_q := (v_l->>'qty')::numeric; v_u := v_l->>'u';
        IF (v_l->>'needs_review')::boolean OR v_q IS NULL OR v_q <= 0 OR v_u = '' THEN
          v_status := 'da_controllare'; v_reason := 'Quantità o unità del documento da controllare';
        ELSIF v_u = 'pz' AND v_q <> trunc(v_q) THEN
          v_status := 'da_controllare'; v_reason := 'Pezzi con decimali';
        ELSIF v_stock = '' OR v_p IS NULL OR v_p <= 0 THEN
          v_status := 'da_controllare'; v_reason := 'Riga d''ordine senza U.M. di magazzino o quantità';
        ELSIF v_u <> v_stock THEN
          v_status := 'da_controllare';
          v_reason := format('U.M. del documento (%s) non riconducibile al magazzino (%s)', v_u, v_stock);
        ELSIF v_pur = v_stock THEN
          v_basis := 'ordine';
          IF v_q = v_p THEN v_status := 'abbinata'; v_reason := NULL;
          ELSIF v_q > v_p AND v_u = 'kg' THEN v_status := 'eccedenza'; v_reason := 'Quantità superiore all''ordinato';
          ELSIF v_q > v_p THEN v_status := 'differenza'; v_reason := 'Quantità superiore all''ordinato';
          ELSE v_status := 'differenza'; v_reason := 'Quantità inferiore all''ordinato'; END IF;
        ELSE
          -- Ordinato in pezzi/casse, consegnato nella U.M. di magazzino: la quantità di magazzino è quella del documento.
          v_basis := 'magazzino'; v_status := 'abbinata';
          v_reason := format('Ordinato in %s, consegnato in %s: quantità di magazzino dal documento', COALESCE(NULLIF(v_pur, ''), '—'), v_u);
        END IF;
      END IF;
    END IF;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'order_item_id', v_it->'id', 'order_position', i, 'supplier_product_code', v_it->'raw_code', 'product_name', v_it->'name',
      'ordered_quantity', v_it->'p', 'ordered_unit', v_it->'pur_raw', 'stock_unit', v_it->'stock_raw',
      'document_id', CASE WHEN v_l IS NOT NULL THEN v_doc.id END,
      'doc_number', CASE WHEN v_l IS NOT NULL THEN v_doc.doc_number END,
      'line_position', CASE WHEN v_l IS NOT NULL THEN v_l->'pos' END,
      'description', CASE WHEN v_l IS NOT NULL THEN v_l->'description' END,
      'quantity', CASE WHEN v_l IS NOT NULL THEN v_l->'qty' END,
      'unit', CASE WHEN v_l IS NOT NULL THEN v_l->'um' END,
      'unit_normalized', CASE WHEN v_l IS NOT NULL THEN v_l->'u' END,
      'price', CASE WHEN v_l IS NOT NULL THEN v_l->'price' END,
      'status', v_status, 'reason', v_reason, 'quantity_basis', v_basis, 'repeated_code', v_repeated));
  END LOOP;

  -- Righe del documento rimaste senza riga d'ordine: «riga in più», mai sommate.
  IF v_valid THEN
    FOR j IN 1..v_nd LOOP
      CONTINUE WHEN v_used[j];
      v_l := v_dl->(j - 1);
      -- Caricabile a parte solo sul prodotto della prima riga d'ordine con lo stesso codice, nella sua U.M. di magazzino.
      v_same := NULL; v_why := NULL;
      IF v_l->>'code' <> '' THEN
        SELECT x INTO v_same FROM jsonb_array_elements(v_items) WITH ORDINALITY AS t(x, ord) WHERE x->>'code' = v_l->>'code' ORDER BY ord LIMIT 1;
      END IF;
      v_q := (v_l->>'qty')::numeric; v_u := v_l->>'u';
      v_stock := lower(btrim(COALESCE(v_same->>'stock_raw', '')));
      IF v_stock IN ('pz', 'pezzo', 'pezzi') THEN v_stock := 'pz'; END IF;
      v_loaded := EXISTS (SELECT 1 FROM public.audit_events a WHERE a.company_id = v_o.company_id
        AND a.action = 'purchase_order.received_atomic' AND a.detail->>'order_id' = _order_id::text
        AND a.detail->'extra_lines' @> jsonb_build_array(jsonb_build_object('ddt_document_id', v_doc.id, 'line_position', v_l->'pos')));
      v_why := CASE WHEN v_loaded THEN 'Già caricata a parte'
        WHEN v_l->>'code' = '' THEN 'Riga senza codice articolo: non si può caricare da qui'
        WHEN v_same IS NULL THEN 'Articolo non ordinato: non si può caricare da qui'
        WHEN (v_l->>'needs_review')::boolean OR v_q IS NULL OR v_q <= 0 OR v_u = '' THEN 'Quantità o unità del documento da controllare'
        WHEN v_u = 'pz' AND v_q <> trunc(v_q) THEN 'Pezzi con decimali'
        WHEN v_stock = '' OR v_u <> v_stock THEN format('U.M. del documento (%s) diversa dal magazzino (%s)', v_u, COALESCE(NULLIF(v_stock, ''), '—'))
        END;
      v_extra := v_extra || jsonb_build_array(jsonb_build_object(
        'unit_normalized', v_l->'u', 'same_code_order_item_id', v_same->'id', 'already_loaded', v_loaded,
        'loadable', v_why IS NULL, 'not_loadable_reason', v_why) || jsonb_build_object(
        'document_id', v_doc.id, 'doc_number', v_doc.doc_number, 'line_position', v_l->'pos',
        'code', v_l->'raw_code', 'description', v_l->'description', 'quantity', v_l->'qty', 'unit', v_l->'um',
        'price', v_l->'price', 'needs_review', v_l->'needs_review',
        'reason', CASE WHEN v_l->>'code' = '' THEN 'Riga del documento senza codice articolo'
                       WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(v_items) x WHERE x->>'code' = v_l->>'code')
                         THEN 'Riga in più nel documento: stesso codice di una riga già abbinata'
                       ELSE 'Articolo non presente nell''ordine' END));
    END LOOP;
  END IF;

  RETURN jsonb_build_object('order_id', _order_id, 'document_state', v_state, 'document_state_reason', v_state_reason,
    'documents', v_docs, 'lines', v_lines, 'extra_lines', v_extra);
END $fn$;

COMMENT ON FUNCTION public.ddt_order_line_matches(uuid) IS
  'Sola lettura: abbinamento riga per riga DDT ↔ righe d''ordine. Unica regola per proposta e conferma carico (passo 3); chiusura automatica dal passo 4.';