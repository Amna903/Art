-- Lowest price in each collection ("From $X"), by collection slug. Like
-- public_artwork_prices(), it returns nothing while prices are hidden.
CREATE OR REPLACE FUNCTION public.public_collection_prices_from(p_slugs text[])
RETURNS TABLE (slug text, price_from numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.slug::text, MIN(a.price_usd)::numeric
  FROM public.collections c
  JOIN public.collection_artworks ca ON ca.collection_id = c.id
  JOIN public.artworks a ON a.id = ca.artwork_id
  WHERE (SELECT s.show_prices FROM public.site_settings s WHERE s.id)
    AND a.status = 'published'
    AND a.price_usd > 0
    AND c.slug = ANY (p_slugs)
  GROUP BY c.slug;
$$;

REVOKE ALL ON FUNCTION public.public_collection_prices_from(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_collection_prices_from(text[]) TO anon, authenticated, service_role;
