// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as posApi from "@/lib/api/pos";
import type { PosPayment } from "@/lib/api/pos";

import { usePosPaymentPolling } from "./usePosPaymentPolling";

vi.mock("@/lib/api/pos", () => ({ fetchPosPayment: vi.fn() }));

const fetchPosPayment = vi.mocked(posApi.fetchPosPayment);
const waiting: PosPayment = {
  orderId: "order-1",
  orderCode: "DH1",
  total: 1000,
  status: "awaiting_payment",
  paymentStatus: "unpaid",
  readerAction: { status: "in_progress" },
};
const paid: PosPayment = { ...waiting, status: "completed", paymentStatus: "paid" };

function setup(active = true) {
  const onUpdate = vi.fn();
  const onError = vi.fn();
  renderHook(() =>
    usePosPaymentPolling({ payment: waiting, active, readerId: "tmr_1", onUpdate, onError }),
  );
  return { onUpdate, onError };
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  fetchPosPayment.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("usePosPaymentPolling", () => {
  it("hỏi trạng thái sau 1,5 giây và báo kết quả", async () => {
    fetchPosPayment.mockResolvedValue(paid);
    const { onUpdate } = setup();

    await advance(1499);
    expect(fetchPosPayment).not.toHaveBeenCalled();

    await advance(1);
    expect(fetchPosPayment).toHaveBeenCalledWith("order-1", "tmr_1");
    expect(onUpdate).toHaveBeenCalledWith(paid);
  });

  it("một lần hỏi lỗi không dừng vòng hỏi và không làm phiền thu ngân", async () => {
    fetchPosPayment.mockRejectedValueOnce(new Error("rớt mạng")).mockResolvedValue(paid);
    const { onUpdate, onError } = setup();

    await advance(1500);
    expect(onUpdate).not.toHaveBeenCalled();

    // Lần hỏi lại giãn ra: 3 giây
    await advance(3000);
    expect(onUpdate).toHaveBeenCalledWith(paid);
    expect(onError).not.toHaveBeenCalled();
  });

  it("lỗi 3 lần liên tiếp mới báo, vẫn hỏi tiếp, có kết quả thì xoá lỗi", async () => {
    fetchPosPayment
      .mockRejectedValueOnce(new Error("rớt mạng"))
      .mockRejectedValueOnce(new Error("rớt mạng"))
      .mockRejectedValueOnce(new Error("rớt mạng"))
      .mockResolvedValue(paid);
    const { onUpdate, onError } = setup();

    // Mỗi lần lỗi, lần hỏi kế tiếp giãn thêm 1,5 giây
    await advance(1500);
    await advance(3000);
    expect(onError).not.toHaveBeenCalled();

    await advance(4500);
    expect(onError).toHaveBeenLastCalledWith("rớt mạng — đang thử lại…");

    await advance(6000);
    expect(onError).toHaveBeenLastCalledWith(undefined);
    expect(onUpdate).toHaveBeenCalledWith(paid);
  });

  it("máy không chờ thẻ thì không hỏi", async () => {
    setup(false);

    await advance(10_000);

    expect(fetchPosPayment).not.toHaveBeenCalled();
  });
});
