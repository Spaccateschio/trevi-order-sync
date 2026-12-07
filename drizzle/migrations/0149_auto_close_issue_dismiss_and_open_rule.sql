-- Avviso «Ordini da controllare»: regola unica di visibilità e comando «Segna come controllato».
-- Nessuna modifica a auto_close_delivered_orders, _auto_close_receive_lines o receive_purchase_order.
ALTER TABLE public.purchase_order_auto_close_issues
  ADD COLUMN dismissed_at timestamptz,
  ADD COLUMN dismissed_by uuid,
  ADD COLUMN dismissed_reason text;

-- Un avviso è aperto solo finché la chiusura automatica potrebbe ancora riprovare (ordine aperto, nessun carico confermato)
-- e nessuno lo ha segnato come controllato per lo stesso motivo.
CREATE OR REPLACE FUNCTION public._auto_close_issue_open(_order_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.purchase_order_auto_close_issues i
      JOIN public.purchase_orders o ON o.id = i.order_id
     WHERE i.order_id = _order_id AND i.resolved_at IS NULL
       AND (i.dismissed_at IS NULL OR i.reason IS DISTINCT FROM i.dismissed_reason)
       AND o.status IN ('inviato', 'parzialmente_consegnato')
       AND NOT EXISTS (SELECT 1 FROM public.goods_receipts g WHERE g.order_id = o.id AND g.status = 'confermato'))
$fn$;
REVOKE ALL ON FUNCTION public._auto_close_issue_open(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._auto_close_issue_open(uuid) TO service_role;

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
     AND public._auto_close_issue_open(i.order_id)
   ORDER BY i.first_detected_at
$fn$;
REVOKE ALL ON FUNCTION public.seller_auto_close_issues() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seller_auto_close_issues() TO authenticated, service_role;

-- La home usa la stessa regola: si aggiunge solo la condizione, il resto delle due letture resta identico.
DO $mig$
DECLARE
  v_pat text := 'a.seller_company_id = c AND a.resolved_at IS NULL';
  v_new text := 'a.seller_company_id = c AND a.resolved_at IS NULL AND public._auto_close_issue_open(a.order_id)';
  v_fn regprocedure; v_def text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY['public.home_day_summary(uuid)'::regprocedure, 'public.home_day_detail(uuid,text)'::regprocedure] LOOP
    v_def := pg_get_functiondef(v_fn);
    IF (length(v_def) - length(replace(v_def, v_pat, ''))) / length(v_pat) <> 1 THEN
      RAISE EXCEPTION 'Condizione attesa non trovata una sola volta in %', v_fn;
    END IF;
    EXECUTE replace(v_def, v_pat, v_new);
  END LOOP;
END $mig$;

-- «Segna come controllato»: solo un collaboratore dell'azienda fornitrice dell'ordine; non tocca ordine, DDT o merce.
CREATE OR REPLACE FUNCTION public.dismiss_auto_close_issue(_order_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_i public.purchase_order_auto_close_issues;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
  SELECT * INTO v_i FROM public.purchase_order_auto_close_issues WHERE order_id = _order_id FOR UPDATE;
  IF v_i.order_id IS NULL OR NOT public.is_company_member(v_i.seller_company_id) THEN
    RAISE EXCEPTION 'Avviso non trovato';
  END IF;
  IF NOT public._auto_close_issue_open(_order_id) THEN RETURN false; END IF;
  UPDATE public.purchase_order_auto_close_issues
     SET dismissed_at = now(), dismissed_by = auth.uid(), dismissed_reason = reason
   WHERE order_id = _order_id;
  INSERT INTO public.audit_events (company_id, actor_user_id, action, entity_type, entity_id, detail)
  VALUES (v_i.seller_company_id, auth.uid(), 'purchase_order.auto_close_issue_dismissed', 'purchase_order', _order_id,
          jsonb_build_object('reason', v_i.reason));
  RETURN true;
END $fn$;
REVOKE ALL ON FUNCTION public.dismiss_auto_close_issue(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dismiss_auto_close_issue(uuid) TO authenticated, service_role;