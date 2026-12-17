CREATE TABLE public.customer_link_groups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 seller_company_id uuid NOT NULL REFERENCES public.companies(id),
 owner_email text NOT NULL CHECK (owner_email = lower(btrim(owner_email)) AND owner_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' AND length(owner_email) <= 254),
 color text NOT NULL CHECK (color IN ('p01','p06','p03','p08','p05','p07','p10','p12')),
 created_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (seller_company_id, owner_email)
);
CREATE TABLE public.customer_link_group_members (
 customer_record_id uuid PRIMARY KEY REFERENCES public.customer_records(id),
 group_id uuid NOT NULL REFERENCES public.customer_link_groups(id) ON DELETE CASCADE,
 seller_company_id uuid NOT NULL REFERENCES public.companies(id),
 added_by uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_link_group_members_group_idx ON public.customer_link_group_members (group_id);
CREATE INDEX customer_link_group_members_company_idx ON public.customer_link_group_members (seller_company_id);

GRANT SELECT ON public.customer_link_groups, public.customer_link_group_members TO authenticated;
GRANT ALL ON public.customer_link_groups, public.customer_link_group_members TO service_role;
ALTER TABLE public.customer_link_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_link_group_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY customer_link_groups_read ON public.customer_link_groups FOR SELECT TO authenticated USING (public.is_company_member(seller_company_id));
CREATE POLICY customer_link_group_members_read ON public.customer_link_group_members FOR SELECT TO authenticated USING (public.is_company_member(seller_company_id));
COMMENT ON TABLE public.customer_link_groups IS 'Supplier-side grouping of customer records under one owner email with a row colour. Presentation for the seller only: grants no access and changes no relation. Writes only via associate_customer_records / unlink_customer_records / set_customer_link_group_color.';

CREATE OR REPLACE FUNCTION public.associate_customer_records(_record_ids uuid[], _owner_email text, _color text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 ids uuid[] := ARRAY(SELECT DISTINCT x FROM unnest(coalesce(_record_ids, '{}')) AS x WHERE x IS NOT NULL);
 email text := lower(btrim(coalesce(_owner_email, '')));
 company uuid; companies_count integer; found_count integer; result uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 IF coalesce(array_length(ids, 1), 0) = 0 THEN RAISE EXCEPTION 'Seleziona almeno un cliente'; END IF;
 IF email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' OR length(email) > 254 THEN RAISE EXCEPTION 'Email del titolare non valida'; END IF;
 IF _color IS NULL OR _color NOT IN ('p01','p06','p03','p08','p05','p07','p10','p12') THEN RAISE EXCEPTION 'Colore non valido'; END IF;
 SELECT count(*), count(DISTINCT seller_company_id), min(seller_company_id::text)::uuid
 INTO found_count, companies_count, company
 FROM public.customer_records WHERE id = ANY(ids);
 IF found_count <> array_length(ids, 1) OR companies_count <> 1 THEN RAISE EXCEPTION 'Clienti non validi'; END IF;
 IF NOT public.is_company_admin(company) THEN RAISE EXCEPTION 'Solo un amministratore può associare le aziende'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('customer_link_groups:' || company::text));
 SELECT id INTO result FROM public.customer_link_groups WHERE seller_company_id = company AND owner_email = email;
 IF result IS NULL THEN
  IF array_length(ids, 1) < 2 THEN RAISE EXCEPTION 'Per un nuovo gruppo servono almeno due clienti'; END IF;
  INSERT INTO public.customer_link_groups(seller_company_id, owner_email, color, created_by)
  VALUES (company, email, _color, auth.uid()) RETURNING id INTO result;
 END IF;
 INSERT INTO public.customer_link_group_members(customer_record_id, group_id, seller_company_id, added_by)
 SELECT x, result, company, auth.uid() FROM unnest(ids) AS x
 ON CONFLICT (customer_record_id) DO UPDATE SET group_id = EXCLUDED.group_id, added_by = EXCLUDED.added_by, created_at = now();
 DELETE FROM public.customer_link_groups g
 WHERE g.seller_company_id = company AND g.id <> result
  AND (SELECT count(*) FROM public.customer_link_group_members m WHERE m.group_id = g.id) < 2;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.unlink_customer_records(_record_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 ids uuid[] := ARRAY(SELECT DISTINCT x FROM unnest(coalesce(_record_ids, '{}')) AS x WHERE x IS NOT NULL);
 company uuid; companies_count integer; removed integer;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 SELECT count(DISTINCT seller_company_id), min(seller_company_id::text)::uuid INTO companies_count, company
 FROM public.customer_link_group_members WHERE customer_record_id = ANY(ids);
 IF companies_count = 0 THEN RETURN 0; END IF;
 IF companies_count <> 1 THEN RAISE EXCEPTION 'Clienti non validi'; END IF;
 IF NOT public.is_company_admin(company) THEN RAISE EXCEPTION 'Solo un amministratore può scollegare le aziende'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('customer_link_groups:' || company::text));
 DELETE FROM public.customer_link_group_members WHERE customer_record_id = ANY(ids) AND seller_company_id = company;
 GET DIAGNOSTICS removed = ROW_COUNT;
 DELETE FROM public.customer_link_groups g
 WHERE g.seller_company_id = company
  AND (SELECT count(*) FROM public.customer_link_group_members m WHERE m.group_id = g.id) < 2;
 RETURN removed;
END $$;

CREATE OR REPLACE FUNCTION public.set_customer_link_group_color(_group_id uuid, _color text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE company uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Accesso richiesto'; END IF;
 IF _color IS NULL OR _color NOT IN ('p01','p06','p03','p08','p05','p07','p10','p12') THEN RAISE EXCEPTION 'Colore non valido'; END IF;
 SELECT seller_company_id INTO company FROM public.customer_link_groups WHERE id = _group_id;
 IF company IS NULL THEN RAISE EXCEPTION 'Gruppo non trovato'; END IF;
 IF NOT public.is_company_admin(company) THEN RAISE EXCEPTION 'Solo un amministratore può cambiare il colore'; END IF;
 UPDATE public.customer_link_groups SET color = _color, updated_at = now() WHERE id = _group_id;
END $$;

REVOKE ALL ON FUNCTION public.associate_customer_records(uuid[], text, text), public.unlink_customer_records(uuid[]), public.set_customer_link_group_color(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.associate_customer_records(uuid[], text, text), public.unlink_customer_records(uuid[]), public.set_customer_link_group_color(uuid, text) TO authenticated, service_role;