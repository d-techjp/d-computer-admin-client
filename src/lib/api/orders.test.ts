import { describe, expect, it } from "vitest";

import { toOrder } from "./orders";

/** Một đơn như backend trả: tiền là chuỗi numeric, địa chỉ là object */
const RAW = {
  id: "o-1",
  code: "DH20261224-ABC123",
  userId: "u-1",
  status: "completed",
  paymentStatus: "paid",
  paymentMethod: "stripe_terminal",
  channel: "in_store",
  source: "facebook",
  subtotal: "130000.00",
  discount: "5000.00",
  shippingFee: "0.00",
  assemblyFee: "8000.00",
  total: "133000.00",
  customerEmail: "khach@example.jp",
  shippingAddress: { fullName: "山田", phone: "09012345678", street: "1-2-3", province: "大阪府" },
  paidAt: "2026-12-24T03:00:00.000Z",
  salesStaffName: "An",
  createdAt: "2026-12-24T02:00:00.000Z",
  items: [
    {
      id: "i-1",
      parentItemId: null,
      productId: "p-1",
      variantId: "v-1",
      productName: "PCセット",
      variantName: "i5",
      sku: "SET-I5",
      unitPrice: "130000.00",
      quantity: 1,
      total: "130000.00",
    },
    {
      id: "i-2",
      parentItemId: "i-1",
      productName: "メモリ",
      sku: "RAM-16",
      unitPrice: "0.00",
      quantity: 2,
      total: "0.00",
    },
  ],
};

describe("toOrder", () => {
  it("đổi tiền dạng chuỗi numeric thành số", () => {
    expect(toOrder(RAW)).toMatchObject({
      subtotal: 130_000,
      discount: 5_000,
      shippingFee: 0,
      assemblyFee: 8_000,
      total: 133_000,
    });
  });

  it("đọc trạng thái, kênh, nguồn, khách và địa chỉ", () => {
    expect(toOrder(RAW)).toMatchObject({
      id: "o-1",
      code: "DH20261224-ABC123",
      status: "completed",
      paymentStatus: "paid",
      paymentMethod: "stripe_terminal",
      channel: "in_store",
      source: "facebook",
      customerId: "u-1",
      customerName: "山田",
      customerPhone: "09012345678",
      customerEmail: "khach@example.jp",
      shippingAddress: "1-2-3, 大阪府",
      salesStaffName: "An",
      paidAt: "2026-12-24T03:00:00.000Z",
    });
  });

  it("dòng đơn lấy giá từ unitPrice; dòng thành phần combo giữ liên kết tới dòng cha", () => {
    const [parent, child] = toOrder(RAW).items;

    expect(parent).toMatchObject({ price: 130_000, quantity: 1, total: 130_000 });
    expect(parent.parentItemId).toBeUndefined();
    expect(child).toMatchObject({ parentItemId: "i-1", price: 0, total: 0, quantity: 2 });
  });

  it("thiếu tổng thì tính lại từ các khoản, phí lắp ráp cũng được cộng", () => {
    const order = toOrder({ ...RAW, total: undefined });

    expect(order.total).toBe(130_000 + 0 + 8_000 - 5_000);
  });

  it("thiếu tạm tính thì cộng từ các dòng", () => {
    expect(toOrder({ ...RAW, subtotal: undefined }).subtotal).toBe(130_000);
  });

  it("giá trị enum lạ rơi về mặc định thay vì làm vỡ trang", () => {
    expect(toOrder({ ...RAW, status: "on_hold", paymentMethod: "crypto", channel: "x" })).toMatchObject({
      status: "pending",
      paymentMethod: "cod",
      channel: "online",
    });
  });

  it("đơn tại quầy không có địa chỉ giao: không có chi tiết địa chỉ, tên khách lấy từ địa chỉ", () => {
    const counter = toOrder({
      ...RAW,
      shippingAddress: { fullName: "店頭のお客様", phone: "", street: "", province: "" },
    });

    expect(counter).toMatchObject({ customerName: "店頭のお客様", shippingAddress: "" });
  });

  it("response rỗng hoặc sai kiểu không ném lỗi", () => {
    for (const value of [null, undefined, "x", []]) {
      expect(toOrder(value)).toMatchObject({ id: "", items: [], total: 0, status: "pending" });
    }
  });
});
