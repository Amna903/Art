-- Buyers choose and pay for shipping at checkout (see lib/checkout.ts).
-- Safe to run more than once.

-- The shipping option the buyer picked and paid for, per artwork. The label
-- is bought at this rate automatically once payment completes.
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS shipping_rate_id TEXT,
  ADD COLUMN IF NOT EXISTS shipping_choice TEXT,
  ADD COLUMN IF NOT EXISTS shipping_paid_usd NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS insurance_paid_usd NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS label_error TEXT;

-- Totals: total_usd stays the full amount charged; these split it out.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS insurance_usd NUMERIC(10,2) NOT NULL DEFAULT 0;
