// Shared by the checkout page (browser) and the server, so both show the
// same insurance price.

// EasyPost refuses insurance above this per parcel; higher-value works need
// separate fine-art cover.
export const MAX_INSURANCE_USD = 5000;

/** What the buyer pays for EasyPost insurance (EasyPost charges 0.5%, min $1). */
export function insuranceFeeUsd(valueUsd: number) {
  const insured = Math.min(valueUsd, MAX_INSURANCE_USD);
  return insured > 0 ? Math.max(1, Math.ceil(insured * 0.5) / 100) : 0;
}
