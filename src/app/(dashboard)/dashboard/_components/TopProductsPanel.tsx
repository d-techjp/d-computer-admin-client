"use client";

import Link from "next/link";

import { PosThumbnail } from "@/components/pos/PosThumbnail";
import routes from "@/config/routes";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import type { DashboardTopProduct } from "@/types/dashboard";

import { DashboardPanel } from "./DashboardPanel";
import { RankBadge } from "./RankBadge";

// `!` vì reset của antd tô mọi thẻ <a> màu brand — tên sản phẩm là nội dung, không phải link nổi
const NAME_CLASS = "!text-fg block truncate text-sm font-medium";

/**
 * Mỗi sản phẩm một dòng: huy hiệu hạng, ảnh để nhận ra ngay, tên cắt gọn
 * một dòng (đủ tên xem ở tooltip), doanh thu ngay dưới tên. Số lượng đã bán nằm
 * trong ô riêng bên phải — con số người xem tìm đầu tiên.
 */
export function TopProductsPanel({
  products,
  loading,
  className,
}: {
  products: DashboardTopProduct[];
  loading?: boolean;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Sản phẩm bán chạy"
      description="Xếp theo doanh thu trong khoảng thời gian đã chọn"
      loading={loading}
      isEmpty={products.length === 0}
      className={className}
    >
      <ol className="flex flex-col gap-1">
        {products.map((product, index) => (
          <li
            key={product.productId ?? `${product.productName}-${index}`}
            className="hover:bg-row-hover -mx-2 flex items-center gap-3 rounded-lg px-2 py-2"
          >
            <RankBadge rank={index + 1} />
            <PosThumbnail
              src={product.thumbnail}
              alt={product.productName}
              px={48}
              className="rounded-lg"
            />

            <div className="min-w-0 flex-1">
              {product.productId ? (
                <Link
                  href={routes.products.detail(product.productId)}
                  title={product.productName}
                  className={cn(NAME_CLASS, "hover:!text-brand")}
                >
                  {product.productName}
                </Link>
              ) : (
                <span title={`${product.productName} (đã xoá)`} className={NAME_CLASS}>
                  {product.productName}
                </span>
              )}
              <p className="text-muted mt-0.5 text-xs tabular-nums">
                Doanh thu{" "}
                <span className="text-content font-medium">{formatCurrency(product.revenue)}</span>
              </p>
            </div>

            <div className="bg-subtle flex min-w-16 shrink-0 flex-col items-center rounded-lg px-3 py-1.5">
              <span className="text-fg text-lg leading-6 font-bold tabular-nums">
                {formatNumber(product.quantity)}
              </span>
              <span className="text-muted text-[11px] leading-4">đã bán</span>
            </div>
          </li>
        ))}
      </ol>
    </DashboardPanel>
  );
}
