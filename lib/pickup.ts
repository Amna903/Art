import type { SupabaseClient } from "@supabase/supabase-js";
import type { EasyPostAddress } from "@/lib/easypost";

/** Who an artwork ships from: a represented artist, else the owning account. */
export type PickupOwner = { artist_id: string; managed_artist_id?: string | null };

const FIELDS = "name, company, phone, email, street1, street2, city, state, zip, country";

/**
 * Pickup addresses for several artworks at once. Represented artists' works
 * belong to the admin account, so their own address wins over the account's.
 */
export async function pickupAddresses(db: SupabaseClient, owners: PickupOwner[]) {
  const managedIds = [...new Set(owners.map((o) => o.managed_artist_id).filter((id): id is string => !!id))];
  const userIds = [...new Set(owners.map((o) => o.artist_id))];
  const [managed, users] = await Promise.all([
    managedIds.length
      ? db.from("managed_artist_pickup_addresses").select(`managed_artist_id, ${FIELDS}`).in("managed_artist_id", managedIds)
      : Promise.resolve({ data: [] }),
    db.from("artist_pickup_addresses").select(`user_id, ${FIELDS}`).in("user_id", userIds),
  ]);
  const byManaged = new Map(((managed.data || []) as (EasyPostAddress & { managed_artist_id: string })[]).map((p) => [p.managed_artist_id, p]));
  const byUser = new Map(((users.data || []) as (EasyPostAddress & { user_id: string })[]).map((p) => [p.user_id, p]));
  return (owner: PickupOwner): EasyPostAddress | null => {
    const found = (owner.managed_artist_id && byManaged.get(owner.managed_artist_id)) || byUser.get(owner.artist_id);
    if (!found) return null;
    const { name, company, phone, email, street1, street2, city, state, zip, country } = found;
    return { name, company, phone, email, street1, street2, city, state, zip, country };
  };
}

/** Saves the address an admin typed while shipping, on the right owner. */
export async function savePickupAddress(db: SupabaseClient, owner: PickupOwner, a: EasyPostAddress) {
  const row = {
    name: a.name, company: a.company ?? null, phone: a.phone!, email: a.email ?? null,
    street1: a.street1, street2: a.street2 ?? null, city: a.city, state: a.state ?? null,
    zip: a.zip ?? null, country: a.country,
  };
  return owner.managed_artist_id
    ? db.from("managed_artist_pickup_addresses").upsert({ managed_artist_id: owner.managed_artist_id, ...row })
    : db.from("artist_pickup_addresses").upsert({ user_id: owner.artist_id, ...row });
}
