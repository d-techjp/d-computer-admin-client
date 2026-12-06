import routes from "@/config/routes";
import type { LabelFormatId } from "@/types/label";

/**
 * Kích thước khổ tem, tính bằng mm. Đổi máy in / loại giấy thì chỉnh ở đây.
 *
 * - Cuộn: mỗi tem là một trang in riêng (`@page` đúng bằng tem), máy tự cắt.
 * - A4: lưới `columns × rows` ô sát nhau, không lề tờ — kiểu giấy chia ô
 *   "余白なし". Giấy có lề thì thêm `sheetPadding`.
 */
export interface LabelFormat {
  id: LabelFormatId;
  label: string;
  hint: string;
  labelWidth: number;
  labelHeight: number;
  /** Cạnh mã QR */
  qrSize: number;
  sheet?: { columns: number; rows: number; paddingTop: number; paddingLeft: number };
}

export const LABEL_FORMATS: Record<LabelFormatId, LabelFormat> = {
  "roll-62x29": {
    id: "roll-62x29",
    label: "Tem cuộn 62×29mm",
    hint: "Brother QL (cuộn DK-1209). Hộp thoại in: khổ giấy 29mm × 62mm, lề Không có, tỉ lệ 100%.",
    labelWidth: 62,
    labelHeight: 29,
    qrSize: 24,
  },
  "a4-24": {
    id: "a4-24",
    label: "Giấy A4 24 ô",
    hint: "Giấy chia ô 3×8 (70×37mm, không lề). Hộp thoại in: khổ A4, lề Không có, tỉ lệ 100%.",
    labelWidth: 70,
    labelHeight: 37.125,
    qrSize: 27,
    sheet: { columns: 3, rows: 8, paddingTop: 0, paddingLeft: 0 },
  },
};

export const LABEL_FORMAT_OPTIONS = Object.values(LABEL_FORMATS).map((format) => ({
  value: format.id,
  label: format.label,
}));

/** Chặn lỡ tay gõ 5000 tem làm treo trình duyệt khi dựng trang in */
export const MAX_LABELS_PER_PRINT = 500;

export function labelsPerSheet(format: LabelFormat) {
  return format.sheet ? format.sheet.columns * format.sheet.rows : 1;
}

/** Link mở màn in tem với sẵn một biến thể — từ phiếu nhập kho, tab biến thể… */
export function labelPrintHref(sku: string, copies = 1) {
  const query = new URLSearchParams({ sku, qty: String(copies) });
  return `${routes.warehouse.labels}?${query.toString()}`;
}
