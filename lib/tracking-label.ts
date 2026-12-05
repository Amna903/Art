/** EasyPost tracker statuses, in words. */
export function trackingLabel(status: string): string {
  const labels: Record<string, string> = {
    pre_transit: "Label created",
    in_transit: "In transit",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    available_for_pickup: "Available for pickup",
    return_to_sender: "Returned to sender",
    failure: "Delivery problem",
    cancelled: "Cancelled",
    error: "Tracking error",
  };
  return labels[status] ?? "Unknown";
}
