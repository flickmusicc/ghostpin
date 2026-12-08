CREATE OR REPLACE FUNCTION public.peek_spot(_key text)
RETURNS TABLE(token text, expires_at timestamptz, one_time boolean)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT s.token, s.expires_at, s.one_time FROM public.spots s
  WHERE (s.token = _key OR s.code = upper(_key)) AND s.expires_at > now()
$$;
REVOKE ALL ON FUNCTION public.peek_spot(text) FROM public;
GRANT EXECUTE ON FUNCTION public.peek_spot(text) TO anon, authenticated, service_role;