"use client";

import Link from "next/link";
import dayjs from "dayjs";
import { Globe, Store } from "lucide-react";

import { OrderStatusTag } from "@/components/common/StatusTag";
import routes from "@/config/routes";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import { ORDER_CHANNEL_LABEL, type Order } from "@/types/order";

import { DashboardPanel } from "./DashboardPanel";

/** Hôm nay chỉ cần giờ; ngày khác mới kèm ngày — đỡ lặp "09/12" ở mọi dòng */
function orderTime(createdAt: string) {
  const time = dayjs(createdAt);
  return time.isSame(dayjs(), "day") ? `Hôm nay ${time.format("HH:mm")}` : time.format("HH:mm DD/MM");
}

/**
 * Mỗi đơn một dòng đọc từ trái sang: kênh bán (biểu tượng) -> ai mua -> mã đơn,
 * số món, thời gian -> bao nhiêu tiền và đang ở trạng thái nào. Tên khách đứng
 * đầu vì nhân viên nhận ra đơn theo khách nhanh hơn theo mã.
 */
export function RecentOrdersPanel({
  orders,
  limit,
  loading,
  className,
}: {
  orders: Order[];
  limit: number;
  loading?: boolean;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Đơn hàng gần đây"
      description={`${limit} đơn mới nhất trên toàn hệ thống`}
      extra={
        <Link href={routes.orders.index} className="text-brand text-xs font-medium">
          Xem tất cả →
        </Link>
      }
      loading={loading}
      isEmpty={orders.length === 0}
      emptyText="Chưa có đơn hàng nào"
      skeletonRows={limit}
      className={className}
    >
      <ul className="flex flex-col gap-1">
        {orders.map((order) => {
          const inStore = order.channel === "in_store";
          const ChannelIcon = inStore ? Store : Globe;
          // Dòng con của combo không phải món khách chọn mua
          const itemCount = order.items
            .filter((item) => !item.parentItemId)
            .reduce((sum, item) => sum + item.quantity, 0);

          return (
            <li key={order.id}>
              <Link
                href={routes.orders.detail(order.id)}
                className="hover:bg-row-hover -mx-2 flex items-center gap-3 rounded-lg px-2 py-2"
              >
                <span
                  title={ORDER_CHANNEL_LABEL[order.channel]}
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-lg",
                    inStore ? "bg-brand-soft text-brand" : "bg-subtle text-content",
                  )}
                >
                  <ChannelIcon size={18} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-fg truncate text-sm font-medium">
                    {order.customerName || "Khách vãng lai"}
                  </p>
                  <p className="text-muted mt-0.5 truncate text-xs">
                    <span className="text-brand font-medium">{order.code}</span>
                    {itemCount > 0 && ` · ${formatNumber(itemCount)} món`}
                    {` · ${orderTime(order.createdAt)}`}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-fg text-sm font-bold tabular-nums">
                    {formatCurrency(order.total)}
                  </span>
                  <span className="[&_.ant-tag]:me-0">
                    <OrderStatusTag status={order.status} />
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </DashboardPanel>
  );
}
