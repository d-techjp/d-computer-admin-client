import type { OrderStatus, PaymentMethod, PaymentStatus } from "./order";

/**
 * Cấu hình Build PC soạn tại quầy (`/admin/pc-builds`). Giá đều là JPY đã gồm thuế.
 * Nhóm linh kiện do backend suy ra từ danh mục sản phẩm — FE không tự gán.
 */
export type PcBuildSlot =
  "cpu" | "mainboard" | "ram" | "gpu" | "storage" | "psu" | "cooler" | "case" | "monitor";

export interface PcBuildSlotInfo {
  slot: PcBuildSlot;
  label: string;
  categoryCode: string;
  /** Danh mục để lọc picker; `undefined` = chưa có danh mục mang mã này */
  categoryId?: string;
}

/** Tình trạng hàng: chưa có trong hệ thống — ticket phân loại mới/cũ sẽ trả về field này */
export type ItemCondition = "new" | "used";

export interface PcBuildItemLive {
  price: number;
  stock: number;
  trackInventory: boolean;
  sellable: boolean;
  thumbnail?: string;
}

export interface PcBuildItem {
  id: string;
  slot: PcBuildSlot;
  /** `undefined` = biến thể đã bị xoá, dòng chỉ còn snapshot */
  variantId?: string;
  productName: string;
  variantName: string;
  sku: string;
  /** Đơn giá snapshot lúc lưu */
  unitPrice: number;
  quantity: number;
  condition?: ItemCondition;
  live?: PcBuildItemLive;
  priceChanged: boolean;
  shortage: boolean;
}

export interface PcBuildCustomerFields {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
}

/** Một đơn đã tạo từ cấu hình (tóm tắt) — một cấu hình lên được nhiều đơn */
export interface PcBuildOrderSummary {
  id: string;
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  total: number;
  createdAt: string;
}

export interface PcBuild extends PcBuildCustomerFields {
  id: string;
  code: string;
  name: string;
  assemblyFee: number;
  partsTotal: number;
  total: number;
  includedTax: number;
  note?: string;
  items: PcBuildItem[];
  itemCount: number;
  createdByName?: string;
  updatedByName?: string;
  /** Mới nhất trước */
  orders: PcBuildOrderSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface PcBuildShop {
  name: string;
  phone: string;
  hotline: string;
  address: string;
  invoiceRegistrationNumber?: string;
}

export interface PcBuildInvoice {
  shop: PcBuildShop;
  pcBuild: PcBuild;
}

export interface PcBuildCustomerSuggestion {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
}

/** Một dòng trong màn chọn linh kiện (`GET /pc-builds/components`) — mỗi dòng một biến thể */
export interface PcBuildComponentRow {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  thumbnail?: string;
  brandName?: string;
  price: number;
  stock: number;
  trackInventory: boolean;
  warrantyMonths?: number;
  /** false = sản phẩm nháp / đã tắt — vẫn chọn được, chỉ cảnh báo */
  sellable: boolean;
}

/** Một lựa chọn trong bộ lọc: `count` = số sản phẩm sẽ ra nếu tích thêm */
export interface FacetOption {
  id: string;
  label: string;
  count: number;
  selected: boolean;
}

export interface AttributeFacet {
  id: string;
  code: string;
  name: string;
  values: FacetOption[];
}

export interface PcBuildComponentSearchResult {
  items: PcBuildComponentRow[];
  total: number;
  brands: FacetOption[];
  attributes: AttributeFacet[];
}

export type ComponentSort =
  "createdAt:DESC" | "price:ASC" | "price:DESC" | "name:ASC" | "soldCount:DESC";

export const COMPONENT_SORT_OPTIONS: { value: ComponentSort; label: string }[] = [
  { value: "createdAt:DESC", label: "Mới nhất" },
  { value: "price:ASC", label: "Giá tăng dần" },
  { value: "price:DESC", label: "Giá giảm dần" },
  { value: "soldCount:DESC", label: "Bán chạy" },
  { value: "name:ASC", label: "Tên A → Z" },
];

export interface PcBuildComponentQuery {
  slot: PcBuildSlot;
  search?: string;
  brandIds: string[];
  valueIds: string[];
  inStock: boolean;
  sort: ComponentSort;
  page: number;
  limit: number;
}
