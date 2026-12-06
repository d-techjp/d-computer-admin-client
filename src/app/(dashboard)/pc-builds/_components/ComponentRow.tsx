"use client";

import Image from "next/image";
import { Button, Tag } from "antd";
import { Check, ChevronRight, ImageOff } from "lucide-react";

import { formatCurrency, formatNumber } from "@/lib/utils";
import type { PcBuildComponentRow } from "@/types/pcBuild";

function StockText({ row }: { row: PcBuildComponentRow }) {
  if (!row.trackInventory)
    return <span className="text-success">Không theo dõi kho</span>;
  if (row.stock > 0) {
    return (
      <span className="text-success">Còn hàng ({formatNumber(row.stock)})</span>
    );
  }
  return <span className="text-danger">Hết hàng</span>;
}

/** Một biến thể trong màn chọn linh kiện: ảnh, tên, SKU, bảo hành, kho, giá, nút thêm */
export function ComponentRow({
  row,
  picked,
  onPick,
}: {
  row: PcBuildComponentRow;
  /** Đã có trong cấu hình — muốn thêm nữa thì tăng số lượng ở bảng */
  picked: boolean;
  onPick: () => void;
}) {
  const name = row.variantName
    ? `${row.productName} — ${row.variantName}`
    : row.productName;

  return (
    <div className="border-line flex gap-4 border-b py-4 last:border-b-0">
      <div className="bg-subtle relative h-20 w-20 shrink-0 overflow-hidden rounded">
        {row.thumbnail ? (
          <Image
            src={row.thumbnail}
            alt={name}
            fill
            unoptimized
            sizes="80px"
            className="object-contain"
          />
        ) : (
          <div className="text-muted flex h-full items-center justify-center">
            <ImageOff size={20} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5 text-sm">
        <div className="text-fg text-base font-semibold">
          {name}
          {!row.sellable && (
            <Tag className="ml-2" color="warning" bordered={false}>
              Chưa bán
            </Tag>
          )}
        </div>
        <div>
          Mã SP: <span className="font-medium">{row.sku}</span>
          {row.brandName && (
            <span className="text-muted"> · {row.brandName}</span>
          )}
        </div>
        <div>
          Bảo hành:{" "}
          <span className="font-medium">
            {row.warrantyMonths !== undefined
              ? `${row.warrantyMonths} tháng`
              : "—"}
          </span>
        </div>
        <div>
          Kho hàng: <StockText row={row} />
        </div>
        <div className="text-danger text-lg font-bold">
          {formatCurrency(row.price)}
        </div>
      </div>

      <div className="shrink-0">
        {picked ? (
          <Button disabled icon={<Check size={16} />}>
            Đã chọn
          </Button>
        ) : (
          <Button type="primary" onClick={onPick}>
            Thêm vào cấu hình <ChevronRight size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}
