import type { OrderSource, OrderStatus } from "./order";

/** Một chỉ số kèm so sánh với kỳ liền trước cùng độ dài */
export interface DashboardMetric {
  value: number;
  previousValue: number;
  /** % thay đổi so với kỳ trước */
  trend: number;
}

export interface DashboardSummary {
  revenue: DashboardMetric;
  orderCount: DashboardMetric;
  newCustomerCount: DashboardMetric;
  averageOrderValue: number;
  /** Số biến thể sắp hết hàng ở thời điểm hiện tại — không theo khoảng thời gian */
  lowStockCount: number;
}

export interface DashboardRevenuePoint {
  /** `YYYY-MM-DD` theo múi giờ cửa hàng do backend quyết định */
  date: string;
  revenue: number;
  orderCount: number;
}

export interface DashboardStatusSlice {
  status: OrderStatus;
  count: number;
}

export interface DashboardTopProduct {
  /** null khi sản phẩm gốc đã bị xoá — tên vẫn còn do order_items lưu snapshot */
  productId: string | null;
  productName: string;
  /** Ảnh chụp lúc bán — còn cả khi sản phẩm gốc đã xoá */
  thumbnail?: string;
  revenue: number;
  quantity: number;
}

export interface DashboardStaffSales {
  /** null khi tài khoản nhân viên đã bị xoá — tên vẫn còn do đơn chụp lại */
  staffId: string | null;
  staffName: string;
  revenue: number;
  orderCount: number;
}

export interface DashboardSourceSlice {
  source: OrderSource;
  /** Mọi đơn trong khoảng trừ đơn huỷ / hoàn tiền */
  orderCount: number;
  /** Chỉ đơn đã hoàn tất */
  revenue: number;
}

export interface DashboardOverview {
  from: string;
  to: string;
  timeZone: string;
  summary: DashboardSummary;
  /** Liên tục theo ngày: ngày không có đơn vẫn có mặt với giá trị 0 */
  revenueByDay: DashboardRevenuePoint[];
  /** Đếm TẤT CẢ đơn trong khoảng theo trạng thái, kể cả đã huỷ */
  statusBreakdown: DashboardStatusSlice[];
  topProducts: DashboardTopProduct[];
  /** Doanh số theo nhân viên bán (đơn tại quầy đã hoàn tất), giảm dần */
  staffSales: DashboardStaffSales[];
  /** Đủ mọi nguồn theo thứ tự cố định, nguồn không có đơn = 0 */
  sourceBreakdown: DashboardSourceSlice[];
}
