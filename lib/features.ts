// Online payments (Buy now, basket, Stripe checkout, admin Orders tab and
// "payment received" emails) are built but switched off until launch.
// Flip to true to turn the whole flow back on.
export const PAYMENTS_ENABLED = true;

/** Shows the Analytics tab in the admin dashboard. Visits are still recorded
 * while it's off, so the history is there when it's switched back on. */
export const ANALYTICS_TAB_ENABLED = false;
