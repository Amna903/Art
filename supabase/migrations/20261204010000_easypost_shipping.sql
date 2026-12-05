-- ============ SHIPPING (EasyPost) ============
-- After a buyer pays, an admin buys a shipping label per artwork from the
-- Orders tab. Each artwork ships from its artist's pickup address, in a box
-- whose size and weight the artist (or admin) enters on the artwork.

-- 1. Packed box size and weight (cm / kg). Not sensitive, so readable like
--    the other public artwork columns.
ALTER TABLE public.artworks
  ADD COLUMN IF NOT EXISTS parcel_length_cm NUMERIC(7,1),
  ADD COLUMN IF NOT EXISTS parcel_width_cm NUMERIC(7,1),
  ADD COLUMN IF NOT EXISTS parcel_height_cm NUMERIC(7,1),
  ADD COLUMN IF NOT EXISTS parcel_weight_kg NUMERIC(7,2);

GRANT SELECT (parcel_length_cm, parcel_width_cm, parcel_height_cm, parcel_weight_kg)
  ON public.artworks TO anon, authenticated;

-- 2. Pickup addresses. Kept out of profiles, which are publicly readable:
--    only the artist and admins can see an address.
CREATE TABLE public.artist_pickup_addresses (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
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

GRANT SELECT, INSERT, UPDATE ON public.artist_pickup_addresses TO authenticated;
GRANT ALL ON public.artist_pickup_addresses TO service_role;
ALTER TABLE public.artist_pickup_addresses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own or admin reads pickup address" ON public.artist_pickup_addresses
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own or admin adds pickup address" ON public.artist_pickup_addresses
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own or admin updates pickup address" ON public.artist_pickup_addresses
  FOR UPDATE TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_artist_pickup_addresses_updated_at BEFORE UPDATE ON public.artist_pickup_addresses
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- 3. The label bought for each order item. Written by the server only
--    (service_role); order_items already refuses updates from browsers.
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS easypost_shipment_id TEXT,
  ADD COLUMN IF NOT EXISTS carrier TEXT,
  ADD COLUMN IF NOT EXISTS service TEXT,
  ADD COLUMN IF NOT EXISTS tracking_code TEXT,
  ADD COLUMN IF NOT EXISTS tracking_url TEXT,
  ADD COLUMN IF NOT EXISTS label_url TEXT,
  ADD COLUMN IF NOT EXISTS shipping_cost_usd NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ;
