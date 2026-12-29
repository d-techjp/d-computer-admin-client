import {
  defaultDateRange,
  resolvePreset,
  type DateRangePreset,
  type DateRangeSearchValue,
} from "@/components/form/DatePickerPresetRange";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/api/orders";
import { asOptionalEnum } from "@/lib/api/parse";
import { DEFAULT_PAGE_SIZE } from "@/types/common";
import {
  ORDER_SOURCES,
  type OrderSource,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/types/order";

/**
 * Bộ lọc, trang và sắp xếp của danh sách đơn, đọc từ URL và ghi lại lên URL.
 *
 * Trước đây chúng nằm trong `useState`: mở một đơn rồi bấm Back là mất bộ lọc và
 * quay về trang 1. Giờ URL là nguồn sự thật, nên Back, F5 và gửi link cho nhau đều
 * giữ nguyên danh sách đang xem.
 */

export interface OrderFilters {
  keyword: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  source?: OrderSource;
  dateRange: DateRangeSearchValue;
}

export interface OrderSort {
  sortBy: string;
  sortOrder: "ASC" | "DESC";
}

export interface OrderListQuery {
  filters: OrderFilters;
  sort: OrderSort;
  page: number;
  pageSize: number;
}

export const DEFAULT_SORT: OrderSort = { sortBy: "createdAt", sortOrder: "DESC" };

/** Cột bảng cho phép sắp xếp; giá trị khác trên URL bị bỏ qua, không gửi xuống backend */
const SORTABLE_FIELDS = ["createdAt", "total"] as const;
/** Khoảng ngày khi URL không nói gì */
const DEFAULT_DATE_PRESET: DateRangePreset = "last30";
const DATE_PRESETS: readonly DateRangePreset[] = [
  "all",
  "today",
  "yesterday",
  "last7",
  "last30",
  "thisMonth",
  "lastMonth",
  "custom",
];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PAGE_SIZE = 100;

/** Hàm chứ không phải hằng: khoảng ngày mặc định phải tính theo hôm nay lúc dùng */
export const initialOrderFilters = (): OrderFilters => ({
  keyword: "",
  dateRange: defaultDateRange(),
});

const isoDate = (value: string | null) => (value && ISO_DATE.test(value) ? value : undefined);

function positiveInt(value: string | null, fallback: number, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

/**
 * Preset (hôm nay, 7 ngày qua…) được tính lại theo hôm nay mỗi lần đọc, nên link
 * "đơn hôm nay" lưu từ hôm qua vẫn ra đơn của hôm nay. Chỉ `custom` mới mang ngày cụ thể.
 */
function dateRangeFrom(params: URLSearchParams): DateRangeSearchValue {
  const preset = asOptionalEnum(params.get("date"), DATE_PRESETS) ?? DEFAULT_DATE_PRESET;
  if (preset !== "custom") return resolvePreset(preset);
  return { preset, from: isoDate(params.get("from")), to: isoDate(params.get("to")) };
}

/** Giá trị lạ trên URL (sửa tay, link cũ) bị bỏ qua thay vì gửi xuống backend thành lỗi 400 */
export function orderListQueryFromSearchParams(params: URLSearchParams): OrderListQuery {
  const sortBy = asOptionalEnum(params.get("sort"), SORTABLE_FIELDS);

  return {
    filters: {
      keyword: params.get("q") ?? "",
      status: asOptionalEnum(params.get("status"), ORDER_STATUSES),
      paymentStatus: asOptionalEnum(params.get("pay"), PAYMENT_STATUSES),
      paymentMethod: asOptionalEnum(params.get("method"), PAYMENT_METHODS),
      source: asOptionalEnum(params.get("source"), ORDER_SOURCES),
      dateRange: dateRangeFrom(params),
    },
    sort: sortBy
      ? { sortBy, sortOrder: params.get("order") === "asc" ? "ASC" : "DESC" }
      : DEFAULT_SORT,
    page: positiveInt(params.get("page"), 1),
    pageSize: positiveInt(params.get("pageSize"), DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
  };
}

/** Chiều ngược lại. Giá trị bằng mặc định thì bỏ (`undefined`) để URL gọn */
export function searchParamsFromOrderListQuery({
  filters,
  sort,
  page,
  pageSize,
}: OrderListQuery): Record<string, string | undefined> {
  const { preset, from, to } = filters.dateRange;
  const custom = preset === "custom";
  const defaultSort =
    sort.sortBy === DEFAULT_SORT.sortBy && sort.sortOrder === DEFAULT_SORT.sortOrder;

  return {
    q: filters.keyword.trim() || undefined,
    status: filters.status,
    pay: filters.paymentStatus,
    method: filters.paymentMethod,
    source: filters.source,
    date: preset === DEFAULT_DATE_PRESET ? undefined : preset,
    from: custom ? from : undefined,
    to: custom ? to : undefined,
    sort: defaultSort ? undefined : sort.sortBy,
    order: defaultSort ? undefined : sort.sortOrder.toLowerCase(),
    page: page > 1 ? String(page) : undefined,
    pageSize: pageSize !== DEFAULT_PAGE_SIZE ? String(pageSize) : undefined,
  };
}
