CREATE OR REPLACE FUNCTION public.customer_link_inbox(_seller_company_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE caller_email text; verified timestamptz; result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 SELECT lower(btrim(u.email)),u.email_confirmed_at INTO caller_email,verified FROM auth.users u WHERE u.id=auth.uid();
 IF verified IS NULL THEN RAISE EXCEPTION 'Verifica prima la tua email'; END IF;
 IF _seller_company_id IS NOT NULL AND NOT public.is_company_member(_seller_company_id) THEN RAISE EXCEPTION 'Accesso non consentito'; END IF;
 SELECT coalesce(jsonb_agg(row_data ORDER BY created_at DESC),'[]'::jsonb) INTO result FROM (
 SELECT r.created_at,jsonb_build_object('id',r.id,'supplierName',c.legal_name,'ownerEmail',r.owner_email,'expiresAt',r.expires_at,'emailState',r.email_state,
 'items',(SELECT jsonb_agg(jsonb_build_object('id',i.id,'recordId',i.customer_record_id,'name',i.legal_name,'vat',i.vat_number,'state',i.state,'reason',i.reason,
 'canApprove',coalesce(public.is_company_owner(i.buyer_company_id),false),'recipient',r.owner_email=caller_email,'buyerCompanyId',i.buyer_company_id) ORDER BY i.legal_name,i.id)
 FROM public.customer_link_request_items i WHERE i.request_id=r.id AND
 ((_seller_company_id IS NOT NULL AND r.seller_company_id=_seller_company_id) OR r.owner_email=caller_email OR public.is_company_admin(i.buyer_company_id)))) AS row_data
 FROM public.customer_link_requests r JOIN public.companies c ON c.id=r.seller_company_id
 WHERE (_seller_company_id IS NOT NULL AND r.seller_company_id=_seller_company_id) OR
 (_seller_company_id IS NULL AND r.expires_at>now() AND EXISTS(SELECT 1 FROM public.customer_link_request_items i WHERE i.request_id=r.id AND i.state IN ('in_attesa','in_attesa_amministratore','approvata') AND (r.owner_email=caller_email OR public.is_company_admin(i.buyer_company_id))))
 ORDER BY r.created_at DESC,r.id DESC LIMIT 100
 ) sub;
 RETURN result;
END $$;