DO $mig$
DECLARE v_def text; v_old text := 'e.x->>''code'', v_um, e.idx + 1);'; v_new text := 'e.x->>''code'', v_um, (e.idx + 1)::integer);';
BEGIN
  v_def := pg_get_functiondef('public.create_phone_order_from_document(uuid, jsonb)'::regprocedure);
  IF (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) THEN RAISE EXCEPTION 'Frammento atteso non trovato una sola volta'; END IF;
  EXECUTE replace(v_def, v_old, v_new);
END $mig$;