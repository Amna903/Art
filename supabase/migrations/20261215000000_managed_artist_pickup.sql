-- Each represented artist ships from their own studio. Their works are saved
-- under the admin account (artworks.artist_id = admin), so the pickup address
-- is kept per represented artist here. Checkout and the admin Ship button use
-- it first, then fall back to artist_pickup_addresses for artworks.artist_id.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.managed_artist_pickup_addresses (
  managed_artist_id UUID PRIMARY KEY REFERENCES public.managed_artists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  street1 TEXT NOT NULL,
  street2 TEXT,
  city TEXT NOT NULL,
  state TEXT,
  zip TEXT,
  country TEXT NOT NULL, -- ISO 3166-1 alpha-2
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

REVOKE ALL ON public.managed_artist_pickup_addresses FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.managed_artist_pickup_addresses TO authenticated;
GRANT ALL ON public.managed_artist_pickup_addresses TO service_role;

ALTER TABLE public.managed_artist_pickup_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read represented pickup" ON public.managed_artist_pickup_addresses;
CREATE POLICY "Admins read represented pickup" ON public.managed_artist_pickup_addresses
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins add represented pickup" ON public.managed_artist_pickup_addresses;
CREATE POLICY "Admins add represented pickup" ON public.managed_artist_pickup_addresses
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins update represented pickup" ON public.managed_artist_pickup_addresses;
CREATE POLICY "Admins update represented pickup" ON public.managed_artist_pickup_addresses
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS set_managed_artist_pickup_updated_at ON public.managed_artist_pickup_addresses;
CREATE TRIGGER set_managed_artist_pickup_updated_at BEFORE UPDATE ON public.managed_artist_pickup_addresses
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
