/**
 * 請求書 A4 cho cấu hình Build PC — dựng theo sheet "請求書" trong file
 * D_Computer_Hoa_Don_Gon.xlsx cửa hàng đang dùng: cùng bố cục, nhãn tiếng Nhật,
 * nền xám nhạt cho tiêu đề mục và nền xanh xám cho đầu bảng.
 *
 * Đơn giá là SNAPSHOT lúc lưu cấu hình (không phải giá hiện tại) — bản in phải
 * khớp đúng số đã báo khách. Phần 振込先 cố ý để trống (người dùng tự điền tay).
 */
import type { PcBuildInvoice, PcBuildItem, PcBuildSlot } from "@/types/pcBuild";

import { escapeHtml, printHtml } from "./printFrame";

/** Tiền tố tên dòng theo nhóm, giống cột "Tên linh kiện" của file mẫu */
const SLOT_PREFIX: Record<PcBuildSlot, string> = {
  cpu: "CPU",
  mainboard: "Mainboard",
  ram: "RAM",
  gpu: "VGA",
  storage: "SSD/HDD",
  psu: "PSU",
  cooler: "Tản nhiệt CPU",
  case: "Case",
  monitor: "Monitor",
};

const CONDITION_LABEL = { new: "新品", used: "中古" } as const;
const ASSEMBLY_LABEL = "組立工賃";

const yen = new Intl.NumberFormat("ja-JP");
const formatYen = (amount: number) => `¥${yen.format(Math.round(amount))}`;

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

interface InvoiceRow {
  name: string;
  unitPrice: number;
  quantity: number;
}

function itemName(item: PcBuildItem) {
  const model = item.variantName ? `${item.productName} ${item.variantName}` : item.productName;
  // Tình trạng mới/cũ: chưa có trong hệ thống, field sẽ có khi làm ticket phân loại
  const condition = item.condition ? ` (${CONDITION_LABEL[item.condition]})` : "";
  return `${SLOT_PREFIX[item.slot]} / ${model}${condition}`;
}

function rowsOf({ pcBuild }: PcBuildInvoice): InvoiceRow[] {
  const rows: InvoiceRow[] = pcBuild.items.map((item) => ({
    name: itemName(item),
    unitPrice: item.unitPrice,
    quantity: item.quantity,
  }));
  if (pcBuild.assemblyFee > 0) {
    rows.push({
      name: ASSEMBLY_LABEL,
      unitPrice: pcBuild.assemblyFee,
      quantity: 1,
    });
  }
  return rows;
}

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

/**
 * HTML đầy đủ của 請求書. `issuedAt` = ngày in, dùng cho cả 発行日 và 販売日
 * (cấu hình được in khi chốt bán tại quầy, bảo hành tính từ ngày này).
 */
export function buildPcBuildInvoiceHtml(invoice: PcBuildInvoice, issuedAt = new Date()) {
  const { shop, pcBuild } = invoice;
  const date = dateFormatter.format(issuedAt);
  const tel = shop.hotline || shop.phone;

  const body = `
    <div class="title">請求書</div>
    <div class="meta"><div>発行日：${date}</div><div>請求書番号：${escapeHtml(pcBuild.code)}</div></div>
    <div class="meta"><div>販売日：${date}</div></div>

    <div class="bill-to">
      <div class="label-bg">ご請求先（宛先）</div>
      <div class="customer-name">${escapeHtml(pcBuild.customerName) || "&nbsp;"}</div>
      <div class="customer-address">${escapeHtml(pcBuild.customerAddress)}</div>
    </div>

    <div class="amount"><span class="label">ご請求金額（税込）</span><span class="value">${formatYen(pcBuild.total)}</span></div>

    ${tableHtml(rowsOf(invoice), pcBuild.total)}

    ${section("保証内容（Warranty）", [
      "保証期間：販売日より3月間",
      "通常使用における自然故障は無償修理または交換対応",
      "※ 落下・衝撃・水没・改造・消耗品・ソフトウェア起因の不具合は保証対象外",
    ])}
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
      ].filter(Boolean),
    )}`;

  return `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>請求書 ${escapeHtml(pcBuild.code)}</title><style>${STYLES}</style></head>
<body>${body}</body>
</html>`;
}

export function printPcBuildInvoice(invoice: PcBuildInvoice) {
  printHtml(buildPcBuildInvoiceHtml(invoice));
}
