-- ============ DELIVERY TRACKING ============
-- EasyPost reports each parcel's progress (webhook or the admin's "Refresh
-- tracking"). When every artwork in an order is delivered, the order becomes
-- 'delivered'.

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'delivered' AFTER 'shipped';

ALTER TABLE public.order_items
  -- EasyPost tracker status: pre_transit, in_transit, out_for_delivery,
  -- delivered, return_to_sender, failure, ...
  ADD COLUMN IF NOT EXISTS tracking_status TEXT,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
