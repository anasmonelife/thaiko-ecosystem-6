import { describe, expect, it } from "vitest";
import {
  addToCart,
  countCartItems,
  getOrCreateCheckoutIdempotencyKey,
  removeFromCart,
  toggleCartStitching,
  updateCartQuantity,
} from "./store";

describe("customer cart store helpers", () => {
  it("adds and merges identical product + stitching lines", () => {
    let cart = addToCart([], "p1", 1, false);
    cart = addToCart(cart, "p1", 2, false);
    cart = addToCart(cart, "p1", 1, true);
    expect(cart).toHaveLength(2);
    expect(countCartItems(cart)).toBe(4);
  });

  it("updates quantity and removes line when quantity reaches 0", () => {
    let cart = addToCart([], "p1", 2, false);
    cart = updateCartQuantity(cart, "p1", false, 5);
    expect(cart[0]?.quantity).toBe(5);
    cart = updateCartQuantity(cart, "p1", false, 0);
    expect(cart).toHaveLength(0);
  });

  it("toggles stitching and merges with matching line", () => {
    let cart = addToCart([], "p1", 1, false);
    cart = addToCart(cart, "p1", 2, true);
    cart = toggleCartStitching(cart, "p1", false, true);
    expect(cart).toHaveLength(1);
    expect(cart[0]?.quantity).toBe(3);
    expect(cart[0]?.stitchingRequired).toBe(true);
  });

  it("removes only the targeted line", () => {
    let cart = addToCart([], "p1", 1, false);
    cart = addToCart(cart, "p1", 1, true);
    cart = removeFromCart(cart, "p1", false);
    expect(cart).toHaveLength(1);
    expect(cart[0]?.stitchingRequired).toBe(true);
  });

  it("reuses the checkout idempotency key for retries", () => {
    const existing = "checkout-key-123";
    const key = getOrCreateCheckoutIdempotencyKey(existing, () => "new-key-456");
    expect(key).toBe(existing);
  });

  it("creates a checkout idempotency key when one does not exist", () => {
    const key = getOrCreateCheckoutIdempotencyKey(null, () => "new-key-456");
    expect(key).toBe("new-key-456");
  });
});
