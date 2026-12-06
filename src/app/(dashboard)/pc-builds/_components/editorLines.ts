import type {
  PcBuildComponent,
  PcBuildComponentRow,
  PcBuildItem,
  PcBuildSlot,
} from "@/types/pcBuild";

/**
 * Một dòng linh kiện đang soạn trên màn Build PC. `price` là giá HIỆN TẠI — đúng
 * giá backend sẽ chụp khi bấm lưu — nên tổng tiền trên màn hình luôn khớp với
 * thứ sẽ được lưu. `savedPrice` là đơn giá snapshot của lần lưu trước (nếu có).
 */
export interface EditorLine {
  variantId: string;
  slot: PcBuildSlot;
  productName: string;
  variantName: string;
  sku: string;
  price: number;
  savedPrice?: number;
  stock: number;
  trackInventory: boolean;
  sellable: boolean;
  thumbnail?: string;
  quantity: number;
  /** Biến thể đã bị xoá — không lưu lại được, phải bỏ dòng */
  missing: boolean;
}

export function lineFromItem(item: PcBuildItem): EditorLine {
  return {
    variantId: item.variantId ?? `missing:${item.id}`,
    slot: item.slot,
    productName: item.productName,
    variantName: item.variantName,
    sku: item.sku,
    price: item.live?.price ?? item.unitPrice,
    savedPrice: item.unitPrice,
    stock: item.live?.stock ?? 0,
    trackInventory: item.live?.trackInventory ?? true,
    sellable: item.live?.sellable ?? false,
    thumbnail: item.live?.thumbnail,
    quantity: item.quantity,
    missing: !item.variantId || !item.live,
  };
}

export function lineFromComponent(component: PcBuildComponent): EditorLine {
  return { ...component, quantity: 1, missing: false };
}

export function isShortage(line: EditorLine) {
  return !line.missing && line.trackInventory && line.stock < line.quantity;
}

export function isPriceChanged(line: EditorLine) {
  return line.savedPrice !== undefined && Math.round(line.savedPrice) !== Math.round(line.price);
}

/** Tổng tạm tính theo giá hiện tại — cùng công thức với `pc-build-pricing.ts` ở backend */
export function partsTotalOf(lines: EditorLine[]) {
  return lines
    .filter((line) => !line.missing)
    .reduce((sum, line) => sum + Math.round(line.price) * line.quantity, 0);
}

export function includedTaxOf(total: number) {
  return Math.floor((total * 10) / 110);
}

/** Thêm linh kiện; đã có thì cộng số lượng thay vì tạo dòng trùng (backend từ chối trùng) */
export function addLine(lines: EditorLine[], next: EditorLine): EditorLine[] {
  const existing = lines.find((line) => line.variantId === next.variantId);
  if (!existing) return [...lines, next];
  return lines.map((line) =>
    line.variantId === next.variantId ? { ...line, quantity: line.quantity + 1 } : line,
  );
}

/** Dòng từ màn chọn linh kiện: nhóm chính là nhóm vừa bấm "Chọn" (đã lọc đúng danh mục) */
export function lineFromRow(row: PcBuildComponentRow, slot: PcBuildSlot): EditorLine {
  return {
    variantId: row.variantId,
    slot,
    productName: row.productName,
    variantName: row.variantName,
    sku: row.sku,
    price: row.price,
    stock: row.stock,
    trackInventory: row.trackInventory,
    sellable: row.sellable,
    thumbnail: row.thumbnail,
    quantity: 1,
    missing: false,
  };
}
