-- Where the artist signed the work (e.g. "Signed lower right"), printed on the
-- Certificate of Authenticity. Entered by the admin; left off when empty.
ALTER TABLE public.artworks ADD COLUMN IF NOT EXISTS signature text;
GRANT SELECT (signature) ON public.artworks TO anon, authenticated;
