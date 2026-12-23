"use client";

import { Tag } from "antd";
import { Store } from "lucide-react";

import {
  ORDER_CHANNEL_LABEL,
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  type OrderStatus,
  type PaymentStatus,
  needsRefund,
  type Order,
} from "@/types/order";
import {
  PRODUCT_STATUS_LABEL,
  PRODUCT_TYPE_LABEL,
  type ProductCondition,
  type ProductStatus,
  type ProductType,
} from "@/types/product";
import { POST_STATUS_LABEL, type PostStatus } from "@/types/post";
import {
  CUSTOMER_STATUS_LABEL,
  CUSTOMER_TIER_LABEL,
  type CustomerStatus,
  type CustomerTier,
} from "@/types/customer";
import {
  ADMIN_USER_STATUS_LABEL,
  type AdminUserStatus,
} from "@/types/admin-user";
import { STOCK_LEVEL_LABEL, type StockLevel } from "@/types/warehouse";
import { API_KEY_STATUS_LABEL, type ApiKeyStatus } from "@/types/apiKey";

/**
 * Nhãn trạng thái dùng chung cho mọi bảng. Màu đi kèm chữ (không bao giờ chỉ
 * có màu), nên người dùng khó phân biệt màu vẫn đọc được trạng thái.
 */

const ORDER_COLOR: Record<OrderStatus, string> = {
  awaiting_payment: "default",
  pending: "gold",
  confirmed: "blue",
  processing: "cyan",
  shipping: "orange",
  completed: "green",
  cancelled: "red",
  refunded: "purple",
};

const PAYMENT_COLOR: Record<PaymentStatus, string> = {
  unpaid: "gold",
  paid: "green",
  refunded: "purple",
  failed: "red",
};

const PRODUCT_COLOR: Record<ProductStatus, string> = {
  active: "green",
  draft: "default",
  out_of_stock: "red",
  archived: "purple",
};

/**
 * `standard` cố tình không có tag: hàng hoá thường chiếm đa số nên gắn chip
 * cho mọi dòng chỉ làm nhiễu — chỉ combo và dịch vụ mới cần đánh dấu.
 */
const PRODUCT_TYPE_COLOR: Record<Exclude<ProductType, "standard">, string> = {
  bundle: "geekblue",
  service: "cyan",
};

const POST_COLOR: Record<PostStatus, string> = {
  published: "green",
  draft: "default",
  archived: "purple",
};

const CUSTOMER_COLOR: Record<CustomerStatus, string> = {
  active: "green",
  inactive: "default",
  banned: "red",
};

const TIER_COLOR: Record<CustomerTier, string> = {
  normal: "default",
  silver: "blue",
  gold: "gold",
  diamond: "purple",
};

const ADMIN_COLOR: Record<AdminUserStatus, string> = {
  active: "green",
  inactive: "default",
  banned: "red",
};

const STOCK_COLOR: Record<StockLevel, string> = {
  in_stock: "green",
  low_stock: "gold",
  out_of_stock: "red",
};

const API_KEY_COLOR: Record<ApiKeyStatus, string> = {
  active: "green",
  revoked: "red",
  expired: "default",
};

/**
 * Viên thuốc không viền, nền nhạt cùng tông chữ, chấm tròn đầu dòng báo "đây là
 * trạng thái". Thay cho Tag mặc định của antd (khung chữ nhật có viền) vốn nặng
 * nề khi lặp lại ở mọi dòng của bảng.
 */
function StatusPill({
  color,
  dot = true,
  children,
}: {
  color: string;
  dot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tag
      color={color}
      bordered={false}
      className="!inline-flex !items-center !gap-1.5 !rounded-full !px-2.5 !py-0.5 !text-xs !leading-5 !font-medium"
    >
      {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </Tag>
  );
}

export const OrderStatusTag = ({ status }: { status: OrderStatus }) => (
  <StatusPill color={ORDER_COLOR[status]}>{ORDER_STATUS_LABEL[status]}</StatusPill>
);

export const PaymentStatusTag = ({ status }: { status: PaymentStatus }) => (
  <StatusPill color={PAYMENT_COLOR[status]}>{PAYMENT_STATUS_LABEL[status]}</StatusPill>
);

/** Trạng thái thanh toán của một đơn; đơn đã thu tiền mà bị huỷ thì nhắc "Cần hoàn tiền" */
export const OrderPaymentTag = ({ order }: { order: Pick<Order, "status" | "paymentStatus"> }) =>
  needsRefund(order) ? (
    <StatusPill color="red">Cần hoàn tiền</StatusPill>
  ) : (
    <PaymentStatusTag status={order.paymentStatus} />
  );

export const ProductStatusTag = ({ status }: { status: ProductStatus }) => (
  <StatusPill color={PRODUCT_COLOR[status]}>{PRODUCT_STATUS_LABEL[status]}</StatusPill>
);

export const ProductTypeTag = ({ type }: { type: ProductType }) =>
  type === "standard" ? null : (
    <StatusPill color={PRODUCT_TYPE_COLOR[type]} dot={false}>{PRODUCT_TYPE_LABEL[type]}</StatusPill>
  );

/** Chỉ hàng cũ mới có nhãn — hàng mới là mặc định, hiện nhãn cho mọi dòng chỉ thêm nhiễu */
export const ProductConditionTag = ({ condition }: { condition: ProductCondition }) =>
  condition === "used" ? (
    <StatusPill color="orange" dot={false}>Cũ</StatusPill>
  ) : null;

export const PostStatusTag = ({ status }: { status: PostStatus }) => (
  <StatusPill color={POST_COLOR[status]}>{POST_STATUS_LABEL[status]}</StatusPill>
);

export const CustomerStatusTag = ({ status }: { status: CustomerStatus }) => (
  <StatusPill color={CUSTOMER_COLOR[status]}>{CUSTOMER_STATUS_LABEL[status]}</StatusPill>
);

export const CustomerTierTag = ({ tier }: { tier: CustomerTier }) => (
  <StatusPill color={TIER_COLOR[tier]} dot={false}>{CUSTOMER_TIER_LABEL[tier]}</StatusPill>
);

export const AdminStatusTag = ({ status }: { status: AdminUserStatus }) => (
  <StatusPill color={ADMIN_COLOR[status]}>{ADMIN_USER_STATUS_LABEL[status]}</StatusPill>
);

export const StockLevelTag = ({ level }: { level: StockLevel }) => (
  <StatusPill color={STOCK_COLOR[level]}>{STOCK_LEVEL_LABEL[level]}</StatusPill>
);

export const ApiKeyStatusTag = ({ status }: { status: ApiKeyStatus }) => (
  <StatusPill color={API_KEY_COLOR[status]}>{API_KEY_STATUS_LABEL[status]}</StatusPill>
);

/**
 * Đánh dấu đơn bán tại quầy. Kênh bán không phải trạng thái nên không dùng màu
 * trạng thái (tím trùng "đã hoàn tiền"): biểu tượng cửa hàng + tông brand nhạt,
 * cùng ngôn ngữ với ô kênh bán ở khối "Đơn hàng gần đây". Đơn online chiếm đa
 * số nên không gắn gì.
 */
export const InStoreChannelTag = () => (
  <span className="bg-brand-soft text-brand inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-5 font-medium whitespace-nowrap">
    <Store size={12} aria-hidden />
    {ORDER_CHANNEL_LABEL.in_store}
  </span>
);
