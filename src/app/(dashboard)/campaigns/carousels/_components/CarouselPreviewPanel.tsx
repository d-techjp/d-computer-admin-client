"use client";

import Image from "next/image";
import { App, Button, Empty, Skeleton, Tooltip } from "antd";
import { Copy, ExternalLink, ImageOff, RefreshCw } from "lucide-react";

import { carouselViewAllUrl } from "@/lib/carouselFilter";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { Product } from "@/types/product";

import { useCarouselPreview } from "./useCarouselPreview";

interface CarouselPreviewPanelProps {
  filterQuery: string;
  limit: number;
}

/**
 * Cột phải của form: danh sách sản phẩm carousel sẽ ra, tự cập nhật theo bộ lọc.
 * Nằm trong Modal `destroyOnHidden` nên mỗi lần mở form là một lần xem thử mới.
 */
export function CarouselPreviewPanel({
  filterQuery,
  limit,
}: CarouselPreviewPanelProps) {
  const { preview, loading, error, reload } = useCarouselPreview(
    filterQuery,
    limit,
  );

  return (
    <div className="border-line bg-subtle flex h-full min-h-0 flex-col rounded-lg border">
      <header className="border-line flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <h4 className="text-fg text-sm font-semibold leading-5">Xem trước</h4>
          <p className="text-muted truncate text-xs leading-4">
            {preview
              ? `Khớp ${formatNumber(preview.total)} sản phẩm · hiển thị ${formatNumber(preview.items.length)}`
              : "Tự cập nhật khi đổi bộ lọc"}
          </p>
        </div>
        <Tooltip title="Tải lại">
          <Button
            size="small"
            type="text"
            icon={<RefreshCw size={14} />}
            loading={loading}
            onClick={reload}
          />
        </Tooltip>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <PreviewBody preview={preview} loading={loading} error={error} />
      </div>

      <ViewAllLink filterQuery={filterQuery} />
    </div>
  );
}

function PreviewBody({
  preview,
  loading,
  error,
}: Pick<
  ReturnType<typeof useCarouselPreview>,
  "preview" | "loading" | "error"
>) {
  if (error)
    return <p className="text-danger px-2 py-6 text-center text-sm">{error}</p>;
  if (!preview) return loading ? <Skeleton active className="p-2" /> : null;
  if (preview.items.length === 0) {
    return (
      <Empty
        className="py-8"
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Không có sản phẩm nào khớp — carousel sẽ trống."
      />
    );
  }

  return (
    // Mờ đi khi đang tải lại thay vì xoá danh sách: đỡ giật khi gõ giá/từ khoá
    <ul
      className={
        loading
          ? "space-y-2 opacity-50 transition-opacity"
          : "space-y-2 transition-opacity"
      }
    >
      {preview.items.map((product, index) => (
        <PreviewRow key={product.id} product={product} position={index + 1} />
      ))}
    </ul>
  );
}

function PreviewRow({
  product,
  position,
}: {
  product: Product;
  position: number;
}) {
  return (
    <li className="border-line bg-card flex gap-3 rounded-lg border p-2.5">
      {/* Số thứ tự đè lên góc ảnh: thấy ngay vị trí trong carousel mà không tốn cột riêng */}
      <div className="border-line bg-subtle relative h-16 w-16 shrink-0 overflow-hidden rounded-md border">
        {product.thumbnail ? (
          <Image
            src={product.thumbnail}
            alt=""
            fill
            unoptimized
            sizes="64px"
            className="object-cover"
          />
        ) : (
          <span className="text-muted flex h-full w-full items-center justify-center">
            <ImageOff size={20} />
          </span>
        )}
        <span className="bg-brand absolute left-0 top-0 rounded-br-md px-1.5 text-[11px] font-semibold leading-5 text-white tabular-nums">
          {position}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
        <p
          className="text-fg line-clamp-2 text-sm font-medium leading-5"
          title={product.name}
        >
          {product.name}
        </p>
        <div className="flex items-end justify-between gap-2">
          <span className="text-muted truncate text-xs">
            {product.brandName || "Chưa có thương hiệu"}
            {product.isFeatured && " · Nổi bật"}
          </span>
          <span className="text-fg shrink-0 text-base font-semibold leading-5 tabular-nums">
            {product.minPrice !== undefined
              ? formatCurrency(product.minPrice)
              : "—"}
          </span>
        </div>
      </div>
    </li>
  );
}

/** Link "Xem tất cả" — đưa xuống chân panel, chỉ để copy/mở thử, không cần đọc */
function ViewAllLink({ filterQuery }: { filterQuery: string }) {
  const { message } = App.useApp();
  const url = carouselViewAllUrl(filterQuery);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      message.success("Đã copy link xem tất cả");
    } catch {
      message.error("Trình duyệt không cho phép copy tự động");
    }
  };

  return (
    <footer className="border-line flex items-center gap-2 border-t px-4 py-2.5">
      <span className="text-muted shrink-0 text-xs">Link “Xem tất cả”</span>
      <Tooltip title={url}>
        <code className="text-muted min-w-0 flex-1 truncate text-xs">
          {url}
        </code>
      </Tooltip>
      <Tooltip title="Copy link">
        <Button
          size="small"
          type="text"
          icon={<Copy size={14} />}
          onClick={copy}
        />
      </Tooltip>
      <Tooltip title="Mở thử">
        <Button
          size="small"
          type="text"
          icon={<ExternalLink size={14} />}
          href={url}
          target="_blank"
          rel="noreferrer"
        />
      </Tooltip>
    </footer>
  );
}
