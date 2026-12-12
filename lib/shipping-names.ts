// Readable carrier and service names for buyers ("FedExDefault" /
// "FEDEX_2_DAY" → "FedEx" / "2 Day"). Shared by the checkout page and server.

const CARRIERS: Record<string, string> = {
  FedExDefault: "FedEx", FedEx: "FedEx", USPS: "USPS", UPS: "UPS", UPSDAP: "UPS",
  DHLExpress: "DHL Express", DhlEcs: "DHL eCommerce", CanadaPost: "Canada Post", Aramex: "Aramex",
};

export function carrierName(carrier: string) {
  return CARRIERS[carrier] ?? carrier.replace(/Default$/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function serviceName(service: string, carrier = "") {
  const words = service
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w === w.toUpperCase() && w.length >= 3 && /[A-Z]/.test(w) ? w[0] + w.slice(1).toLowerCase() : w));
  // Drop the carrier's own name from the service ("FedEx 2 Day" → "2 Day").
  const name = carrierName(carrier).toLowerCase();
  const drop = new Set([name.replace(/\s/g, ""), name.split(" ").pop()]);
  return words.filter((w, i) => !(i === 0 && words.length > 1 && drop.has(w.toLowerCase()))).join(" ");
}

export function shippingLabel(carrier: string, service: string) {
  return `${carrierName(carrier)} ${serviceName(service, carrier)}`.trim();
}
