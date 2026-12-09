"use client";

import { formatCurrency, formatNumber } from "@/lib/utils";
import type { DashboardStaffSales } from "@/types/dashboard";

import { DashboardPanel } from "./DashboardPanel";
import { RankBadge } from "./RankBadge";

/**
 * Bảng xếp hạng doanh số theo nhân viên bán. Tự dựng bằng HTML thay cho chart
 * trục-toạ-độ: chỉ có vài nhân viên nên một biểu đồ cột chiều cao cố định toàn
 * khoảng trống. Tổng là con số lớn duy nhất ở đầu khối; mỗi nhân viên một dòng
 * gọn — huy hiệu hạng, tên, số tiền, thanh so với người dẫn đầu.
 */
export function StaffSalesChart({
  staff,
  loading,
  className,
}: {
  staff: DashboardStaffSales[];
  loading?: boolean;
  className?: string;
}) {
  const total = staff.reduce((sum, item) => sum + item.revenue, 0);
  const orderCount = staff.reduce((sum, item) => sum + item.orderCount, 0);
  const max = Math.max(0, ...staff.map((item) => item.revenue));

  return (
    <DashboardPanel
      title="Doanh số theo nhân viên"
      description="Đơn tại quầy đã hoàn tất, theo nhân viên bán"
      loading={loading}
      isEmpty={staff.length === 0}
      emptyText="Chưa có đơn tại quầy nào ghi nhân viên bán"
      className={className}
    >
      {/* Tổng nổi bằng cỡ chữ, không cần nền hay khung riêng */}
      <div className="border-line mb-4 flex items-baseline gap-2 border-b pb-3">
        <span className="text-fg text-2xl leading-8 font-bold tabular-nums">
          {formatCurrency(total)}
        </span>
        <span className="text-muted text-xs">tổng · {formatNumber(orderCount)} đơn</span>
      </div>

      <ol className="flex flex-col gap-3.5">
        {staff.map((item, index) => {
          const share = total > 0 ? Math.round((item.revenue / total) * 100) : 0;
          const width = max > 0 ? Math.max((item.revenue / max) * 100, 2) : 0;

          return (
            <li key={item.staffId ?? item.staffName} className="flex items-center gap-3">
              <RankBadge rank={index + 1} />

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-fg truncate text-sm font-medium" title={item.staffName}>
                    {item.staffName}
                    <span className="text-muted ms-2 text-xs font-normal">
                      {formatNumber(item.orderCount)} đơn
                    </span>
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">
                    <span className="text-fg font-semibold">{formatCurrency(item.revenue)}</span>
                    <span className="text-muted ms-2 inline-block w-8 text-right text-xs">
                      {share}%
                    </span>
                  </span>
                </div>
                <div className="bg-subtle mt-2 h-1.5 overflow-hidden rounded-full" role="presentation">
                  <div className="bg-brand h-full rounded-full" style={{ width: `${width}%` }} />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </DashboardPanel>
  );
}
