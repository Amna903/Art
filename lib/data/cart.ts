// Basket kept in localStorage: admin-confirmed quotes (quoteToken) and, while
// prices are public, artworks at their listed price (artworkSlug). The server
// re-reads every price at checkout, so title/price here are for display only.

export type CartItem = {
  quoteToken?: string;
  artworkSlug?: string;
  title: string;
  artist: string | null;
  price: number;
};

const KEY = "nuart:basket";
export const CART_EVENT = "nuart:cart-change";

/** One artwork is in the basket at most once, whichever way it was added. */
export const cartKey = (item: Pick<CartItem, "quoteToken" | "artworkSlug">) =>
  item.quoteToken ? `quote:${item.quoteToken}` : `artwork:${item.artworkSlug}`;

export function getCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const items = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(items) ? items.filter((i) => i && (i.quoteToken || i.artworkSlug)) : [];
  } catch {
    return [];
  }
}

function save(cart: CartItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cart));
  } catch {}
  window.dispatchEvent(new CustomEvent(CART_EVENT));
  return cart;
}

export function addToCart(item: CartItem) {
  const cart = getCart();
  if (cart.some((c) => cartKey(c) === cartKey(item))) return cart;
  void import("@/lib/analytics").then(({ track }) =>
    track({ type: "add_to_cart", artworkSlug: item.artworkSlug, artworkTitle: item.title, artistName: item.artist }),
  );
  return save([...cart, item]);
}

export function removeFromCart(key: string) {
  return save(getCart().filter((c) => cartKey(c) !== key));
}

export function clearCart() {
  return save([]);
}

export function cartCount(): number {
  return getCart().length;
}
