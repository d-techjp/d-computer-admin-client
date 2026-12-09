/**
 * Khung 請求書 A4 dùng chung — dựng theo sheet "請求書" trong file
 * D_Computer_Hoa_Don_Gon.xlsx cửa hàng đang dùng: cùng bố cục, nhãn tiếng Nhật,
 * nền xám nhạt cho tiêu đề mục và nền xanh xám cho đầu bảng.
 *
 * Bên gọi (Build PC, bán tại quầy) chỉ lo đổi dữ liệu của mình thành các dòng.
 * Phần 振込先 cố ý để trống (người dùng tự điền tay).
 */
import { escapeHtml } from "./printFrame";

export interface InvoiceShop {
  name: string;
  phone: string;
  hotline: string;
  address: string;
  invoiceRegistrationNumber?: string;
}

export interface InvoiceRow {
  name: string;
  /** Âm cho dòng giảm giá */
  unitPrice: number;
  quantity: number;
}

export interface InvoiceSheet {
  /** 請求書番号 */
  number: string;
  /** Ngày in (発行日); cũng là 販売日 khi không truyền `soldAt` */
  issuedAt: Date;
  /** Ngày bán (販売日) khi khác ngày in, vd in lại 請求書 của đơn cũ */
  soldAt?: Date;
  customerName?: string;
  customerAddress?: string;
  rows: InvoiceRow[];
  /** Tổng đã gồm thuế */
  total: number;
  /** Các dòng của mục 保証内容; bỏ trống thì không in mục này */
  warranty?: string[];
  /** Nhân viên bán (担当者), in trong mục 発行元; bỏ trống thì không in dòng này */
  staffName?: string;
  shop: InvoiceShop;
}

const yen = new Intl.NumberFormat("ja-JP");
const formatYen = (amount: number) => {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? "-" : ""}¥${yen.format(Math.abs(rounded))}`;
};

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function tableHtml(rows: InvoiceRow[], total: number) {
  const body = rows
    .map(
      (row, index) => `<tr>
        <td class="c">${index + 1}</td>
        <td>${escapeHtml(row.name)}</td>
        <td class="c">${formatYen(row.unitPrice)}</td>
        <td class="c">${row.quantity}</td>
        <td class="c">${formatYen(Math.round(row.unitPrice) * row.quantity)}</td>
      </tr>`,
    )
    .join("");
  return `<table class="items">
    <colgroup><col style="width:7%"><col style="width:51%"><col style="width:17%"><col style="width:13%"><col style="width:12%"></colgroup>
    <thead><tr><th>No.</th><th>商品名・内容</th><th>単価</th><th>数量</th><th>金額</th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td colspan="3" class="blank"></td><td class="c">合計（税込）</td><td class="c">${formatYen(total)}</td></tr></tfoot>
  </table>`;
}

function section(title: string, lines: string[]) {
  const content = lines.map((line) => `<div class="line">${line}</div>`).join("");
  return `<div class="section"><div class="section-title">${title}</div>${content}</div>`;
}

/*
 * Giữ nguyên bố cục sheet 請求書, chỉ thu nhỏ chữ (8pt, bảng 7.5pt) và bảng để một cấu
 * hình thường gặp (~10 linh kiện) chiếm khoảng hơn nửa tờ A4.
 */
const STYLES = `
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif;
    font-size: 8pt; color: #000; line-height: 1.35; }
  .title { text-align: center; font-size: 14pt; font-weight: 700; letter-spacing: 0.3em; margin-bottom: 2.5mm; }
  .meta { display: flex; justify-content: space-between; }
  .bill-to { margin-top: 2.5mm; }
  .label-bg { background: #f5f5f5; font-weight: 700; padding: 0.4mm 2mm; }
  .customer-name { background: #f5f5f5; font-size: 10.5pt; font-weight: 700; padding: 0.4mm 2mm; }
  .customer-address { padding: 0.5mm 2mm; min-height: 5mm; }
  .amount { display: flex; align-items: baseline; gap: 8mm; margin: 2mm 0 2mm; padding-left: 2mm; }
  .amount .label { font-size: 10pt; font-weight: 700; }
  .amount .value { font-size: 13pt; font-weight: 700; border-bottom: 1.5px solid #000; padding: 0 4mm; }
  table.items { width: 100%; border-collapse: collapse; font-size: 7.5pt; line-height: 1.2; }
  .items th { background: #e9eef3; font-weight: 700; text-align: center; border: 1px solid #b7c2cc; padding: 0.6mm 1mm; }
  .items td { border: 1px solid #ccd3da; padding: 0.4mm 1.5mm; vertical-align: top; overflow-wrap: anywhere; }
  .items tr { break-inside: avoid; }
  .items td.c { text-align: center; white-space: nowrap; }
  .items tfoot td { font-weight: 700; }
  .items tfoot td.blank { border: 0; }
  .section { margin-top: 2mm; break-inside: avoid; }
  .section-title { background: #f5f5f5; font-weight: 700; padding: 0.4mm 2mm; margin-bottom: 0.3mm; }
  .line { padding: 0 2mm; min-height: 1.35em; }
`;

export function buildInvoiceHtml(sheet: InvoiceSheet) {
  const { shop } = sheet;
  const date = dateFormatter.format(sheet.issuedAt);
  const tel = shop.hotline || shop.phone;

  const body = `
    <div class="title">請求書</div>
    <div class="meta"><div>発行日：${date}</div><div>請求書番号：${escapeHtml(sheet.number)}</div></div>
    <div class="meta"><div>販売日：${dateFormatter.format(sheet.soldAt ?? sheet.issuedAt)}</div></div>

    <div class="bill-to">
      <div class="label-bg">ご請求先（宛先）</div>
      <div class="customer-name">${escapeHtml(sheet.customerName ?? "") || "&nbsp;"}</div>
      <div class="customer-address">${escapeHtml(sheet.customerAddress ?? "")}</div>
    </div>

    <div class="amount"><span class="label">ご請求金額（税込）</span><span class="value">${formatYen(sheet.total)}</span></div>

    ${tableHtml(sheet.rows, sheet.total)}

    ${sheet.warranty?.length ? section("保証内容（Warranty）", sheet.warranty) : ""}
    ${section("お支払い条件", ["支払方法：銀行振込 / 現金"])}
    ${section("振込先", ["", "", "", "※ 振込手数料はお客様ご負担でお願いいたします。"])}
    ${section(
      "発行元（販売者）",
      [
        `屋号：${escapeHtml(shop.name)}`,
        `住所：${escapeHtml(shop.address)}`,
        tel ? `TEL：${escapeHtml(tel)}` : "",
        shop.invoiceRegistrationNumber
          ? `登録番号：${escapeHtml(shop.invoiceRegistrationNumber)}`
          : "",
        sheet.staffName ? `担当者：${escapeHtml(sheet.staffName)}` : "",
      ].filter(Boolean),
    )}`;

  return `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>請求書 ${escapeHtml(sheet.number)}</title><style>${STYLES}</style></head>
<body>${body}</body>
</html>`;
}
