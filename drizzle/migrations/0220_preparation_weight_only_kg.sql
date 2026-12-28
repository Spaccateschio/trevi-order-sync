CREATE OR REPLACE FUNCTION public.preparation_weight_only_kg(_order text, _sale text) RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce(nullif(btrim(_order),'') IS NOT NULL AND public.preparation_field_mode(_order,_sale)='count-weight' AND public.preparation_normalize_unit(_sale)='kg',false) $$;
REVOKE ALL ON FUNCTION public.preparation_weight_only_kg(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.preparation_weight_only_kg(text,text) TO authenticated,service_role;
ALTER TABLE public.order_preparation_lines DROP CONSTRAINT order_preparation_lines_check;
ALTER TABLE public.order_preparation_lines ADD CONSTRAINT order_preparation_lines_check CHECK (state <> 'confirmed' OR prepared_quantity IS NOT NULL OR effective_weight_kg IS NOT NULL);
DO $patch$
DECLARE d text; old text; fresh text; pair text[]; obj regprocedure;
BEGIN
 d:=pg_get_functiondef('public.manage_order_preparation(uuid,text,text,integer,uuid,integer,uuid,numeric,numeric,text,text,boolean)'::regprocedure);
 FOREACH pair SLICE 1 IN ARRAY ARRAY[
 ARRAY[$s$(_quantity IS NULL OR _quantity <= 0 OR _quantity >= 'Infinity'::numeric OR (_weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric)))$s$,$s$((_quantity IS NULL AND NOT (public.preparation_weight_only_kg(coalesce(nullif(btrim(i.purchase_unit_code),''),ln.unit_code,_unit_code),i.price_unit_code) AND _weight_kg IS NOT NULL)) OR _quantity <= 0 OR _quantity >= 'Infinity'::numeric OR (_weight_kg IS NOT NULL AND (_weight_kg <= 0 OR _weight_kg >= 'Infinity'::numeric)))$s$],
 ARRAY[$s$q := ln.prepared_quantity + _quantity;$s$,$s$q := CASE WHEN ln.prepared_quantity IS NULL OR _quantity IS NULL THEN NULL ELSE ln.prepared_quantity + _quantity END;$s$],
 ARRAY[$s$WHEN q IS NOT NULL THEN 'confirmed'$s$,$s$WHEN q IS NOT NULL OR (public.preparation_weight_only_kg(coalesce(nullif(btrim(i.purchase_unit_code),''),ln.unit_code,_unit_code),i.price_unit_code) AND w IS NOT NULL) THEN 'confirmed'$s$],
 ARRAY[$s$IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN$s$,$s$IF prev->>'state'='confirmed' AND ((prev->>'prepared_quantity') IS NOT NULL OR (public.preparation_weight_only_kg(coalesce(nullif(btrim(i.purchase_unit_code),''),prev->>'unit_code'),i.price_unit_code) AND (prev->>'effective_weight_kg') IS NOT NULL)) THEN$s$]
 ] LOOP
 IF position(pair[1] in d)=0 THEN RAISE EXCEPTION 'Weight-only migration: order fragment changed: %',pair[1]; END IF;
 d:=replace(d,pair[1],pair[2]); END LOOP;
 EXECUTE d;
 d:=pg_get_functiondef('public.manage_preparation_added_line(uuid,text,text,uuid,integer,uuid,numeric,numeric,text,text,boolean)'::regprocedure);
 FOREACH pair SLICE 1 IN ARRAY ARRAY[
 ARRAY[$s$IF _action IN ('confirm','correct','add') AND _quantity IS NULL THEN$s$,$s$IF _action IN ('confirm','correct','add') AND _quantity IS NULL AND NOT (public.preparation_weight_only_kg(a.unit_code,a.price_unit_code) AND _weight_kg IS NOT NULL) THEN$s$],
 ARRAY[$s$q := a.prepared_quantity + _quantity;$s$,$s$q := CASE WHEN a.prepared_quantity IS NULL OR _quantity IS NULL THEN NULL ELSE a.prepared_quantity + _quantity END;$s$],
 ARRAY[$s$w := CASE WHEN q IS NULL THEN NULL ELSE coalesce(_weight_kg,a.effective_weight_kg) END;$s$,$s$w := coalesce(_weight_kg,a.effective_weight_kg);$s$],
 ARRAY[$s$WHEN q IS NOT NULL THEN 'confirmed'$s$,$s$WHEN q IS NOT NULL OR (public.preparation_weight_only_kg(a.unit_code,a.price_unit_code) AND w IS NOT NULL) THEN 'confirmed'$s$],
 ARRAY[$s$IF prev->>'state'='confirmed' AND (prev->>'prepared_quantity') IS NOT NULL THEN$s$,$s$IF prev->>'state'='confirmed' AND ((prev->>'prepared_quantity') IS NOT NULL OR (public.preparation_weight_only_kg(a.unit_code,a.price_unit_code) AND (prev->>'effective_weight_kg') IS NOT NULL)) THEN$s$],
 ARRAY[$s$prepared_unit_code=CASE WHEN q IS NULL THEN NULL ELSE u_code END$s$,$s$prepared_unit_code=CASE WHEN q IS NULL AND w IS NULL THEN NULL ELSE u_code END$s$]
 ] LOOP
 IF position(pair[1] in d)=0 THEN RAISE EXCEPTION 'Weight-only migration: added fragment changed: %',pair[1]; END IF;
 d:=replace(d,pair[1],pair[2]); END LOOP;
 EXECUTE d;
 d:=pg_get_functiondef('public.save_preparation_line_weighed(uuid,text,text,integer,uuid,integer,boolean,numeric,numeric,text,text,boolean,numeric,numeric,integer,uuid,text,uuid,boolean)'::regprocedure);
 old:='AND _quantity IS NOT NULL THEN'; fresh:='AND (_quantity IS NOT NULL OR _weight_kg IS NOT NULL) THEN';
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Weight-only migration: weighing fragment changed'; END IF;
 EXECUTE replace(d,old,fresh);
 d:=pg_get_functiondef('public._danea_order_lines(uuid,uuid,boolean)'::regprocedure);
 old:=$s$pl.prepared_quantity IS NOT NULL AS touched$s$;
 fresh:=$s$(pl.prepared_quantity IS NOT NULL OR (public.preparation_weight_only_kg(COALESCE(NULLIF(btrim(i.purchase_unit_code), ''), pl.unit_code), i.price_unit_code) AND pl.state = 'confirmed' AND pl.effective_weight_kg IS NOT NULL)) AS touched$s$;
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Weight-only migration: export touched changed'; END IF;
 d:=replace(d,old,fresh);
 old:=$s$al.prepared_quantity IS NULL$s$;
 fresh:=$s$(al.prepared_quantity IS NULL AND NOT (public.preparation_weight_only_kg(al.unit_code,al.price_unit_code) AND al.state='confirmed' AND al.effective_weight_kg IS NOT NULL))$s$;
 IF position(old in d)=0 THEN RAISE EXCEPTION 'Weight-only migration: added export changed'; END IF;
 EXECUTE replace(d,old,fresh);
END $patch$;
CREATE OR REPLACE FUNCTION public.preparation_line_complete(_line public.order_preparation_lines,_item public.purchase_order_items) RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce(CASE WHEN _line.outcome IN ('resume','replace') THEN false WHEN _line.outcome='finished' OR _line.state='missing' THEN true WHEN _line.state IS DISTINCT FROM 'confirmed' THEN false WHEN public.preparation_weight_only_kg(coalesce(nullif(btrim(_item.purchase_unit_code),''),_line.unit_code),_item.price_unit_code) AND _line.effective_weight_kg IS NOT NULL THEN true WHEN nullif(btrim(_line.unit_code),'') IS NULL OR _item.purchase_quantity IS NULL THEN false WHEN public.preparation_field_mode(coalesce(nullif(btrim(_item.purchase_unit_code),''),_line.unit_code),_item.price_unit_code)='sale-unit' THEN _line.prepared_quantity IS NOT NULL ELSE _line.prepared_quantity IS NOT NULL AND _line.prepared_quantity>=_item.purchase_quantity AND (public.preparation_field_mode(coalesce(nullif(btrim(_item.purchase_unit_code),''),_line.unit_code),_item.price_unit_code)<>'count-weight' OR _line.effective_weight_kg IS NOT NULL) END,false) $$;
CREATE OR REPLACE FUNCTION public.preparation_added_line_complete(_l public.order_preparation_added_lines) RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce(CASE WHEN _l.outcome IN ('resume','replace') THEN false WHEN _l.outcome='finished' OR _l.state='missing' THEN true WHEN _l.state IS DISTINCT FROM 'confirmed' THEN false WHEN public.preparation_weight_only_kg(_l.unit_code,_l.price_unit_code) AND _l.effective_weight_kg IS NOT NULL THEN true WHEN public.preparation_field_mode(_l.unit_code,_l.price_unit_code)='sale-unit' THEN _l.prepared_quantity IS NOT NULL ELSE _l.prepared_quantity IS NOT NULL AND _l.prepared_quantity>=_l.requested_quantity AND (public.preparation_field_mode(_l.unit_code,_l.price_unit_code)<>'count-weight' OR _l.effective_weight_kg IS NOT NULL) END,false) $$;