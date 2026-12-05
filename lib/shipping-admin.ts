import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { EasyPostAddress } from "@/lib/easypost";

/** Verifies the caller is an admin; returns a service-role client. */
export async function adminServiceClient(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !serviceKey) return { error: "Server is not configured.", status: 501 } as const;
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Please sign in.", status: 401 } as const;
  const caller = createClient<Database>(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await caller.auth.getUser(token);
  if (!user) return { error: "Your session has expired.", status: 401 } as const;
  const { data: roles } = await caller.from("user_roles").select("role").eq("user_id", user.id);
  if (!(roles ?? []).some((r) => r.role === "admin")) return { error: "Admins only.", status: 403 } as const;
  const db = createClient<Database>(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  return { db } as const;
}

type StripeBuyer = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; postal_code?: string | null; country?: string | null } | null;
};

/** The buyer's delivery address as Stripe collected it, in EasyPost's shape. */
export function buyerToAddress(raw: unknown): EasyPostAddress | null {
  const b = (raw ?? null) as StripeBuyer | null;
  const a = b?.address;
  if (!b || !a?.line1 || !a.city || !a.country) return null;
  return {
    name: b.name || "Collector",
    email: b.email,
    phone: b.phone,
    street1: a.line1,
    street2: a.line2,
    city: a.city,
    state: a.state,
    zip: a.postal_code,
    country: a.country,
  };
}

export function validFromAddress(a: Partial<EasyPostAddress> | null | undefined): a is EasyPostAddress {
  return !!(a?.name?.trim() && a.phone?.trim() && a.street1?.trim() && a.city?.trim() && a.country?.trim());
}
