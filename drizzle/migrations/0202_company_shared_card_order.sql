CREATE TABLE public.company_card_order (company_id uuid PRIMARY KEY REFERENCES public.companies(id), mode text NOT NULL DEFAULT 'alfabetico' CHECK(mode IN ('personalizzata','alfabetico','categoria','settore','fornitore')), product_ids uuid[] NOT NULL DEFAULT '{}', version integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.company_card_order TO authenticated;
GRANT ALL ON public.company_card_order TO service_role;
ALTER TABLE public.company_card_order ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_read ON public.company_card_order FOR SELECT TO authenticated USING(public.is_company_member(company_id));
CREATE FUNCTION public.manage_company_card_order(_member_id uuid, _mode text DEFAULT NULL, _product_ids uuid[] DEFAULT '{}', _version integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE company uuid; current_row public.company_card_order; ids uuid[];
BEGIN
SELECT m.company_id INTO company FROM public.company_members m WHERE m.id=_member_id AND m.user_id=auth.uid() AND m.status='attivo';
IF company IS NULL THEN RAISE EXCEPTION 'Accesso riservato ai membri attivi dell’azienda'; END IF;
IF _mode IS NULL THEN
 SELECT * INTO current_row FROM public.company_card_order WHERE company_id=company;
 RETURN jsonb_build_object('mode',coalesce(current_row.mode,'alfabetico'),'productIds',coalesce(current_row.product_ids,'{}'::uuid[]),'version',coalesce(current_row.version,0));
END IF;
IF _mode NOT IN ('personalizzata','alfabetico','categoria','settore','fornitore') OR _version IS NULL OR _product_ids IS NULL THEN RAISE EXCEPTION 'Ordinamento non valido'; END IF;
IF cardinality(_product_ids)>20000 OR cardinality(_product_ids)<>(SELECT count(DISTINCT x) FROM unnest(_product_ids) x) OR EXISTS(SELECT 1 FROM unnest(_product_ids) x WHERE NOT EXISTS(SELECT 1 FROM public.products p WHERE p.id=x AND p.company_id=company)) THEN RAISE EXCEPTION 'La sequenza contiene prodotti non validi per questa azienda'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('company_card_order:'||company::text,0));
SELECT * INTO current_row FROM public.company_card_order WHERE company_id=company FOR UPDATE;
IF coalesce(current_row.version,0)<>_version THEN RAISE EXCEPTION 'La sequenza è stata modificata da un’altra persona. Riapri Ordine card e riprova.'; END IF;
INSERT INTO public.company_card_order(company_id,mode,product_ids,version) VALUES(company,_mode,_product_ids,_version+1)
ON CONFLICT(company_id) DO UPDATE SET mode=excluded.mode,product_ids=excluded.product_ids,version=excluded.version,updated_at=now();
RETURN jsonb_build_object('mode',_mode,'productIds',_product_ids,'version',_version+1);
END; $$;
REVOKE ALL ON FUNCTION public.manage_company_card_order(uuid,text,uuid[],integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_company_card_order(uuid,text,uuid[],integer) TO authenticated;