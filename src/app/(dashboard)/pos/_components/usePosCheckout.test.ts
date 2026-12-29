// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, NetworkError } from "@/lib/api/client";
import * as posApi from "@/lib/api/pos";
import type { Order } from "@/types/order";

import { usePosCheckout } from "./usePosCheckout";

const message = vi.hoisted(() => ({ error: vi.fn(), warning: vi.fn() }));
vi.mock("antd", () => ({ App: { useApp: () => ({ message }) } }));
vi.mock("@/lib/api/pos", () => ({
  cancelPosCollect: vi.fn(),
  cancelPosOrder: vi.fn(),
  collectPosPayment: vi.fn(),
  createPosOrder: vi.fn(),
  fetchPosPayment: vi.fn(),
  listPosReaders: vi.fn(),
  newIdempotencyKey: vi.fn(),
  simulatePosTap: vi.fn(),
}));

const api = vi.mocked(posApi);
const TOTAL = 12_800;
const ITEMS = [{ variantId: "v-1", quantity: 1 }];

const order = (overrides: Partial<Order> = {}) =>
  ({
    id: "order-1",
    code: "DH20261224-POS001",
    total: TOTAL,
    status: "completed",
    paymentStatus: "paid",
    ...overrides,
  }) as Order;

async function setup() {
  const onPaid = vi.fn();
  const hook = renderHook(() =>
    usePosCheckout({ total: TOTAL, buildOrder: () => ({ items: ITEMS }), onPaid }),
  );
  await waitFor(() => expect(hook.result.current.readerId).toBe("tmr_1"));
  act(() => hook.result.current.start());
  return { ...hook, onPaid };
}

/** Chọn tiền mặt và nhập số tiền khách đưa */
async function payCash(result: { current: ReturnType<typeof usePosCheckout> }, received: number) {
  act(() => {
    result.current.setMethod("cash");
    result.current.setCashReceived(received);
  });
  await act(() => result.current.submit());
}

const sentKeys = () => api.createPosOrder.mock.calls.map((call) => call[1]);

beforeEach(() => {
  vi.resetAllMocks();
  let sequence = 0;
  api.newIdempotencyKey.mockImplementation(() => `key-${(sequence += 1)}`);
  api.listPosReaders.mockResolvedValue({
    readers: [{ id: "tmr_1", deviceType: "stripe_s700", simulated: false }],
    defaultReaderId: "tmr_1",
    testMode: false,
  });
  api.createPosOrder.mockResolvedValue(order());
});
afterEach(() => vi.useRealTimers());

describe("usePosCheckout: tiền mặt", () => {
  it("chưa nhập hoặc khách đưa thiếu thì không xác nhận được", async () => {
    const { result } = await setup();

    act(() => result.current.setMethod("cash"));
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.setCashReceived(TOTAL - 1));
    expect(result.current).toMatchObject({ canSubmit: false, changeDue: -1 });
    await act(() => result.current.submit());
    expect(api.createPosOrder).not.toHaveBeenCalled();

    act(() => result.current.setCashReceived(TOTAL));
    expect(result.current).toMatchObject({ canSubmit: true, changeDue: 0 });
  });

  it("đủ tiền thì tạo đơn tiền mặt và báo tiền thối", async () => {
    const { result } = await setup();

    await payCash(result, 15_000);

    expect(api.createPosOrder).toHaveBeenCalledWith(
      { items: ITEMS, paymentMethod: "cash", salesStaffId: undefined, source: "store" },
      "key-1",
    );
    expect(result.current.payment).toMatchObject({ orderId: "order-1", paymentStatus: "paid" });
    expect(result.current.successCash).toBe(15_000);
    expect(result.current.successNote).toContain("2,200");
  });

  it("đóng hộp thoại sau khi đã thu tiền thì dọn giỏ; chưa thu thì giữ giỏ", async () => {
    const paid = await setup();
    await payCash(paid.result, TOTAL);
    act(() => paid.result.current.close());
    expect(paid.onPaid).toHaveBeenCalledTimes(1);
    expect(paid.result.current).toMatchObject({ open: false, cashReceived: null });

    const abandoned = await setup();
    act(() => abandoned.result.current.close());
    expect(abandoned.onPaid).not.toHaveBeenCalled();
  });

  it("hai cú bấm xác nhận cùng một nhịp chỉ tạo một đơn", async () => {
    const { result } = await setup();
    act(() => {
      result.current.setMethod("cash");
      result.current.setCashReceived(TOTAL);
    });

    await act(async () => {
      await Promise.all([result.current.submit(), result.current.submit()]);
    });

    expect(api.createPosOrder).toHaveBeenCalledTimes(1);
  });
});

describe("usePosCheckout: bấm lại sau khi lên đơn lỗi", () => {
  it("mất mạng (không rõ đơn đã tạo chưa) thì lần bấm lại gửi CÙNG mã", async () => {
    const { result } = await setup();
    api.createPosOrder.mockRejectedValueOnce(new NetworkError());

    await payCash(result, TOTAL);
    expect(result.current.payment).toBeUndefined();
    expect(message.error).toHaveBeenCalled();

    await act(() => result.current.submit());

    expect(sentKeys()).toEqual(["key-1", "key-1"]);
    expect(result.current.payment).toMatchObject({ paymentStatus: "paid" });
  });

  it("server lỗi 5xx cũng coi là chưa rõ kết quả: giữ mã", async () => {
    const { result } = await setup();
    api.createPosOrder.mockRejectedValueOnce(new ApiError("lỗi", { status: 502 }));

    await payCash(result, TOTAL);
    await act(() => result.current.submit());

    expect(sentKeys()).toEqual(["key-1", "key-1"]);
  });

  it("server từ chối rõ ràng (4xx) thì chắc chắn chưa có đơn: lần sau là mã mới", async () => {
    const { result } = await setup();
    api.createPosOrder.mockRejectedValueOnce(new ApiError("PC-I5 chỉ còn 0", { status: 400 }));

    await payCash(result, TOTAL);
    await act(() => result.current.submit());

    expect(sentKeys()).toEqual(["key-1", "key-2"]);
  });

  it("đổi nội dung đơn (đổi phương thức) sau khi mất mạng là lệnh mới, mã mới", async () => {
    const { result } = await setup();
    api.createPosOrder.mockRejectedValueOnce(new NetworkError());

    await payCash(result, TOTAL);
    act(() => result.current.setMethod("bank_transfer"));
    await act(() => result.current.submit());

    expect(sentKeys()).toEqual(["key-1", "key-2"]);
  });

  it("quá 10 phút thì giỏ y hệt là đơn của khách sau, không dùng lại mã cũ", async () => {
    const { result } = await setup();
    api.createPosOrder.mockRejectedValueOnce(new NetworkError());
    await payCash(result, TOTAL);

    vi.useFakeTimers({ now: Date.now() + 10 * 60 * 1000 + 1 });
    await act(() => result.current.submit());

    expect(sentKeys()).toEqual(["key-1", "key-2"]);
  });

  it("đơn tạo xong thì đơn kế tiếp dùng mã mới", async () => {
    const { result } = await setup();

    await payCash(result, TOTAL);
    act(() => result.current.close());
    act(() => result.current.start());
    await payCash(result, TOTAL);

    expect(sentKeys()).toEqual(["key-1", "key-2"]);
  });
});

describe("usePosCheckout: máy POS", () => {
  const awaiting = () => order({ status: "awaiting_payment", paymentStatus: "unpaid" });

  it("tạo đơn chờ thanh toán rồi đẩy số tiền xuống máy đang chọn", async () => {
    const { result } = await setup();
    api.createPosOrder.mockResolvedValue(awaiting());
    api.collectPosPayment.mockResolvedValue({
      orderId: "order-1",
      orderCode: "DH20261224-POS001",
      total: TOTAL,
      status: "awaiting_payment",
      paymentStatus: "unpaid",
      readerAction: { status: "in_progress" },
    });

    await act(() => result.current.submit());

    expect(api.createPosOrder).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMethod: "stripe_terminal" }),
      "key-1",
    );
    expect(api.collectPosPayment).toHaveBeenCalledWith("order-1", "tmr_1");
    // Đang chờ khách chạm thẻ: khoá hộp thoại
    expect(result.current.locked).toBe(true);
  });

  it("đẩy xuống máy lỗi thì vẫn hiện đơn đã tạo để thu lại hoặc huỷ", async () => {
    const { result } = await setup();
    api.createPosOrder.mockResolvedValue(awaiting());
    api.collectPosPayment.mockRejectedValue(new Error("Máy POS đang offline"));

    await act(() => result.current.submit());

    expect(result.current.payment).toMatchObject({ orderId: "order-1", status: "awaiting_payment" });
    expect(result.current.error).toBe("Máy POS đang offline");
    expect(result.current.locked).toBe(false);
  });

  it("đóng hộp thoại khi đơn chưa thu tiền thì không dọn giỏ", async () => {
    const { result, onPaid } = await setup();
    api.createPosOrder.mockResolvedValue(awaiting());
    api.collectPosPayment.mockRejectedValue(new Error("offline"));
    await act(() => result.current.submit());

    act(() => result.current.close());

    expect(onPaid).not.toHaveBeenCalled();
  });
});
