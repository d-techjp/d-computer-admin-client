import { beforeEach, describe, expect, it, vi } from "vitest";

import * as client from "./client";
import {
  collectPosPayment,
  createPosOrder,
  fetchPosPayment,
  listPosReaders,
  newIdempotencyKey,
} from "./pos";

vi.mock("./client", async (original) => ({
  ...(await original<typeof client>()),
  apiFetch: vi.fn(),
}));

const apiFetch = vi.mocked(client.apiFetch);

beforeEach(() => apiFetch.mockReset());

describe("createPosOrder", () => {
  it("gửi mã idempotency trong header và bỏ các field trống khỏi body", async () => {
    apiFetch.mockResolvedValue({ id: "o-1", code: "DH1", total: "1000.00" });

    const order = await createPosOrder(
      { items: [{ variantId: "v-1", quantity: 1 }], paymentMethod: "cash", customerPhone: undefined },
      "key-1",
    );

    expect(apiFetch).toHaveBeenCalledWith("/pos/orders", {
      method: "POST",
      body: { items: [{ variantId: "v-1", quantity: 1 }], paymentMethod: "cash" },
      headers: { "Idempotency-Key": "key-1" },
    });
    expect(order).toMatchObject({ id: "o-1", total: 1000 });
  });

  it("không có mã thì không gửi header", async () => {
    apiFetch.mockResolvedValue({});

    await createPosOrder({ items: [] });

    expect(apiFetch.mock.calls[0][1]).toMatchObject({ headers: undefined });
  });
});

describe("trạng thái thanh toán POS", () => {
  it("đọc đơn đang chờ khách chạm thẻ", async () => {
    apiFetch.mockResolvedValue({
      id: "o-1",
      orderCode: "DH1",
      total: "12800.00",
      status: "awaiting_payment",
      paymentStatus: "unpaid",
      readerId: "tmr_1",
      readerAction: { status: "in_progress", failureMessage: null },
    });

    await expect(fetchPosPayment("o-1", "tmr_1")).resolves.toEqual({
      orderId: "o-1",
      orderCode: "DH1",
      total: 12800,
      status: "awaiting_payment",
      paymentStatus: "unpaid",
      readerId: "tmr_1",
      readerAction: { status: "in_progress", failureMessage: undefined },
    });
    expect(apiFetch).toHaveBeenCalledWith("/pos/orders/o-1/payment", { query: { readerId: "tmr_1" } });
  });

  it("thẻ bị từ chối: giữ thông báo lỗi của máy", async () => {
    apiFetch.mockResolvedValue({
      id: "o-1",
      status: "awaiting_payment",
      paymentStatus: "unpaid",
      readerAction: { status: "failed", failureMessage: "Thẻ bị từ chối" },
    });

    const payment = await collectPosPayment("o-1", "tmr_1");

    expect(payment.readerAction).toEqual({ status: "failed", failureMessage: "Thẻ bị từ chối" });
  });

  it("máy rảnh (readerAction null) thì không có thao tác nào", async () => {
    apiFetch.mockResolvedValue({ id: "o-1", status: "completed", paymentStatus: "paid", readerAction: null });

    const payment = await fetchPosPayment("o-1");

    expect(payment).toMatchObject({ status: "completed", paymentStatus: "paid" });
    expect(payment.readerAction).toBeUndefined();
  });

  it("response thiếu trạng thái thì coi là CHƯA thu tiền, không bao giờ mặc định thành đã trả", async () => {
    apiFetch.mockResolvedValue({ id: "o-1" });

    await expect(fetchPosPayment("o-1")).resolves.toMatchObject({
      status: "awaiting_payment",
      paymentStatus: "unpaid",
    });
  });
});

describe("listPosReaders", () => {
  it("đọc danh sách máy và máy mặc định", async () => {
    apiFetch.mockResolvedValue({
      readers: [{ id: "tmr_1", label: "Quầy 1", deviceType: "stripe_s700", status: "online", simulated: false }],
      defaultReaderId: null,
      testMode: true,
    });

    await expect(listPosReaders()).resolves.toEqual({
      readers: [{ id: "tmr_1", label: "Quầy 1", deviceType: "stripe_s700", status: "online", simulated: false }],
      defaultReaderId: undefined,
      testMode: true,
    });
  });
});

describe("newIdempotencyKey", () => {
  it("32 ký tự hex, mỗi lần một mã khác", () => {
    const keys = new Set(Array.from({ length: 50 }, newIdempotencyKey));

    expect(keys.size).toBe(50);
    for (const key of keys) expect(key).toMatch(/^[0-9a-f]{32}$/);
  });
});
