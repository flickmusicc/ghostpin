CREATE TABLE public.spots (
  token text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  note text CHECK (note IS NULL OR char_length(note) <= 140),
  expires_at timestamptz NOT NULL,
  one_time boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.spots TO service_role;
ALTER TABLE public.spots ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.create_spot(_lat double precision, _lng double precision, _note text, _mode text)
RETURNS TABLE(token text, code text, expires_at timestamptz, one_time boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _token text; _code text; _exp timestamptz; _one boolean := false;
  _alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
BEGIN
  DELETE FROM public.spots s WHERE s.expires_at < now();
  IF _mode = '1h' THEN _exp := now() + interval '1 hour';
  ELSIF _mode = '6h' THEN _exp := now() + interval '6 hours';
  ELSIF _mode = '24h' THEN _exp := now() + interval '24 hours';
  ELSIF _mode = 'once' THEN _exp := now() + interval '24 hours'; _one := true;
  ELSE RAISE EXCEPTION 'invalid mode'; END IF;
  IF _note IS NOT NULL THEN _note := nullif(btrim(left(_note, 140)), ''); END IF;
  _token := translate(encode(gen_random_bytes(18), 'base64'), '+/=', '-_');
  LOOP
    _code := '';
    FOR i IN 1..6 LOOP
      _code := _code || substr(_alpha, 1 + (get_byte(gen_random_bytes(1), 0) % 32), 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.spots s WHERE s.code = _code);
  END LOOP;
  INSERT INTO public.spots VALUES (_token, _code, _lat, _lng, _note, _exp, _one);
  RETURN QUERY SELECT _token, _code, _exp, _one;
END $$;

CREATE OR REPLACE FUNCTION public.open_spot(_key text)
RETURNS TABLE(lat double precision, lng double precision, note text, expires_at timestamptz, one_time boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.spots;
BEGIN
  DELETE FROM public.spots s WHERE s.expires_at < now();
  SELECT * INTO r FROM public.spots s WHERE s.token = _key OR s.code = upper(_key) FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF r.one_time THEN DELETE FROM public.spots s WHERE s.token = r.token; END IF;
  RETURN QUERY SELECT r.lat, r.lng, r.note, r.expires_at, r.one_time;
END $$;

CREATE OR REPLACE FUNCTION public.resolve_code(_code text)
RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT s.token FROM public.spots s WHERE s.code = upper(_code) AND s.expires_at > now()
$$;

REVOKE ALL ON FUNCTION public.create_spot(double precision, double precision, text, text) FROM public;
REVOKE ALL ON FUNCTION public.open_spot(text) FROM public;
REVOKE ALL ON FUNCTION public.resolve_code(text) FROM public;
GRANT EXECUTE ON FUNCTION public.create_spot(double precision, double precision, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.open_spot(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.resolve_code(text) TO anon, authenticated, service_role;