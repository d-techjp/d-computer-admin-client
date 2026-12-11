/**
 * 請求書 A4 in từ giỏ tại quầy, TRƯỚC khi thu tiền — để khách cầm danh sách món
 * và tổng tiền. Chưa có đơn nên số 請求書 sinh theo ngày giờ in (giờ Nhật).
 * Không in mục bảo hành: hàng bán lẻ mỗi món một chế độ, khác máy lắp ráp.
 */
import {
  buildInvoiceHtml,
  type InvoiceRow,
  type InvoiceShop,
} from "./invoiceSheet";
import { printHtml } from "./printFrame";

const DISCOUNT_LABEL = "値引";

export interface PosInvoiceInput {
  shop: InvoiceShop;
  customerName?: string;
  customerAddress?: string;
  lines: Array<{
    productName: string;
    variantName?: string;
    price: number;
    quantity: number;
  }>;
  discount: number;
  total: number;
  /** Chưa có đơn: lấy nhân viên đang đăng nhập */
  staffName?: string;
}

/** `POS-20261209-143005` theo giờ Nhật */
export function posInvoiceNumber(issuedAt: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(issuedAt);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `POS-${part("year")}${part("month")}${part("day")}-${part("hour")}${part("minute")}${part("second")}`;
}

export function buildPosInvoiceHtml(
  input: PosInvoiceInput,
  issuedAt = new Date(),
) {
  const rows: InvoiceRow[] = input.lines.map((line) => ({
    name: line.variantName
      ? `${line.productName} ${line.variantName}`
      : line.productName,
    unitPrice: line.price,
    quantity: line.quantity,
  }));
  if (input.discount > 0) {
    rows.push({
      name: DISCOUNT_LABEL,
      unitPrice: -input.discount,
      quantity: 1,
    });
  }

  return buildInvoiceHtml({
    number: posInvoiceNumber(issuedAt),
    issuedAt,
    customerName: input.customerName,
    customerAddress: input.customerAddress,
    rows,
    total: input.total,
    staffName: input.staffName,
    shop: input.shop,
  });
}

export function printPosInvoice(input: PosInvoiceInput) {
  printHtml(buildPosInvoiceHtml(input));
}
