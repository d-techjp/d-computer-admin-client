"use client";

import { formatCurrency, formatNumber } from "@/lib/utils";
import type { DashboardSourceSlice } from "@/types/dashboard";
import { ORDER_SOURCE_LABEL } from "@/types/order";

import { DashboardPanel } from "./DashboardPanel";

/**
 * Số đơn theo nguồn (DT-7) — trả lời "khách đến từ đâu nhiều nhất". Một chuỗi số
 * nên chỉ một màu (brand), xếp giảm dần; độ dài thanh là SỐ ĐƠN. Doanh thu là
 * thước đo khác thang nên chỉ đi kèm dạng chữ, không vẽ trục thứ hai.
 *
 * Backend trả đủ mọi nguồn: nguồn 0 đơn vẫn hiện ở cuối, cũng là một thông tin.
 */
export function OrderSourceChart({
  sources,
  loading,
  className,
}: {
  sources: DashboardSourceSlice[];
  loading?: boolean;
  className?: string;
}) {
  const total = sources.reduce((sum, item) => sum + item.orderCount, 0);
  const max = Math.max(0, ...sources.map((item) => item.orderCount));
  // Sort ổn định: bằng số đơn thì giữ thứ tự cố định của backend
  const ranked = [...sources].sort((a, b) => b.orderCount - a.orderCount);

  return (
    <DashboardPanel
      title="Đơn hàng theo nguồn"
      description="Số đơn trừ đơn huỷ / hoàn tiền; doanh thu chỉ tính đơn hoàn tất"
      loading={loading}
      isEmpty={total === 0}
      emptyText="Chưa có đơn nào trong khoảng này"
      className={className}
    >
      <div className="border-line mb-4 flex items-baseline gap-2 border-b pb-3">
        <span className="text-fg text-2xl leading-8 font-bold tabular-nums">
          {formatNumber(total)}
        </span>
        <span className="text-muted text-xs">
          đơn từ {sources.length} nguồn
        </span>
      </div>

      <ol className="flex flex-col gap-3.5">
        {ranked.map((item) => {
          const label = ORDER_SOURCE_LABEL[item.source];
          const share =
            total > 0 ? Math.round((item.orderCount / total) * 100) : 0;
          const width =
            max > 0 && item.orderCount > 0
              ? Math.max((item.orderCount / max) * 100, 2)
              : 0;

          return (
            <li
              key={item.source}
              className="flex flex-col"
              title={`${label}: ${formatNumber(item.orderCount)} đơn (${share}%) · doanh thu ${formatCurrency(item.revenue)}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-fg truncate text-sm font-medium">
                  {label}
                  <span className="text-muted ms-2 text-xs font-normal">
                    {formatCurrency(item.revenue)}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">
                  <span className="text-fg font-semibold">
                    {formatNumber(item.orderCount)} đơn
                  </span>
                  <span className="text-muted ms-2 inline-block w-8 text-right text-xs">
                    {share}%
                  </span>
                </span>
              </div>
              <div
                className="bg-subtle mt-2 h-1.5 overflow-hidden rounded-full"
                role="presentation"
              >
                <div
                  className="bg-brand h-full rounded-full"
                  style={{ width: `${width}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </DashboardPanel>
  );
}
