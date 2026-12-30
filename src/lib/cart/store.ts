export interface CartItem {
  productId: string;
  quantity: number;
  stitchingRequired: boolean;
}

const CART_STORAGE_KEY = "thk_customer_cart_v1";
const CHECKOUT_IDEMPOTENCY_KEY = "thk_customer_checkout_idempotency_v1";

export function cartItemKey(productId: string, stitchingRequired: boolean): string {
  return `${productId}:${stitchingRequired ? "stitched" : "plain"}`;
}

export function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CartItem => {
        if (typeof item !== "object" || item === null) return false;
        const rec = item as Record<string, unknown>;
        return (
          typeof rec["productId"] === "string" &&
          rec["productId"].length > 0 &&
          typeof rec["quantity"] === "number" &&
          Number.isInteger(rec["quantity"]) &&
          rec["quantity"] > 0 &&
          typeof rec["stitchingRequired"] === "boolean"
        );
      })
      .map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        stitchingRequired: item.stitchingRequired,
      }));
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCart(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadCheckoutIdempotencyKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const key = window.sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY);
    return key && key.trim().length >= 8 ? key.trim() : null;
  } catch {
    return null;
  }
}

export function saveCheckoutIdempotencyKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CHECKOUT_IDEMPOTENCY_KEY, key);
  } catch {
    // Ignore storage errors; the in-memory key still protects same-page retries.
  }
}

export function clearCheckoutIdempotencyKey(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getOrCreateCheckoutIdempotencyKey(
  existingKey: string | null | undefined,
  createKey: () => string = () => globalThis.crypto.randomUUID(),
): string {
  const normalized = existingKey?.trim();
  return normalized && normalized.length >= 8 ? normalized : createKey();
}

export function addToCart(
  items: CartItem[],
  productId: string,
  quantity = 1,
  stitchingRequired = false,
): CartItem[] {
  const safeQty = Math.max(1, Math.floor(quantity));
  const key = cartItemKey(productId, stitchingRequired);
  const existingIndex = items.findIndex(
    (item) => cartItemKey(item.productId, item.stitchingRequired) === key,
  );
  if (existingIndex === -1) {
    return [...items, { productId, quantity: safeQty, stitchingRequired }];
  }
  return items.map((item, idx) =>
    idx === existingIndex
      ? { ...item, quantity: item.quantity + safeQty }
      : item,
  );
}

export function updateCartQuantity(
  items: CartItem[],
  productId: string,
  stitchingRequired: boolean,
  quantity: number,
): CartItem[] {
  const key = cartItemKey(productId, stitchingRequired);
  if (quantity <= 0) {
    return items.filter(
      (item) => cartItemKey(item.productId, item.stitchingRequired) !== key,
    );
  }
  const safeQty = Math.floor(quantity);
  return items.map((item) =>
    cartItemKey(item.productId, item.stitchingRequired) === key
      ? { ...item, quantity: safeQty }
      : item,
  );
}

export function toggleCartStitching(
  items: CartItem[],
  productId: string,
  currentStitching: boolean,
  nextStitching: boolean,
): CartItem[] {
  if (currentStitching === nextStitching) return items;
  const source = items.find(
    (item) =>
      item.productId === productId && item.stitchingRequired === currentStitching,
  );
  if (!source) return items;
  const remaining = items.filter(
    (item) =>
      !(item.productId === productId && item.stitchingRequired === currentStitching),
  );
  return addToCart(remaining, productId, source.quantity, nextStitching);
}

export function removeFromCart(
  items: CartItem[],
  productId: string,
  stitchingRequired: boolean,
): CartItem[] {
  const key = cartItemKey(productId, stitchingRequired);
  return items.filter(
    (item) => cartItemKey(item.productId, item.stitchingRequired) !== key,
  );
}

export function countCartItems(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
