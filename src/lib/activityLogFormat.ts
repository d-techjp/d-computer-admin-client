/**
 * Biến dữ liệu thô của nhật ký thành thứ người đọc hiểu: giá trị có nhãn và đơn vị,
 * link tới đối tượng, tiêu đề nhóm theo ngày. Tách khỏi component để bảng và drawer
 * dùng chung một cách hiển thị.
 */
import dayjs from "dayjs";

import routes from "@/config/routes";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { ActivityLog, ActivityValue } from "@/types/activity-log";
import { ADMIN_USER_STATUS_LABEL, PERMISSION_LABEL } from "@/types/admin-user";
import {
  ORDER_SOURCE_LABEL,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/types/order";
import { STATIC_PAGE_STATUS_LABEL } from "@/types/page";
import { POST_STATUS_LABEL } from "@/types/post";
import {
  PRODUCT_CONDITION_LABEL,
  PRODUCT_STATUS_LABEL,
  PRODUCT_TYPE_LABEL,
} from "@/types/product";

const MONEY_FIELDS = new Set([
  "price",
  "compareAtPrice",
  "costPrice",
  "total",
  "discount",
  "assemblyFee",
  "partsTotal",
]);

type LabelMap = Record<string, string>;

/**
 * Cùng một giá trị (`active`, `draft`) mang nghĩa khác nhau theo đối tượng, nên bảng
 * nhãn tra theo cặp đối tượng + trường chứ không gộp chung.
 */
const STATUS_LABELS_BY_RESOURCE: Array<[prefix: string, labels: LabelMap]> = [
  ["order", ORDER_STATUS_LABEL],
  ["product", PRODUCT_STATUS_LABEL],
  ["article", POST_STATUS_LABEL],
  ["page", STATIC_PAGE_STATUS_LABEL],
  ["user", ADMIN_USER_STATUS_LABEL],
];

const VALUE_LABELS_BY_FIELD: Record<string, LabelMap> = {
  paymentStatus: PAYMENT_STATUS_LABEL,
  paymentMethod: PAYMENT_METHOD_LABEL,
  source: ORDER_SOURCE_LABEL,
  condition: PRODUCT_CONDITION_LABEL,
  productType: PRODUCT_TYPE_LABEL,
  permissions: PERMISSION_LABEL,
};

function valueLabels(resource: string, field: string): LabelMap | undefined {
  if (field === "status") {
    return STATUS_LABELS_BY_RESOURCE.find(([prefix]) => resource.startsWith(prefix))?.[1];
  }
  return VALUE_LABELS_BY_FIELD[field];
}

/** Một phần tử của giá trị dạng danh sách (quyền, email…) */
export function formatActivityItem(resource: string, field: string, item: string) {
  return valueLabels(resource, field)?.[item] ?? item;
}

export function formatActivityValue(resource: string, field: string, value: ActivityValue): string {
  if (value === null || value === "") return "—";
  if (Array.isArray(value)) {
    return value.length
      ? value.map((item) => formatActivityItem(resource, field, item)).join(", ")
      : "—";
  }
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (typeof value === "number") {
    return MONEY_FIELDS.has(field) ? formatCurrency(value) : formatNumber(value);
  }
  if (field.endsWith("At") && dayjs(value).isValid()) {
    return dayjs(value).format("HH:mm DD/MM/YYYY");
  }
  return valueLabels(resource, field)?.[value] ?? value;
}

/**
 * Trang admin của đối tượng trong log, nếu có. Thao tác xoá không dẫn link (trang chi
 * tiết của bản ghi đã xoá chỉ báo lỗi); đối tượng không có trang riêng dẫn về trang
 * danh sách quản lý nó.
 */
export function activityResourceHref(log: ActivityLog): string | undefined {
  const { resource, resourceId, ownerId, action } = log;
  const detail = (build: (id: string) => string, id = resourceId) =>
    id && action !== "delete" ? build(id) : undefined;

  if (resource.startsWith("product_variant") || resource === "product_bundle_item") {
    return detail(routes.products.detail, ownerId);
  }
  if (resource.startsWith("product")) return detail(routes.products.detail);
  if (resource.startsWith("order")) return detail(routes.orders.detail);
  if (resource.startsWith("inventory")) return routes.warehouse.index;
  if (resource.startsWith("category")) return routes.products.categories;
  if (resource.startsWith("attribute")) return routes.products.attributes;
  if (resource.startsWith("role") || resource === "permission") return routes.users.roles.index;

  switch (resource) {
    case "article":
      return detail(routes.posts.detail);
    case "page":
      return detail(routes.campaigns.pages.detail);
    case "pc_build":
      return detail(routes.pcBuilds.detail);
    case "brand":
      return routes.products.brands;
    case "carousel":
      return routes.campaigns.carousels;
    case "tiktok_video":
      return routes.campaigns.tiktok;
    case "site_settings":
      return routes.campaigns.siteInfo;
    case "api_key":
      return routes.settings.apiKeys;
    case "notification_settings":
      return routes.settings.notifications;
    case "payment_settings":
      return routes.settings.payments;
    default:
      return undefined;
  }
}

/** Tiêu đề nhóm ngày trong bảng: "Hôm nay", "Hôm qua", còn lại là thứ + ngày */
export function activityDayLabel(isoDate: string) {
  const day = dayjs(isoDate);
  const today = dayjs();
  if (day.isSame(today, "day")) return `Hôm nay · ${day.format("DD/MM/YYYY")}`;
  if (day.isSame(today.subtract(1, "day"), "day")) return `Hôm qua · ${day.format("DD/MM/YYYY")}`;
  const label = day.format("dddd, DD/MM/YYYY");
  return label.charAt(0).toUpperCase() + label.slice(1);
}
