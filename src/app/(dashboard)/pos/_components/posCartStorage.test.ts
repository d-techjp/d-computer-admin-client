// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadPosCart, savePosCart, type SavedPosCart } from "./posCartStorage";

const KEY = "d-computer-pos-cart";
const CART: SavedPosCart = {
  lines: [
    {
      variantId: "v-1",
      productName: "PC",
      sku: "PC-I5",
      price: 1000,
      stock: 3,
      trackInventory: true,
      quantity: 2,
    },
  ],
  discountMode: "percent",
  discountValue: 10,
};

beforeEach(() => {
  vi.useFakeTimers();
  window.sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe("giỏ POS trong sessionStorage", () => {
  it("lưu rồi đọc lại đúng giỏ và giảm giá", () => {
    savePosCart(CART);

    expect(loadPosCart()).toEqual(CART);
  });

  it("giỏ rỗng thì xoá bản đã lưu", () => {
    savePosCart(CART);
    savePosCart({ ...CART, lines: [] });

    expect(window.sessionStorage.getItem(KEY)).toBeNull();
    expect(loadPosCart()).toBeNull();
  });

  it("giỏ để quá 12 giờ thì bỏ (giá và tồn kho đã cũ)", () => {
    savePosCart(CART);

    vi.advanceTimersByTime(12 * 60 * 60 * 1000 - 1);
    expect(loadPosCart()).not.toBeNull();

    vi.advanceTimersByTime(1);
    expect(loadPosCart()).toBeNull();
  });

  it.each([
    ["không phải JSON", "{oops"],
    ["thiếu thời điểm lưu", JSON.stringify({ lines: CART.lines })],
    ["lines không phải mảng", JSON.stringify({ savedAt: Date.now(), lines: "x" })],
  ])("dữ liệu hỏng (%s) thì coi như không có giỏ", (_label, raw) => {
    window.sessionStorage.setItem(KEY, raw);

    expect(loadPosCart()).toBeNull();
  });

  it("kiểu giảm giá lạ thì về giảm theo số tiền, không có giá trị", () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ savedAt: Date.now(), lines: CART.lines, discountMode: "x", discountValue: "5" }),
    );

    expect(loadPosCart()).toMatchObject({ discountMode: "amount", discountValue: null });
  });

  it("storage bị chặn thì không ném lỗi", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(() => savePosCart(CART)).not.toThrow();
  });
});
