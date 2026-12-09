/**
 * 請求書 A4 cho cấu hình Build PC — khung chung ở `invoiceSheet.ts`.
 *
 * Đơn giá là SNAPSHOT lúc lưu cấu hình (không phải giá hiện tại) — bản in phải
 * khớp đúng số đã báo khách.
 */
import type { PcBuildInvoice, PcBuildItem, PcBuildSlot } from "@/types/pcBuild";

import { buildInvoiceHtml, type InvoiceRow } from "./invoiceSheet";
import { printHtml } from "./printFrame";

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

/**
 * HTML đầy đủ của 請求書. `issuedAt` = ngày in, dùng cho cả 発行日 và 販売日
 * (cấu hình được in khi chốt bán tại quầy, bảo hành tính từ ngày này).
 * `staffName`: chưa có đơn nên 担当者 là nhân viên đang đăng nhập.
 */
export function buildPcBuildInvoiceHtml(
  invoice: PcBuildInvoice,
  staffName?: string,
  issuedAt = new Date(),
) {
  const { shop, pcBuild } = invoice;
  return buildInvoiceHtml({
    number: pcBuild.code,
    issuedAt,
    customerName: pcBuild.customerName,
    customerAddress: pcBuild.customerAddress,
    rows: rowsOf(invoice),
    total: pcBuild.total,
    warranty: [
      "保証期間：販売日より3月間",
      "通常使用における自然故障は無償修理または交換対応",
      "※ 落下・衝撃・水没・改造・消耗品・ソフトウェア起因の不具合は保証対象外",
    ],
    staffName,
    shop,
  });
}

export function printPcBuildInvoice(invoice: PcBuildInvoice, staffName?: string) {
  printHtml(buildPcBuildInvoiceHtml(invoice, staffName));
}
