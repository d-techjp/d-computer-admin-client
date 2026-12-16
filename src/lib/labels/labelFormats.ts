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
  /**
   * `side` (mặc định): QR bên trái, mọi chữ xếp cột bên phải.
   * `stacked`: tên sản phẩm thành một dải trên cùng, QR + mô tả + giá ở dưới.
   */
  layout?: "side" | "stacked";
  /** Tem nhỏ cho linh kiện: lề hẹp, chữ nhỏ, bỏ dòng mô tả */
  compact?: boolean;
  sheet?: LabelSheet;
}

/**
 * Nhiều tem trên một trang in: tờ A4 chia ô, hoặc cuộn nhiều tem một hàng
 * (mỗi hàng là một trang, `page` = bề ngang lớp đế × chiều cao tem).
 */
export interface LabelSheet {
  columns: number;
  rows: number;
  paddingTop: number;
  paddingLeft: number;
  /** Khe hở giữa hai cột tem */
  columnGap?: number;
  /** Bỏ trống = tờ A4 */
  page?: { width: number; height: number };
  /**
   * Dời nội dung CHỈ trang đầu của lượt in theo chiều dọc (mm, âm = lên trên).
   * Máy in nhiệt cuộn hay đẩy tem đầu lượt xuống một chút (đã chỉnh driver, FEED,
   * gap mà vẫn còn), các hàng sau tự căn theo khe nên đúng.
   */
  firstPageShiftY?: number;
}

/**
 * Cuộn 35×22 hai tem một hàng. Trên cuộn thật hai tem nằm SÁT mép nhau (không có
 * khe giữa), phần đế thừa dồn hết ra hai cạnh ngoài. Bề ngang đế giữ 75mm như khổ
 * giấy đã cài trong hộp thoại in → lề mỗi bên (75 − 70) / 2 = 2.5mm.
 * In còn lệch ngang thì đo bề ngang đế và sửa `SIDE_MARGIN` ở đây.
 */
const ROLL_35X22_SIDE_MARGIN = 2.5;
const ROLL_35X22_COLUMN_GAP = 0;
const ROLL_35X22_PAGE_WIDTH =
  ROLL_35X22_SIDE_MARGIN * 2 + 35 * 2 + ROLL_35X22_COLUMN_GAP;

export const LABEL_FORMATS: Record<LabelFormatId, LabelFormat> = {
  "roll-50x30": {
    id: "roll-50x30",
    label: "50×30",
    hint: "Xprinter XP-428, decal nhiệt 1 tem/hàng. Hộp thoại in: khổ giấy 50mm × 30mm, lề Không có, tỉ lệ 100%.",
    labelWidth: 50,
    labelHeight: 30,
    // Tem hẹp: tên chạy hết bề ngang ở 1/3 trên, QR ~2/3 chiều cao ở góc dưới trái.
    // 18mm vẫn dư cho máy quét 2D đọc một SKU ngắn.
    qrSize: 18,
    layout: "stacked",
  },
  "roll-35x22": {
    id: "roll-35x22",
    label: "35×22 ×2",
    hint: `Tem nhỏ cho linh kiện (RAM, SSD…). Cuộn 2 tem/hàng, mỗi lần in cả hàng. Hộp thoại in: khổ giấy ${ROLL_35X22_PAGE_WIDTH}mm × 22mm, lề Không có, tỉ lệ 100%.`,
    labelWidth: 35,
    labelHeight: 22,
    // QR 12mm: SKU ngắn (~12 ký tự) cho module ~0.55mm, máy quét 2D vẫn đọc ở cự ly gần
    qrSize: 12,
    layout: "stacked",
    compact: true,
    sheet: {
      columns: 2,
      rows: 1,
      paddingTop: 0,
      paddingLeft: ROLL_35X22_SIDE_MARGIN,
      columnGap: ROLL_35X22_COLUMN_GAP,
      page: { width: ROLL_35X22_PAGE_WIDTH, height: 22 },
      // In thật XP-428 trên Windows: hàng đầu lẹm đáy QR <1mm dù lề dưới 1.5mm
      // (lệch ~2mm). Dời lên 1.5mm = dùng hết lề trên, không đẩy chữ ra khỏi tem
      firstPageShiftY: -1.5,
    },
  },
  "roll-62x29": {
    id: "roll-62x29",
    label: "62×29",
    hint: "Brother QL (cuộn DK-1209). Hộp thoại in: khổ giấy 29mm × 62mm, lề Không có, tỉ lệ 100%.",
    labelWidth: 62,
    labelHeight: 29,
    qrSize: 24,
  },
  "a4-24": {
    id: "a4-24",
    label: "A4 24 ô",
    hint: "Giấy chia ô 3×8 (70×37mm, không lề). Hộp thoại in: khổ A4, lề Không có, tỉ lệ 100%.",
    labelWidth: 70,
    labelHeight: 37.125,
    qrSize: 27,
    sheet: { columns: 3, rows: 8, paddingTop: 0, paddingLeft: 0 },
  },
};

export const LABEL_FORMAT_OPTIONS = Object.values(LABEL_FORMATS).map(
  (format) => ({
    value: format.id,
    label: format.label,
  }),
);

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
