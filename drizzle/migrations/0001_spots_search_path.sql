CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
ALTER FUNCTION public.create_spot(double precision, double precision, text, text) SET search_path = public, extensions;