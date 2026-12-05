-- First-party analytics: anonymous events written by /api/analytics/track
-- (service role only), read by admins through analytics_report().
-- No names, emails or IP addresses are stored: just an anonymous browser id,
-- country/city from the request, and what was looked at.

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  type text not null check (type in ('page_view','artwork_view','artist_view','price_request','add_to_cart','checkout_start')),
  visitor_id text not null,
  is_returning boolean not null default false,
  path text,
  artwork_slug text,
  artwork_title text,
  artist_slug text,
  artist_name text,
  country text,
  city text,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text
);

create index if not exists analytics_events_created_idx on public.analytics_events (created_at);
create index if not exists analytics_events_type_created_idx on public.analytics_events (type, created_at);

alter table public.analytics_events enable row level security;
-- No policies: only the service role (the API) can read or write.
revoke all on public.analytics_events from anon, authenticated;

-- Exhibitions and marketing campaigns, for before / during / after comparison.
create table if not exists public.analytics_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'campaign' check (kind in ('campaign','exhibition')),
  starts_on date not null,
  ends_on date not null,
  utm_campaign text,
  notes text,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

alter table public.analytics_campaigns enable row level security;
drop policy if exists "Admins manage campaigns" on public.analytics_campaigns;
create policy "Admins manage campaigns" on public.analytics_campaigns
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Everything the dashboard shows for one date range [p_from, p_to).
create or replace function public.analytics_report(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with ev as (
  select * from analytics_events where created_at >= p_from and created_at < p_to
),
paid as (
  select o.id, o.total_usd from orders o
  where o.created_at >= p_from and o.created_at < p_to
    and o.status in ('paid','shipped','delivered','completed')
),
carted as (select distinct visitor_id from ev where type = 'add_to_cart'),
checked as (select distinct visitor_id from ev where type = 'checkout_start')
select jsonb_build_object(
  'visitors', (select count(distinct visitor_id) from ev),
  'returning_visitors', (select count(distinct visitor_id) from ev where is_returning),
  'page_views', (select count(*) from ev where type = 'page_view'),
  'artwork_views', (select count(*) from ev where type = 'artwork_view'),
  'artist_views', (select count(*) from ev where type = 'artist_view'),
  'price_requests', (select count(*) from ev where type = 'price_request'),
  'add_to_cart', (select count(*) from ev where type = 'add_to_cart'),
  'cart_visitors', (select count(*) from carted),
  'checkouts', (select count(*) from ev where type = 'checkout_start'),
  'abandoned_carts', (select count(*) from carted c where not exists (select 1 from checked k where k.visitor_id = c.visitor_id)),
  'purchases', (select count(*) from paid),
  'revenue_usd', (select coalesce(sum(total_usd), 0) from paid),
  'daily', coalesce((
    select jsonb_agg(d order by d.day) from (
      select date_trunc('day', created_at)::date as day,
             count(distinct visitor_id) as visitors,
             count(*) filter (where type = 'artwork_view') as artwork_views
      from ev group by 1
    ) d), '[]'::jsonb),
  'top_artworks', coalesce((
    select jsonb_agg(a) from (
      select artwork_slug as slug, max(artwork_title) as title, max(artist_name) as artist, count(*) as views
      from ev where type = 'artwork_view' and artwork_slug is not null
      group by artwork_slug order by count(*) desc limit 10
    ) a), '[]'::jsonb),
  'top_artists', coalesce((
    select jsonb_agg(a) from (
      select artist_slug as slug, max(artist_name) as name, count(*) as views
      from ev where type in ('artist_view','artwork_view') and artist_slug is not null
      group by artist_slug order by count(*) desc limit 10
    ) a), '[]'::jsonb),
  'countries', coalesce((
    select jsonb_agg(c) from (
      select coalesce(country, '??') as country, count(distinct visitor_id) as visitors
      from ev group by 1 order by 2 desc limit 20
    ) c), '[]'::jsonb),
  'cities', coalesce((
    select jsonb_agg(c) from (
      select city, country, count(distinct visitor_id) as visitors
      from ev where city is not null group by 1, 2 order by 3 desc limit 20
    ) c), '[]'::jsonb),
  'sources', coalesce((
    select jsonb_agg(s) from (
      select coalesce(utm_campaign, utm_source, referrer_host, 'direct') as source, count(distinct visitor_id) as visitors
      from ev group by 1 order by 2 desc limit 15
    ) s), '[]'::jsonb)
);
$$;

revoke all on function public.analytics_report(timestamptz, timestamptz) from public, anon, authenticated;

-- Drops raw events older than 13 months (called now and then by the API).
create or replace function public.analytics_prune()
returns void language sql security definer set search_path = public as $$
  delete from analytics_events where created_at < now() - interval '13 months';
$$;
revoke all on function public.analytics_prune() from public, anon, authenticated;
