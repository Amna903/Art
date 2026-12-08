-- Available Works page and Exhibition Photos page. Safe to run more than once.

-- ============ EXHIBITION EVENTS ============
-- Past events (Miami, New York). Each is a filter on Available Works and a
-- section on Exhibition Photos. Separate from public.exhibitions, which holds
-- the cards on /exhibitions.
CREATE TABLE IF NOT EXISTS public.exhibition_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  menu_label TEXT NOT NULL,
  jump_label TEXT NOT NULL,
  city TEXT NOT NULL,
  event_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ EXHIBITION PHOTOS ============
CREATE TABLE IF NOT EXISTS public.exhibition_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.exhibition_events(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  thumb_url TEXT NOT NULL,
  credit TEXT NOT NULL CHECK (btrim(credit) <> ''),
  is_lead BOOLEAN NOT NULL DEFAULT false,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exhibition_photos_event_idx ON public.exhibition_photos (event_id, position);

-- ============ AVAILABLE WORKS ============
-- One row per artwork the admin has set up for the page. The artwork itself
-- (price, size, status) stays in public.artworks, so one update applies
-- everywhere; a work that is no longer "published" drops off by itself.
CREATE TABLE IF NOT EXISTS public.available_works (
  artwork_id UUID PRIMARY KEY REFERENCES public.artworks(id) ON DELETE CASCADE,
  is_listed BOOLEAN NOT NULL DEFAULT true,
  detail_image_url TEXT,
  event_ids UUID[] NOT NULL DEFAULT '{}',
  purchase_mode TEXT NOT NULL DEFAULT 'purchase' CHECK (purchase_mode IN ('purchase', 'request')),
  shipping_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ ACCESS: public read, admin write ============
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['exhibition_events', 'exhibition_photos', 'available_works'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', tbl);
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON public.%I TO authenticated', tbl);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Public read" ON public.%I', tbl);
    EXECUTE format('CREATE POLICY "Public read" ON public.%I FOR SELECT USING (true)', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Admins write" ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY "Admins write" ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(), ''admin'')) WITH CHECK (public.has_role(auth.uid(), ''admin''))',
      tbl);
  END LOOP;
END $$;

INSERT INTO public.exhibition_events (slug, title, menu_label, jump_label, city, event_date) VALUES
  ('miami', 'Miami Art Week at aAO', 'Miami Exhibition', 'Miami / aAO', 'Miami', '2026-12-02'),
  ('new-york', 'Unseen / Unheard at Le Bain', 'New York Exhibitions', 'New York / Le Bain', 'New York', '2026-11-14')
ON CONFLICT (slug) DO NOTHING;
