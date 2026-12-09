/**
 * 請求書 A4 của một đơn hàng — khung chung ở `invoiceSheet.ts`, dữ liệu lấy từ
 * `GET /orders/:id/receipt` (cùng nguồn với bill 80mm nên nhân viên có quyền
 * đơn hàng là in được). Số 請求書 = mã đơn, 販売日 = ngày đặt đơn.
 *
 * Dòng thành phần của combo (giá 0) không in — dòng cha đã mang đủ số tiền.
 * Không in mục bảo hành: mỗi món một chế độ, khác máy lắp ráp ở Build PC.
 */
import type { OrderReceipt } from "@/lib/api/orders";

import { buildInvoiceHtml, type InvoiceRow } from "./invoiceSheet";
import { printHtml } from "./printFrame";

const SHIPPING_LABEL = "送料";
const ASSEMBLY_LABEL = "組立工賃";
const DISCOUNT_LABEL = "値引";

function rowsOf({ order }: OrderReceipt): InvoiceRow[] {
  const rows: InvoiceRow[] = order.items
    .filter((item) => !item.parentItemId)
    .map((item) => ({
      name:
        item.variantName && item.variantName !== item.productName
          ? `${item.productName} ${item.variantName}`
          : item.productName,
      unitPrice: item.price,
      quantity: item.quantity,
    }));
  const extra = (name: string, amount: number) => {
    if (amount !== 0) rows.push({ name, unitPrice: amount, quantity: 1 });
  };
  extra(SHIPPING_LABEL, order.shippingFee);
  extra(ASSEMBLY_LABEL, order.assemblyFee);
  extra(DISCOUNT_LABEL, -order.discount);
  return rows;
}

export function buildOrderInvoiceHtml(
  receipt: OrderReceipt,
  issuedAt = new Date(),
) {
  const { shop, order } = receipt;
  return buildInvoiceHtml({
    number: order.code,
    issuedAt,
    soldAt: new Date(order.createdAt),
    customerName: order.customerName,
    customerAddress: order.shippingAddress,
    rows: rowsOf(receipt),
    total: order.total,
    staffName: order.salesStaffName,
    shop,
  });
}

export function printOrderInvoice(receipt: OrderReceipt) {
  printHtml(buildOrderInvoiceHtml(receipt));
}
