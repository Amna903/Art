"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { buttonClass } from "@/components/ui/Button";
import { F } from "./FormField";

type Address = Omit<Database["public"]["Tables"]["artist_pickup_addresses"]["Insert"], "user_id">;

const FIELDS: [keyof Address, string][] = [
  ["name", "Name"],
  ["phone", "Phone"],
  ["street1", "Street address"],
  ["street2", "Apartment, suite (optional)"],
  ["city", "City"],
  ["state", "State / region (optional)"],
  ["zip", "Postal code (optional)"],
  ["country", "Country code (e.g. NG)"],
];

/**
 * Where the courier collects sold works. Private: only the artist and admins
 * can read it (artist_pickup_addresses), unlike the public profile.
 */
export function PickupAddressEditor({
  userId,
  managedArtistId,
  hint,
}: {
  /** An artist's own address... */
  userId?: string;
  /** ...or a represented artist's (admins only). */
  managedArtistId?: string;
  hint?: string;
}) {
  const { t } = useLanguage();
  const [address, setAddress] = useState<Address | null>(null);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const query = managedArtistId
      ? supabase.from("managed_artist_pickup_addresses").select("*").eq("managed_artist_id", managedArtistId).maybeSingle()
      : supabase.from("artist_pickup_addresses").select("*").eq("user_id", userId ?? "").maybeSingle();
    query.then(({ data }) => {
      if (data) {
        const { name, company, phone, email, street1, street2, city, state, zip, country } = data;
        setAddress({ name, company, phone, email, street1, street2, city, state, zip, country });
      } else {
        setAddress({ name: "", phone: "", street1: "", city: "", country: "" });
      }
      setSaved(!!data);
    });
  }, [userId, managedArtistId]);

  if (!address) return null;

  const save = async () => {
    if (!address.name.trim() || !address.phone.trim() || !address.street1.trim() || !address.city.trim() || !address.country.trim()) {
      toast.error(t("Name, phone, street, city and country are required."));
      return;
    }
    setSaving(true);
    const row = { ...address, country: address.country.trim().toUpperCase() };
    const { error } = managedArtistId
      ? await supabase
          .from("managed_artist_pickup_addresses")
          .upsert({ ...row, managed_artist_id: managedArtistId }, { onConflict: "managed_artist_id" })
      : await supabase.from("artist_pickup_addresses").upsert({ ...row, user_id: userId ?? "" }, { onConflict: "user_id" });
    setSaving(false);
    if (error) return toast.error(t("Could not save. Please try again."));
    setSaved(true);
    setOpen(false);
    toast.success(t("Pickup address saved."));
  };

  return (
    <section className="border border-primary/10 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary mb-1">{t("Pickup address")}</p>
          <p className="text-sm text-on-surface-variant">
            {saved
              ? [address.street1, address.city, address.country].filter(Boolean).join(", ")
              : hint ?? t("Add the address where the courier collects your sold works. Only the gallery sees it.")}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(!open)} className={buttonClass({ size: "sm", variant: "secondary" })}>
          {open ? t("Close") : saved ? t("Edit") : t("Add address")}
        </button>
      </div>
      {open && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map(([key, label]) => (
              <F
                key={key}
                label={t(label)}
                value={(address[key] as string | null | undefined) ?? ""}
                onChange={(v) => setAddress({ ...address, [key]: v })}
              />
            ))}
          </div>
          <button type="button" onClick={save} disabled={saving} className={buttonClass({ size: "sm" })}>
            {saving ? t("Saving…") : t("Save address")}
          </button>
        </div>
      )}
    </section>
  );
}
