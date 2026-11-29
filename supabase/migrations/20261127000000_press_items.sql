-- ============ PRESS ITEMS ============
-- Media coverage on /press (YouTube, articles, interviews, listings), managed
-- by admins from the dashboard. Separate from journal_posts (our own stories).

CREATE TABLE public.press_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  outlet TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'article'
    CHECK (kind IN ('interview', 'article', 'exhibition', 'listing', 'video')),
  url TEXT NOT NULL,
  published_on DATE,
  summary TEXT,
  image_url TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.press_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.press_items TO authenticated;
GRANT ALL ON public.press_items TO service_role;

ALTER TABLE public.press_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Press items are public" ON public.press_items
  FOR SELECT USING (true);
CREATE POLICY "Admins insert press items" ON public.press_items
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update press items" ON public.press_items
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete press items" ON public.press_items
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_press_items_updated_at BEFORE UPDATE ON public.press_items
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
