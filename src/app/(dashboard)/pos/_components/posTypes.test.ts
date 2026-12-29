import { describe, expect, it } from "vitest";

import {
  cashSuggestions,
  isSoldOut,
  lineName,
  maxQuantity,
  phoneDigits,
  type SellableVariant,
} from "./posTypes";

const variant = (overrides: Partial<SellableVariant> = {}): SellableVariant => ({
  variantId: "v-1",
  productName: "PC",
  sku: "PC-I5",
  price: 1000,
  stock: 3,
  trackInventory: true,
  ...overrides,
});

describe("cashSuggestions", () => {
  it("gợi ý vừa đủ rồi làm tròn lên theo mệnh giá tiền giấy", () => {
    expect(cashSuggestions(12_800)).toEqual([12_800, 13_000, 15_000]);
    expect(cashSuggestions(3_200)).toEqual([3_200, 4_000, 5_000]);
  });

  it("không lặp lại khi tổng đã tròn", () => {
    expect(cashSuggestions(10_000)).toEqual([10_000]);
    expect(cashSuggestions(5_000)).toEqual([5_000, 10_000]);
  });

  it("mọi gợi ý đều đủ trả đơn", () => {
    for (const total of [1, 999, 1_001, 48_260, 182_620]) {
      for (const amount of cashSuggestions(total)) expect(amount).toBeGreaterThanOrEqual(total);
    }
  });

  it("đơn 0 yên thì không gợi ý gì", () => {
    expect(cashSuggestions(0)).toEqual([]);
  });
});

describe("giới hạn số lượng", () => {
  it("hàng theo dõi kho thì tối đa bằng tồn kho; không theo dõi thì 999", () => {
    expect(maxQuantity(variant({ stock: 3 }))).toBe(3);
    expect(maxQuantity(variant({ stock: 0, trackInventory: false }))).toBe(999);
  });

  it("hết hàng chỉ tính với hàng theo dõi kho", () => {
    expect(isSoldOut(variant({ stock: 0 }))).toBe(true);
    expect(isSoldOut(variant({ stock: 1 }))).toBe(false);
    expect(isSoldOut(variant({ stock: 0, trackInventory: false }))).toBe(false);
  });
});

describe("hiển thị", () => {
  it("tên dòng gồm tên biến thể khi có", () => {
    expect(lineName(variant({ variantName: "i5 / 16GB" }))).toBe("PC - i5 / 16GB");
    expect(lineName(variant())).toBe("PC");
  });

  it("số điện thoại chỉ giữ chữ số", () => {
    expect(phoneDigits("090-1234 5678")).toBe("09012345678");
  });
});
