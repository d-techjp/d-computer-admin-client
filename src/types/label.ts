/**
 * Biến thể tra được bằng mã quét (`GET /variants/lookup`) — dùng chung cho màn in
 * tem và quét mã ở POS. Chỉ giữ những gì hai màn đó cần.
 */
export interface ScannedVariant {
  variantId: string;
  sku: string;
  productName: string;
  /** Bỏ trống khi trùng tên sản phẩm (sản phẩm không có biến thể) */
  variantName?: string;
  /** Đã gồm 10% thuế tiêu dùng */
  price: number;
  stock: number;
  trackInventory: boolean;
  thumbnail?: string;
  /** Biến thể bật bán VÀ sản phẩm cha đang `active` */
  sellable: boolean;
}

export type LabelFormatId = "roll-50x30" | "roll-35x22" | "roll-62x29" | "a4-24";

export interface LabelLine {
  variant: ScannedVariant;
  copies: number;
}

export interface LabelPrintOptions {
  format: LabelFormatId;
  showPrice: boolean;
  /** Chỉ khổ A4: in tiếp từ ô số mấy (1-based) trên tờ đã dùng dở */
  startAt: number;
}
