"use client";

import { useLanguage } from "@/lib/i18n";
import { F } from "./FormField";

export type ParcelValue = {
  parcel_length_cm?: number | null;
  parcel_width_cm?: number | null;
  parcel_height_cm?: number | null;
  parcel_weight_kg?: number | null;
};

const FIELDS = [
  ["parcel_length_cm", "Length (cm)"],
  ["parcel_width_cm", "Width (cm)"],
  ["parcel_height_cm", "Height (cm)"],
  ["parcel_weight_kg", "Weight (kg)"],
] as const;

/** Packed box size and weight, used to buy the shipping label after a sale. */
export function ParcelFields({ value, onChange }: { value: ParcelValue; onChange: (v: ParcelValue) => void }) {
  const { t } = useLanguage();
  return (
    <div className="col-span-2">
      <p className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-1">{t("Packed for shipping")}</p>
      <p className="text-small text-on-surface-variant mb-3">{t("Box size and weight once packed. Needed to ship the work when it sells.")}</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {FIELDS.map(([key, label]) => (
          <F
            key={key}
            label={t(label)}
            type="number"
            value={value[key] != null ? String(value[key]) : ""}
            onChange={(v) => onChange({ ...value, [key]: v ? Number(v) : null })}
          />
        ))}
      </div>
    </div>
  );
}

export function parcelPayload(v: ParcelValue): Required<ParcelValue> {
  const n = (x: number | null | undefined) => (x != null && Number(x) > 0 ? Number(x) : null);
  return {
    parcel_length_cm: n(v.parcel_length_cm),
    parcel_width_cm: n(v.parcel_width_cm),
    parcel_height_cm: n(v.parcel_height_cm),
    parcel_weight_kg: n(v.parcel_weight_kg),
  };
}
