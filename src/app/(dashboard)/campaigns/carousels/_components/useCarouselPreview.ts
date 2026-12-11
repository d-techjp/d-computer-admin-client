"use client";

import { useCallback, useEffect, useState } from "react";

import { previewCarouselFilter } from "@/lib/api/carousels";
import { carouselFilterFromQuery } from "@/lib/carouselFilter";
import type { Product } from "@/types/product";

/** Chờ admin gõ xong (giá, từ khoá) rồi mới gọi API, không gọi theo từng phím */
const DEBOUNCE_MS = 500;

export interface CarouselPreview {
  items: Product[];
  total: number;
}

/**
 * Xem thử tự chạy lại mỗi khi bộ lọc hoặc số sản phẩm đổi — admin không phải nhớ
 * bấm "Xem thử" mới biết carousel ra hàng gì.
 *
 * Theo dõi `filterQuery` (chuỗi canonical) thay vì object bộ lọc: object dựng lại
 * mỗi lần render nên luôn "khác", còn chuỗi chỉ đổi khi điều kiện thật sự đổi.
 */
export function useCarouselPreview(filterQuery: string, limit: number) {
  const [preview, setPreview] = useState<CarouselPreview>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const timer = setTimeout(() => {
      setLoading(true);
      previewCarouselFilter(carouselFilterFromQuery(filterQuery), {
        page: 1,
        limit,
      })
        .then((response) => {
          if (cancelled) return;
          setPreview({ items: response.data, total: response.total });
          setError(undefined);
        })
        .catch((reason: unknown) => {
          if (cancelled) return;
          setError(
            reason instanceof Error
              ? reason.message
              : "Không tải được sản phẩm xem thử",
          );
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, DEBOUNCE_MS);

    // Bộ lọc đổi tiếp trong lúc chờ → bỏ kết quả cũ, tránh hiện nhầm danh sách
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filterQuery, limit, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { preview, loading, error, reload };
}
