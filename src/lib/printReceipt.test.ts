import { describe, expect, it } from "vitest";

import type { OrderReceipt } from "@/lib/api/orders";
import type { Order, OrderItem } from "@/types/order";

import { buildReceiptHtml } from "./printReceipt";

const item = (overrides: Partial<OrderItem> = {}): OrderItem => ({
  id: "i-1",
  productName: "ゲーミングPC",
  sku: "PC-I5",
  quantity: 1,
  price: 120_000,
  total: 120_000,
  ...overrides,
});

function receipt(order: Partial<Order> = {}, shop: Partial<OrderReceipt["shop"]> = {}): OrderReceipt {
  return {
    shop: {
      name: "D-Tech",
      phone: "090-1111-2222",
      hotline: "06-1234-5678",
      address: "大阪府大阪市1-2-3",
      invoiceRegistrationNumber: "T1234567890123",
      ...shop,
    },
    order: {
      id: "o-1",
      code: "DH20261224-ABC123",
      items: [item()],
      subtotal: 120_000,
      discount: 0,
      shippingFee: 0,
      assemblyFee: 0,
      total: 120_000,
      paymentMethod: "cash",
      createdAt: "2026-12-24T03:00:00.000Z",
      ...order,
    } as Order,
    taxLines: [{ rate: 10, taxableAmount: 120_000, taxAmount: 10_909 }],
  };
}

/** Nội dung nhìn thấy trên bill: bỏ <style>, bỏ thẻ, gộp khoảng trắng */
const text = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");

describe("buildReceiptHtml", () => {
  it("in tổng tiền, thuế trong giá và phương thức thanh toán bằng tiếng Nhật", () => {
    const bill = text(buildReceiptHtml(receipt()));

    expect(bill).toContain("注文番号 DH20261224-ABC123");
    expect(bill).toContain("小計（1点） ¥120,000");
    expect(bill).toContain("合計 ¥120,000");
    expect(bill).toContain("（10%対象 ¥120,000） 内消費税 ¥10,909");
    expect(bill).toContain("お支払 現金");
    expect(bill).toContain("登録番号 T1234567890123");
  });

  it("đơn tiền mặt có tiền khách đưa thì in お預り và お釣り", () => {
    const bill = text(buildReceiptHtml(receipt(), { cashReceived: 150_000 }));

    expect(bill).toContain("お預り ¥150,000");
    expect(bill).toContain("お釣り ¥30,000");
  });

  it("không in tiền thối khi không biết tiền khách đưa, hoặc đơn không trả tiền mặt", () => {
    expect(text(buildReceiptHtml(receipt()))).not.toContain("お釣り");

    const card = buildReceiptHtml(receipt({ paymentMethod: "stripe_terminal" }), {
      cashReceived: 150_000,
    });
    expect(text(card)).not.toContain("お釣り");
    expect(text(card)).toContain("お支払 クレジットカード");
  });

  it("chỉ in dòng giảm giá, phí ship, phí lắp ráp khi có", () => {
    const plain = text(buildReceiptHtml(receipt()));
    for (const label of ["値引", "送料", "組立工賃"]) expect(plain).not.toContain(label);

    const full = text(
      buildReceiptHtml(
        receipt({ discount: 5_000, shippingFee: 1_200, assemblyFee: 8_000, total: 124_200 }),
      ),
    );
    expect(full).toContain("値引 -¥5,000");
    expect(full).toContain("送料 ¥1,200");
    expect(full).toContain("組立工賃 ¥8,000");
    expect(full).toContain("合計 ¥124,200");
  });

  it("combo: thành phần in dưới dòng cha, không tính vào số món và không có giá riêng", () => {
    const bill = text(
      buildReceiptHtml(
        receipt({
          items: [
            item({ id: "combo", productName: "PCセット", quantity: 2, total: 240_000 }),
            item({ id: "c-1", parentItemId: "combo", productName: "メモリ16GB", quantity: 4, price: 0, total: 0 }),
          ],
          subtotal: 240_000,
          total: 240_000,
        }),
      ),
    );

    expect(bill).toContain("小計（2点）");
    expect(bill).toContain("・メモリ16GB ×4");
    expect(bill).not.toContain("¥0");
    expect(bill).toContain("¥120,000 × 2 ¥240,000");
  });

  it("tên biến thể trùng tên sản phẩm thì không in lặp", () => {
    const same = text(buildReceiptHtml(receipt({ items: [item({ variantName: "ゲーミングPC" })] })));
    expect(same).not.toContain("ゲーミングPC ゲーミングPC");

    const different = text(buildReceiptHtml(receipt({ items: [item({ variantName: "i5 / 16GB" })] })));
    expect(different).toContain("ゲーミングPC i5 / 16GB");
  });

  it("escape HTML trong tên sản phẩm, tên cửa hàng, nhân viên", () => {
    const html = buildReceiptHtml(
      receipt(
        {
          items: [item({ productName: '<img src=x onerror="alert(1)">' })],
          salesStaffName: "<b>An</b>",
        },
        { name: "D-Tech <script>alert(1)</script>" },
      ),
    );

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>An</b>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("có hotline thì hotline là TEL, di động gắn nhãn 携帯; chưa có thì di động là TEL", () => {
    expect(text(buildReceiptHtml(receipt()))).toContain("TEL 06-1234-5678 携帯 090-1111-2222");

    const mobileOnly = text(buildReceiptHtml(receipt({}, { hotline: "" })));
    expect(mobileOnly).toContain("TEL 090-1111-2222");
    expect(mobileOnly).not.toContain("携帯");
  });

  it("ngày giờ in theo giờ Nhật, ưu tiên lúc thu tiền", () => {
    const bill = text(
      buildReceiptHtml(
        receipt({ createdAt: "2026-12-24T03:00:00.000Z", paidAt: "2026-12-24T15:30:00.000Z" }),
      ),
    );

    // 15:30 UTC là 00:30 ngày hôm sau ở Tokyo
    expect(bill).toContain("2026/12/25");
    expect(bill).toContain("00:30");
  });

  it("cửa hàng chưa đăng ký インボイス thì không in dòng 登録番号", () => {
    const bill = text(buildReceiptHtml(receipt({}, { invoiceRegistrationNumber: undefined })));

    expect(bill).not.toContain("登録番号");
  });
});
