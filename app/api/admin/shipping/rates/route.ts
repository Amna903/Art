import { NextResponse } from "next/server";
import { adminServiceClient, buyerToAddress, validFromAddress } from "@/lib/shipping-admin";
import { pickupAddresses, savePickupAddress } from "@/lib/pickup";
import { createShipment, easyPostKey, type EasyPostAddress } from "@/lib/easypost";

export const runtime = "nodejs";

// POST { orderItemId, from? } → EasyPost rates for shipping one sold artwork
// from its artist's pickup address to the buyer. `from` (optional) replaces
// the saved pickup address and is saved as the artist's address. `to`
// (optional) corrects the buyer's delivery address and is saved on the order.
export async function POST(req: Request) {
  if (!easyPostKey()) return NextResponse.json({ error: "Shipping is not configured (EASYPOST_API_KEY)." }, { status: 501 });
  const auth = await adminServiceClient(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { db } = auth;

  const body = (await req.json().catch(() => ({}))) as { orderItemId?: string; from?: Partial<EasyPostAddress>; to?: Partial<EasyPostAddress> };
  if (!body.orderItemId) return NextResponse.json({ error: "Missing order item." }, { status: 400 });

  const { data: item } = await db
    .from("order_items")
    .select("id, order_id, artist_id, price_usd, tracking_code, artworks(title, reference_number, managed_artist_id, parcel_length_cm, parcel_width_cm, parcel_height_cm, parcel_weight_kg), orders(status, shipping_address)")
    .eq("id", body.orderItemId)
    .maybeSingle();
  if (!item) return NextResponse.json({ error: "Order item not found." }, { status: 404 });
  const order = item.orders as unknown as { status: string; shipping_address: unknown } | null;
  const artwork = item.artworks as unknown as {
    title: string; reference_number: string | null; managed_artist_id: string | null;
    parcel_length_cm: number | null; parcel_width_cm: number | null; parcel_height_cm: number | null; parcel_weight_kg: number | null;
  } | null;
  if (item.tracking_code) return NextResponse.json({ error: "A label was already bought for this artwork." }, { status: 409 });
  if (!order || !["paid", "shipped"].includes(order.status)) return NextResponse.json({ error: "Only paid orders can be shipped." }, { status: 409 });

  let to = buyerToAddress(order.shipping_address);
  if (body.to) {
    // An admin correcting a wrong delivery address. Saved on the order in the
    // same shape as checkout saves it, so the buyer sees the corrected address.
    if (!validFromAddress(body.to)) {
      return NextResponse.json({ error: "Delivery address needs name, phone, street, city and country." }, { status: 400 });
    }
    const fixed = body.to as EasyPostAddress;
    const prev = (order.shipping_address ?? {}) as { email?: string | null };
    to = { ...fixed, country: fixed.country.trim().toUpperCase(), email: fixed.email ?? prev.email ?? null };
    const { error: saveError } = await db
      .from("orders")
      .update({
        shipping_address: {
          name: to.name,
          email: to.email ?? null,
          phone: to.phone ?? null,
          address: {
            line1: to.street1, line2: to.street2 ?? null, city: to.city,
            state: to.state ?? null, postal_code: to.zip ?? null, country: to.country,
          },
        },
      })
      .eq("id", item.order_id);
    if (saveError) return NextResponse.json({ error: "Could not save the delivery address." }, { status: 500 });
  }
  if (!to) return NextResponse.json({ error: "The buyer's delivery address is missing.", needsTo: true }, { status: 409 });

  if (!artwork?.parcel_length_cm || !artwork.parcel_width_cm || !artwork.parcel_height_cm || !artwork.parcel_weight_kg) {
    return NextResponse.json({ error: "Add the packed box size and weight to this artwork first." }, { status: 409 });
  }

  const owner = { artist_id: item.artist_id as string, managed_artist_id: artwork?.managed_artist_id ?? null };
  let from: EasyPostAddress | null = null;
  if (body.from) {
    if (!validFromAddress(body.from)) return NextResponse.json({ error: "Pickup address needs name, phone, street, city and country." }, { status: 400 });
    from = { ...body.from, country: body.from.country.trim().toUpperCase() };
    await savePickupAddress(db, owner, from);
  } else {
    from = (await pickupAddresses(db, [owner]))(owner);
  }
  if (!from) return NextResponse.json({ error: "The artist has no pickup address yet.", needsFrom: true }, { status: 409 });

  try {
    const shipment = await createShipment({
      from,
      to,
      parcel: {
        lengthCm: Number(artwork.parcel_length_cm), widthCm: Number(artwork.parcel_width_cm),
        heightCm: Number(artwork.parcel_height_cm), weightKg: Number(artwork.parcel_weight_kg),
      },
      item: { title: artwork.title, valueUsd: Number(item.price_usd), reference: artwork.reference_number },
    });
    await db.from("order_items").update({ easypost_shipment_id: shipment.id }).eq("id", item.id);
    const check = shipment.to_address?.verifications?.delivery;
    const addressWarning = check && check.success === false
      ? `The delivery address could not be verified${check.errors?.length ? `: ${check.errors.map((e) => e.message).join("; ")}` : ""}. Labels may be refused — check it with the buyer first.`
      : null;
    const rates = [...(shipment.rates ?? [])].sort((a, b) => Number(a.rate) - Number(b.rate));
    return NextResponse.json({
      shipmentId: shipment.id,
      from,
      to,
      addressWarning,
      rates: rates.map((r) => ({ id: r.id, carrier: r.carrier, service: r.service, rate: r.rate, currency: r.currency, days: r.delivery_days })),
      // Carriers that can't serve this route explain why; only worth showing
      // when nobody offered a rate.
      messages: rates.length ? [] : (shipment.messages ?? []).map((m) => [m.carrier, m.message].filter(Boolean).join(": ")),
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not get rates." }, { status: 502 });
  }
}
