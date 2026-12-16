"use client";

import { Badge, Empty, Input, Spin, type InputRef } from "antd";
import { Plus, ScanLine } from "lucide-react";

import { cn, formatCurrency } from "@/lib/utils";

import { isSoldOut, lineName, type SellableVariant } from "./posTypes";
import { PosThumbnail } from "@/components/pos/PosThumbnail";

interface ProductPanelProps {
  keyword: string;
  onKeywordChange: (value: string) => void;
  /** Bắt phím của ô tìm để nhận biết máy quét (xem `useScanInput`) */
  onSearchKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  searchRef: React.Ref<InputRef>;
  results: SellableVariant[];
  searching: boolean;
  quantityById: Map<string, number>;
  onAdd: (variant: SellableVariant) => void;
}

/** Cột trái: ô tìm/quét luôn ở trên cùng, danh sách cuộn bên dưới. */
export function ProductPanel({
  keyword,
  onKeywordChange,
  onSearchKeyDown,
  searchRef,
  results,
  searching,
  quantityById,
  onAdd,
}: ProductPanelProps) {
  return (
    <div className="bg-card border-line shadow-card flex min-h-0 flex-col overflow-hidden rounded-lg border">
      <div className="border-line shrink-0 border-b p-3">
        <Input
          ref={searchRef}
          autoFocus
          allowClear
          size="large"
          prefix={<ScanLine size={18} className="text-muted mr-1" />}
          placeholder="Quét mã vạch, hoặc gõ tên / SKU sản phẩm"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          onKeyDown={onSearchKeyDown}
        />
      </div>

      <Spin
        spinning={searching}
        wrapperClassName="flex min-h-0 flex-1 flex-col [&>.ant-spin-container]:min-h-0 [&>.ant-spin-container]:flex-1"
      >
        {results.length === 0 && !searching ? (
          <Empty className="py-12" description="Không có sản phẩm phù hợp" />
        ) : (
          <div className="divide-line flex h-full max-h-[70vh] flex-col divide-y overflow-y-auto xl:max-h-none">
            {results.map((variant) => (
              <ProductRow
                key={variant.variantId}
                variant={variant}
                inCart={quantityById.get(variant.variantId) ?? 0}
                onAdd={() => onAdd(variant)}
              />
            ))}
          </div>
        )}
      </Spin>
    </div>
  );
}

function StockLabel({ variant }: { variant: SellableVariant }) {
  if (!variant.trackInventory) return null;
  if (isSoldOut(variant)) return <span className="text-danger">Hết hàng</span>;
  return (
    <span className={variant.stock <= 5 ? "text-warning" : undefined}>
      Còn {variant.stock}
    </span>
  );
}

/** Một dòng trong danh sách sản phẩm — bấm cả dòng để thêm vào đơn. */
function ProductRow({
  variant,
  inCart,
  onAdd,
}: {
  variant: SellableVariant;
  inCart: number;
  onAdd: () => void;
}) {
  const soldOut = isSoldOut(variant);

  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={onAdd}
      className={cn(
        "group flex w-full shrink-0 items-center gap-3 px-4 py-2.5 text-left transition",
        soldOut
          ? "cursor-not-allowed opacity-50"
          : "hover:bg-row-hover cursor-pointer",
        inCart > 0 && "bg-brand-soft/40",
      )}
    >
      <Badge
        count={inCart}
        color="var(--color-brand)"
        size="small"
        offset={[-4, 4]}
      >
        <PosThumbnail src={variant.thumbnail} alt={lineName(variant)} px={48} />
      </Badge>

      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{variant.productName}</div>
        <div className="text-description flex gap-1.5 truncate text-xs">
          {variant.variantName && <span>{variant.variantName}</span>}
          {variant.variantName && <span>·</span>}
          <span>{variant.sku}</span>
          {variant.trackInventory && <span>·</span>}
          <StockLabel variant={variant} />
        </div>
      </div>

      <div className="shrink-0 text-right font-semibold">
        {formatCurrency(variant.price)}
      </div>

      {!soldOut && (
        <span
          className="border-brand text-brand group-hover:bg-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition group-hover:text-white"
          aria-hidden
        >
          <Plus size={16} />
        </span>
      )}
      {soldOut && <span className="w-8 shrink-0" />}
    </button>
  );
}
