"use client";

import { useCallback, useEffect, useState } from "react";
import { App } from "antd";

import { listProducts } from "@/lib/api/products";

import {
  errorMessage,
  SEARCH_DEBOUNCE_MS,
  type SellableVariant,
} from "./posTypes";

/** Tìm sản phẩm đang bán, trải phẳng thành từng biến thể bán được. */
export function usePosProducts() {
  const { message } = App.useApp();
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<SellableVariant[]>([]);
  const [searching, setSearching] = useState(false);

  const search = useCallback(
    async (value: string) => {
      setSearching(true);
      try {
        const response = await listProducts({
          page: 1,
          limit: 24,
          search: value || undefined,
          status: "active",
        });
        setResults(
          response.data.flatMap((product) =>
            product.variants
              .filter((variant) => variant.isActive)
              .map((variant) => ({
                variantId: variant.id,
                productName: product.name,
                variantName:
                  variant.name && variant.name !== product.name
                    ? variant.name
                    : undefined,
                sku: variant.sku,
                thumbnail:
                  variant.thumbnail ?? product.thumbnail ?? product.images[0],
                price: variant.price,
                stock: variant.stock,
                trackInventory: variant.trackInventory,
              })),
          ),
        );
      } catch (error) {
        message.error(errorMessage(error, "Không tìm được sản phẩm"));
      } finally {
        setSearching(false);
      }
    },
    [message],
  );

  useEffect(() => {
    const timer = setTimeout(
      () => void search(keyword.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [keyword, search]);

  /** Tải lại kết quả hiện tại — gọi sau khi bán xong vì tồn kho vừa đổi */
  const refresh = useCallback(
    () => void search(keyword.trim()),
    [keyword, search],
  );

  return { keyword, setKeyword, results, searching, refresh };
}
