-- ============ PRICE VISIBILITY SWITCH ============
-- Admins can show or hide artwork prices on the public site. The switch is
-- enforced in the database, not in the browser: public_artwork_prices()
-- returns nothing while prices are hidden, so a hidden price never appears
-- in any page or network response. price_usd itself stays unreadable with
-- the public key (20261118000000_security_hardening.sql).

CREATE TABLE public.site_settings (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id), -- single row
  show_prices BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings (id) VALUES (true);

GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT UPDATE (show_prices) ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Site settings are public" ON public.site_settings
  FOR SELECT USING (true);
CREATE POLICY "Admins update site settings" ON public.site_settings
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_site_settings_updated_at BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Prices of published artworks, by slug — empty while prices are hidden.
CREATE OR REPLACE FUNCTION public.public_artwork_prices(p_slugs text[])
RETURNS TABLE (slug text, price_usd numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.slug::text, a.price_usd::numeric
  FROM public.artworks a
  WHERE (SELECT s.show_prices FROM public.site_settings s WHERE s.id)
    AND a.status = 'published'
    AND a.price_usd > 0
    AND a.slug = ANY (p_slugs);
$$;

REVOKE ALL ON FUNCTION public.public_artwork_prices(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_artwork_prices(text[]) TO anon, authenticated, service_role;
