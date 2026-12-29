// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { savePosCart } from "./posCartStorage";
import type { SellableVariant } from "./posTypes";
import { usePosCart } from "./usePosCart";

const message = vi.hoisted(() => ({ warning: vi.fn() }));
vi.mock("antd", () => ({ App: { useApp: () => ({ message }) } }));

const variant = (overrides: Partial<SellableVariant> = {}): SellableVariant => ({
  variantId: "v-1",
  productName: "PC",
  sku: "PC-I5",
  price: 1000,
  stock: 3,
  trackInventory: true,
  ...overrides,
});
const mouse = variant({ variantId: "v-2", sku: "MOUSE", price: 333, stock: 10 });

/** Giỏ đã đọc xong bản lưu (đọc trong microtask sau khi mount) */
async function setup() {
  const hook = renderHook(() => usePosCart());
  await act(async () => {
    await Promise.resolve();
  });
  return hook;
}

beforeEach(() => {
  window.sessionStorage.clear();
  message.warning.mockClear();
});

describe("usePosCart: thêm và đổi số lượng", () => {
  it("thêm món mới rồi cộng dồn, tính tạm tính và số món", async () => {
    const { result } = await setup();

    act(() => {
      result.current.add(variant());
      result.current.add(variant());
      result.current.add(mouse);
    });

    expect(result.current.lines.map((line) => [line.variantId, line.quantity])).toEqual([
      ["v-1", 2],
      ["v-2", 1],
    ]);
    expect(result.current).toMatchObject({ itemCount: 3, subtotal: 2333, total: 2333 });
    expect(result.current.quantityById.get("v-1")).toBe(2);
  });

  it("quét liên tiếp trong cùng một nhịp render vẫn không vượt tồn kho", async () => {
    const { result } = await setup();
    const added: Array<number | null> = [];

    act(() => {
      for (let i = 0; i < 5; i += 1) added.push(result.current.add(variant({ stock: 3 })));
    });

    expect(added).toEqual([1, 2, 3, null, null]);
    expect(result.current.lines[0].quantity).toBe(3);
    expect(message.warning).toHaveBeenCalledWith("PC-I5 chỉ còn 3 sản phẩm trong kho");
  });

  it("hàng không theo dõi kho thì không bị chặn theo tồn", async () => {
    const { result } = await setup();

    act(() => {
      for (let i = 0; i < 4; i += 1) {
        result.current.add(variant({ stock: 0, trackInventory: false }));
      }
    });

    expect(result.current.lines[0].quantity).toBe(4);
    expect(message.warning).not.toHaveBeenCalled();
  });

  it("đặt số lượng về 0 thì bỏ dòng", async () => {
    const { result } = await setup();
    act(() => {
      result.current.add(variant());
      result.current.add(mouse);
    });

    act(() => result.current.setQuantity("v-1", 0));

    expect(result.current.lines.map((line) => line.variantId)).toEqual(["v-2"]);
  });
});

describe("usePosCart: giảm giá", () => {
  async function cartOf2333() {
    const hook = await setup();
    act(() => {
      hook.result.current.add(variant());
      hook.result.current.add(variant());
      hook.result.current.add(mouse);
    });
    return hook;
  }

  it("giảm theo phần trăm làm tròn xuống tới yên", async () => {
    const { result } = await cartOf2333();

    act(() => result.current.applyPreset({ label: "10%", mode: "percent", value: 10 }));

    expect(result.current).toMatchObject({ discount: 233, total: 2100 });
  });

  it("phần trăm trên 100 chỉ tính 100", async () => {
    const { result } = await cartOf2333();

    act(() => result.current.applyPreset({ label: "x", mode: "percent", value: 150 }));

    expect(result.current).toMatchObject({ discount: 2333, total: 0 });
  });

  it("giảm số tiền lớn hơn tạm tính thì chặn ở tạm tính và báo đã giới hạn", async () => {
    const { result } = await cartOf2333();

    act(() => result.current.setDiscountValue(5000));

    expect(result.current).toMatchObject({ discount: 2333, total: 0, discountCapped: true });
  });

  it("giá trị âm hoặc trống thì không giảm", async () => {
    const { result } = await cartOf2333();

    act(() => result.current.setDiscountValue(-500));
    expect(result.current.discount).toBe(0);

    act(() => result.current.setDiscountValue(null));
    expect(result.current).toMatchObject({ discount: 0, total: 2333, discountCapped: false });
  });

  it("đổi kiểu giảm giá thì xoá giá trị cũ (10% không thành ¥10)", async () => {
    const { result } = await cartOf2333();
    act(() => result.current.applyPreset({ label: "10%", mode: "percent", value: 10 }));

    act(() => result.current.changeDiscountMode("amount"));

    expect(result.current).toMatchObject({ discountMode: "amount", discountValue: null, discount: 0 });
  });

  it("bỏ món làm tạm tính giảm thì giảm giá theo số tiền không vượt tạm tính mới", async () => {
    const { result } = await cartOf2333();
    act(() => result.current.setDiscountValue(1000));

    act(() => result.current.setQuantity("v-1", 0));

    expect(result.current).toMatchObject({ subtotal: 333, discount: 333, total: 0 });
  });

  it("reset dọn cả giỏ lẫn giảm giá", async () => {
    const { result } = await cartOf2333();
    act(() => result.current.setDiscountValue(500));

    act(() => result.current.reset());

    expect(result.current).toMatchObject({ lines: [], discountValue: null, total: 0 });
  });
});

describe("usePosCart: giữ giỏ qua lần tải lại trang", () => {
  it("khôi phục giỏ và giảm giá đã lưu", async () => {
    savePosCart({
      lines: [{ ...variant(), quantity: 2 }],
      discountMode: "amount",
      discountValue: 500,
    });

    const { result } = await setup();

    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    expect(result.current).toMatchObject({ subtotal: 2000, discount: 500, total: 1500 });
  });

  it("sau khi khôi phục, thêm món vẫn kiểm tra tồn kho trên giỏ đã khôi phục", async () => {
    savePosCart({
      lines: [{ ...variant({ stock: 2 }), quantity: 2 }],
      discountMode: "amount",
      discountValue: null,
    });
    const { result } = await setup();
    await waitFor(() => expect(result.current.lines).toHaveLength(1));

    let added: number | null = 0;
    act(() => {
      added = result.current.add(variant({ stock: 2 }));
    });

    expect(added).toBeNull();
    expect(result.current.lines[0].quantity).toBe(2);
  });

  it("thay đổi giỏ được ghi lại; giỏ trống thì xoá bản lưu", async () => {
    const { result } = await setup();

    act(() => {
      result.current.add(variant());
    });
    expect(window.sessionStorage.getItem("d-computer-pos-cart")).toContain("v-1");

    act(() => result.current.clear());
    expect(window.sessionStorage.getItem("d-computer-pos-cart")).toBeNull();
  });
});
