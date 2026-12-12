// EasyPost REST client (server only). Rates are fetched when an admin opens
// "Ship" on a paid order item; the label is bought only when they pick one.
// https://docs.easypost.com/docs/shipments

const API = "https://api.easypost.com/v2";

export type EasyPostAddress = {
  name: string;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  street1: string;
  street2?: string | null;
  city: string;
  state?: string | null;
  zip?: string | null;
  country: string;
};

export type Parcel = { lengthCm: number; widthCm: number; heightCm: number; weightKg: number };

export type Rate = { id: string; carrier: string; service: string; rate: string; currency: string; delivery_days: number | null };

export type Shipment = {
  id: string;
  reference?: string | null;
  to_address?: (EasyPostAddress & { verifications?: { delivery?: { success?: boolean; errors?: { message: string }[] } } }) | null;
  rates: Rate[];
  messages?: { carrier?: string; message: string }[];
  tracking_code?: string | null;
  selected_rate?: Rate | null;
  postage_label?: { label_url?: string | null } | null;
  tracker?: { public_url?: string | null; status?: string | null; updated_at?: string | null } | null;
};

export function easyPostKey(): string | null {
  return process.env.EASYPOST_API_KEY || null;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const key = easyPostKey();
  if (!key) throw new Error("Shipping is not configured (EASYPOST_API_KEY).");
  const res = await fetch(`${API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message: string = json?.error?.message || `EasyPost error (${res.status}).`;
    // What EasyPost says when the carrier rejects the delivery address.
    if (/malformed syntax/i.test(message)) {
      throw new Error("The carrier rejected the delivery address. Check the buyer's address (street, city, state and ZIP must match).");
    }
    throw new Error(message);
  }
  return json as T;
}

const CM_PER_IN = 2.54;
const OZ_PER_KG = 35.274;

/** Creates a shipment and returns it with every available rate. */
export function createShipment(opts: {
  from: EasyPostAddress;
  to: EasyPostAddress;
  parcel: Parcel;
  /** For customs on international shipments. */
  item: { title: string; valueUsd: number; reference?: string | null };
  /** Our own tag on the shipment (defaults to the artwork reference). */
  shipmentReference?: string;
}): Promise<Shipment> {
  const { from, to, parcel, item } = opts;
  const weightOz = Math.max(0.1, +(parcel.weightKg * OZ_PER_KG).toFixed(1));
  const international = from.country.toUpperCase() !== to.country.toUpperCase();
  return call<Shipment>("/shipments", {
    shipment: {
      reference: opts.shipmentReference || item.reference || undefined,
      from_address: from,
      // Ask EasyPost to check the delivery address (result in to_address.verifications).
      to_address: { ...to, verify: ["delivery"] },
      parcel: {
        length: +(parcel.lengthCm / CM_PER_IN).toFixed(1),
        width: +(parcel.widthCm / CM_PER_IN).toFixed(1),
        height: +(parcel.heightCm / CM_PER_IN).toFixed(1),
        weight: weightOz,
      },
      // Original artworks: HS 9701 (paintings) is the usual heading.
      customs_info: international
        ? {
            contents_type: "merchandise",
            contents_explanation: "Original artwork",
            customs_certify: true,
            customs_signer: from.name,
            eel_pfc: "NOEEI 30.37(a)",
            non_delivery_option: "return",
            restriction_type: "none",
            customs_items: [
              {
                description: `Original artwork: ${item.title}`.slice(0, 100),
                code: item.reference || "ARTWORK",
                quantity: 1,
                value: Number(item.valueUsd.toFixed(2)),
                weight: weightOz,
                hs_tariff_number: "970100",
                origin_country: from.country.toUpperCase(),
                currency: "USD",
              },
            ],
          }
        : undefined,
    },
  });
}

/** Buys the chosen rate; returns the shipment with label and tracking. */
export function buyShipment(shipmentId: string, rateId: string, insureUsd?: number): Promise<Shipment> {
  return call<Shipment>(`/shipments/${encodeURIComponent(shipmentId)}/buy`, {
    rate: { id: rateId },
    ...(insureUsd && insureUsd > 0 ? { insurance: insureUsd.toFixed(2) } : {}),
  });
}

/** The shipment as EasyPost has it now, including its tracker's status. */
export function getShipment(shipmentId: string): Promise<Shipment> {
  return call<Shipment>(`/shipments/${encodeURIComponent(shipmentId)}`);
}
