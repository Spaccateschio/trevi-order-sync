-- Regola di Andrea (18/12): l'email di associazione deve portare chi non ha ancora un
-- accesso a una pagina dove sceglie la password, prima di confermare le aziende.

-- 1) Token d'accesso emesso con l'invito: conservato solo come hash, invisibile ai client.
CREATE TABLE public.customer_link_request_access_secrets (
  request_id uuid PRIMARY KEY REFERENCES public.customer_link_requests(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.customer_link_request_access_secrets TO service_role;
REVOKE ALL ON public.customer_link_request_access_secrets FROM anon, authenticated;
ALTER TABLE public.customer_link_request_access_secrets ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.customer_link_request_access_secrets IS 'Hash del token d''accesso allegato all''email di associazione: nessun client lo legge, viene confrontato solo dentro customer_link_access_preview.';

-- 2) La prenotazione dell'invio emette il token e lo restituisce una sola volta, per il link nell'email.
CREATE OR REPLACE FUNCTION public.reserve_customer_link_email(_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.customer_link_requests; raw text;
BEGIN
 SELECT * INTO req FROM public.customer_link_requests WHERE id=_request_id FOR UPDATE;
 IF auth.uid() IS NULL OR req.id IS NULL OR NOT public.is_company_admin(req.seller_company_id) THEN RAISE EXCEPTION 'Invio non consentito'; END IF;
 IF req.expires_at<=now() OR req.email_state<>'non_inviata' THEN RAISE EXCEPTION 'Invio già prenotato o richiesta scaduta'; END IF;
 UPDATE public.customer_link_requests SET email_state='prenotata' WHERE id=req.id;
 raw := encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
 INSERT INTO public.customer_link_request_access_secrets(request_id, token_hash)
  VALUES(req.id, encode(sha256(convert_to(raw,'UTF8')),'hex'))
  ON CONFLICT (request_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, created_at = now();
 RETURN jsonb_build_object('recipient',req.owner_email,'sellerName',(SELECT legal_name FROM public.companies WHERE id=req.seller_company_id),'companies',(SELECT jsonb_agg(legal_name ORDER BY legal_name) FROM public.customer_link_request_items WHERE request_id=req.id),'accessToken',raw);
END $function$;

-- 3) Lettura pubblica della richiesta dal link: autorizza il token, non l'account.
CREATE OR REPLACE FUNCTION public.customer_link_access_preview(_request_id uuid, _token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $function$
DECLARE req public.customer_link_requests; has_account boolean;
BEGIN
 IF _request_id IS NULL OR _token IS NULL OR length(_token) NOT BETWEEN 32 AND 200 THEN
  RETURN jsonb_build_object('status','non_valido');
 END IF;
 SELECT * INTO req FROM public.customer_link_requests WHERE id=_request_id;
 IF req.id IS NULL OR NOT EXISTS(
   SELECT 1 FROM public.customer_link_request_access_secrets s
    WHERE s.request_id = req.id AND s.token_hash = encode(sha256(convert_to(_token,'UTF8')),'hex')) THEN
  RETURN jsonb_build_object('status','non_valido');
 END IF;
 IF req.expires_at <= now() THEN RETURN jsonb_build_object('status','scaduto'); END IF;
 SELECT EXISTS(SELECT 1 FROM auth.users u WHERE lower(btrim(u.email)) = req.owner_email) INTO has_account;
 RETURN jsonb_build_object('status','ok','email',req.owner_email,
  'sellerName',(SELECT legal_name FROM public.companies WHERE id=req.seller_company_id),
  'companies',(SELECT jsonb_agg(legal_name ORDER BY legal_name) FROM public.customer_link_request_items WHERE request_id=req.id),
  'hasAccount',has_account,
  'pending',(SELECT count(*) FROM public.customer_link_request_items i WHERE i.request_id=req.id AND i.state IN ('in_attesa','in_attesa_amministratore','approvata')));
END $function$;

REVOKE EXECUTE ON FUNCTION public.customer_link_access_preview(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_link_access_preview(uuid,text) TO anon, authenticated, service_role;