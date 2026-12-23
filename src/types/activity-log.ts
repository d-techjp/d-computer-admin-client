/**
 * Nhật ký hoạt động — nhóm `Admin - Activity Logs` trong `openapi/openapi.yaml`.
 *
 * `action` và `resource` trong contract là **chuỗi tự do** (`type: string`,
 * chỉ có `example`), không phải enum: backend thêm module mới là log có giá trị
 * mới ngay mà không cần deploy lại admin. Vì vậy FE giữ chúng ở kiểu `string`
 * và chỉ dùng bảng nhãn để hiển thị đẹp những giá trị đã biết —
 * `activityActionLabel` / `activityResourceLabel` rơi về chính chuỗi gốc khi
 * gặp giá trị lạ, thay vì hiện ô trống.
 */

export type ActivityStatus = "success" | "failed";

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  success: "Thành công",
  failed: "Thất bại",
};

/** Các `action` backend đang ghi — dùng cho nhãn, màu và gợi ý trong ô lọc */
export const ACTIVITY_ACTION_LABEL: Record<string, string> = {
  register: "Đăng ký tài khoản",
  login: "Đăng nhập",
  login_failed: "Đăng nhập thất bại",
  logout: "Đăng xuất",
  logout_all: "Đăng xuất mọi thiết bị",
  change_password: "Đổi mật khẩu",
  create: "Tạo mới",
  update: "Cập nhật",
  delete: "Xoá",
  restore: "Khôi phục",
  order_placed: "Đặt hàng",
  order_status_changed: "Đổi trạng thái đơn hàng",
  order_cancelled: "Huỷ đơn hàng",
  publish: "Xuất bản",
  unpublish: "Gỡ xuất bản",
  adjust_stock: "Điều chỉnh tồn kho",
  import: "Nhập kho",
  export: "Xuất kho",
  reorder: "Sắp xếp lại",
  assign_role: "Gán vai trò",
  assign_permissions: "Gán quyền",
  status_change: "Đổi trạng thái",
};

/** Các `resource` backend đang ghi — tương ứng từng nhóm endpoint admin */
export const ACTIVITY_RESOURCE_LABEL: Record<string, string> = {
  auth: "Xác thực",
  user: "Người dùng",
  user_role: "Vai trò người dùng",
  role: "Vai trò",
  role_permissions: "Quyền của vai trò",
  permission: "Phân quyền",
  product: "Sản phẩm",
  product_variant: "Biến thể",
  product_variant_stock: "Tồn kho biến thể",
  product_bundle_item: "Thành phần combo",
  product_description: "Mô tả sản phẩm",
  product_option: "Tuỳ chọn sản phẩm",
  category: "Danh mục",
  brand: "Thương hiệu",
  article: "Bài viết",
  order: "Đơn hàng",
  order_payment: "Thanh toán đơn hàng",
  carousel: "Carousel",
  tiktok_video: "Video TikTok",
  site_settings: "Thông tin cửa hàng",
  inventory_import: "Nhập kho",
  inventory_export: "Xuất kho",
  upload: "Tệp tải lên",
  api_key: "API key",
  order_source: "Nguồn đơn hàng",
  product_attributes: "Thuộc tính sản phẩm",
  attribute: "Thuộc tính lọc",
  attribute_value: "Giá trị thuộc tính",
  category_refinements: "Bộ lọc của danh mục",
  page: "Trang tĩnh",
  pc_build: "Cấu hình Build PC",
  notification_settings: "Cài đặt thông báo",
  payment_settings: "Cài đặt thanh toán",
};

/** Nhãn các trường backend theo dõi (`changes[].field`) và các khoá hay gặp trong body */
export const ACTIVITY_FIELD_LABEL: Record<string, string> = {
  name: "Tên",
  title: "Tiêu đề",
  slug: "Đường dẫn (slug)",
  sku: "SKU",
  barcode: "Mã vạch",
  price: "Giá bán",
  compareAtPrice: "Giá gốc",
  costPrice: "Giá vốn",
  stock: "Tồn kho",
  lowStockThreshold: "Ngưỡng báo sắp hết",
  isActive: "Đang bật",
  isDefault: "Phiên bản mặc định",
  trackInventory: "Quản lý tồn kho",
  status: "Trạng thái",
  paymentStatus: "Thanh toán",
  paymentMethod: "Hình thức thanh toán",
  source: "Nguồn đơn",
  total: "Tổng tiền",
  discount: "Giảm giá",
  productType: "Loại sản phẩm",
  condition: "Tình trạng",
  isFeatured: "Nổi bật",
  isPriceOnRequest: "取り寄せ品",
  warrantyMonths: "Bảo hành (tháng)",
  restockLeadMinMonths: "Thời gian có hàng tối thiểu (tháng)",
  restockLeadMaxMonths: "Thời gian có hàng tối đa (tháng)",
  category: "Danh mục",
  categoryId: "Danh mục",
  brand: "Thương hiệu",
  brandId: "Thương hiệu",
  parent: "Danh mục cha",
  parentId: "Danh mục cha",
  shortDescription: "Mô tả ngắn",
  description: "Mô tả",
  excerpt: "Tóm tắt",
  skuCode: "Mã SKU",
  website: "Website",
  country: "Quốc gia",
  sortOrder: "Thứ tự",
  position: "Thứ tự",
  fullName: "Họ tên",
  username: "Tên đăng nhập",
  email: "Email",
  phone: "Số điện thoại",
  role: "Vai trò",
  roleId: "Vai trò",
  permissions: "Quyền",
  permissionIds: "Quyền",
  module: "Nhóm quyền",
  code: "Mã",
  value: "Giá trị",
  allowMultiple: "Cho chọn nhiều",
  subtitle: "Phụ đề",
  filterQuery: "Bộ lọc sản phẩm",
  itemLimit: "Số sản phẩm hiển thị",
  videoUrl: "Link video",
  scopes: "Phạm vi",
  expiresAt: "Hết hạn",
  revokedAt: "Thu hồi lúc",
  customerName: "Tên khách",
  customerPhone: "SĐT khách",
  assemblyFee: "Phí lắp ráp",
  partsTotal: "Tiền linh kiện",
  note: "Ghi chú",
  companyName: "Tên công ty",
  hotline: "Hotline",
  address: "Địa chỉ",
  supportEmail: "Email hỗ trợ",
  invoiceRegistrationNumber: "Số đăng ký hoá đơn",
  orderNotifyEmails: "Email nhận thông báo đơn hàng",
  contactNotifyEmails: "Email nhận liên hệ",
  codEnabled: "Thanh toán khi nhận hàng",
  cardEnabled: "Thẻ tín dụng",
  cardInstallmentsEnabled: "Trả góp bằng thẻ",
  paypayEnabled: "PayPay",
  alipayEnabled: "Alipay",
  quantity: "Số lượng",
  delta: "Số lượng điều chỉnh",
  reason: "Lý do",
  items: "Sản phẩm",
  variantId: "Phiên bản",
};

/** Giá trị thô backend ghi cho một trường — định dạng ở `lib/activityLogFormat` */
export type ActivityValue = string | number | boolean | null | string[];

/** Một trường đã đổi (`changes` của log) */
export interface ActivityChange {
  field: string;
  /** Phần tử con mang trường này (SKU của biến thể khi sửa nhiều biến thể một lượt) */
  target?: string;
  before: ActivityValue;
  after: ActivityValue;
}

export interface ActivityLog {
  id: string;
  /** Người thực hiện; vắng mặt với thao tác do hệ thống tự chạy */
  userId?: string;
  userName: string;
  userEmail?: string;
  userRole?: string;
  action: string;
  resource: string;
  /** Id bản ghi bị tác động — dùng để lọc "mọi thao tác trên sản phẩm X" */
  resourceId?: string;
  /** Tên đối tượng chụp lúc ghi log (tên sản phẩm, mã đơn…); log cũ có thể không có */
  resourceName?: string;
  /** Id đối tượng cha có trang riêng (biến thể → sản phẩm), để dẫn link */
  ownerId?: string;
  status: ActivityStatus;
  description?: string;
  /** Lý do thất bại, chỉ có khi `status = failed` */
  errorMessage?: string;
  ipAddress?: string;
  userAgent?: string;
  changes: ActivityChange[];
  /** Phần dữ liệu kèm theo còn lại — hiển thị nguyên dạng JSON ở drawer chi tiết */
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export function activityActionLabel(action: string) {
  return ACTIVITY_ACTION_LABEL[action] ?? action;
}

export function activityFieldLabel(field: string) {
  return ACTIVITY_FIELD_LABEL[field] ?? field;
}

export function activityResourceLabel(resource: string) {
  return ACTIVITY_RESOURCE_LABEL[resource] ?? resource;
}
