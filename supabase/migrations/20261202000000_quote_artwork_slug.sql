-- Return the enquiry's artwork_slug from get_quote_by_token so the private
-- quote page can show the actual artwork's image (it previously showed a
-- generic gallery photo). Return type changes, so drop + recreate.

DROP FUNCTION IF EXISTS public.get_quote_by_token(UUID);

CREATE FUNCTION public.get_quote_by_token(p_token UUID)
RETURNS TABLE (
  id UUID,
  artwork_slug TEXT,
  artwork_title TEXT,
  artist_name TEXT,
  name TEXT,
  quoted_price NUMERIC,
  status public.enquiry_status,
  quote_token_expires_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, artwork_slug, artwork_title, artist_name, name, quoted_price, status, quote_token_expires_at
  FROM public.enquiries
  WHERE quote_token = p_token
    AND quote_token_expires_at IS NOT NULL
    AND quote_token_expires_at > now();
$$;

REVOKE EXECUTE ON FUNCTION public.get_quote_by_token(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_quote_by_token(UUID) TO anon, authenticated;
