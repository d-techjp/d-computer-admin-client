"use client";

import { useCallback, useEffect, useState } from "react";
import { App } from "antd";

import { listInventoryStock } from "@/lib/api/inventory";
import type { InventoryStockItem } from "@/types/inventory";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 400;

/**
 * Danh sách biến thể cho màn in tem: tìm theo từ khoá, lọc nhiều danh mục và "chỉ hàng còn tồn". Dùng `GET /inventory/stock` vì nó đã là danh sách
 * phẳng theo biến thể, có ảnh + giá, và cùng quyền `inventory.manage` với màn này.
 */
export function useLabelProductList() {
  const { message } = App.useApp();
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  // Rỗng = không lọc danh mục
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [rows, setRows] = useState<InventoryStockItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listInventoryStock({
        page,
        limit: pageSize,
        search: search || undefined,
        categoryIds,
        minStock: inStockOnly ? 1 : undefined,
        sortBy: "sku",
        sortOrder: "ASC",
      });
      setRows(response.data);
      setTotal(response.total);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Không tải được sản phẩm",
      );
    } finally {
      setLoading(false);
    }
  }, [categoryIds, inStockOnly, message, page, pageSize, search]);

  useEffect(() => {
    queueMicrotask(() => void loadRows());
  }, [loadRows]);

  // Gõ xong ngừng một nhịp thì tự tìm, khỏi phải nhấn nút
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(keyword.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [keyword]);

  return {
    keyword,
    setKeyword,
    categoryIds,
    setCategoryIds: (value: string[]) => {
      setCategoryIds(value);
      setPage(1);
    },
    inStockOnly,
    setInStockOnly: (value: boolean) => {
      setInStockOnly(value);
      setPage(1);
    },
    page,
    pageSize,
    setPagination: (nextPage: number, nextPageSize: number) => {
      setPage(nextPage);
      setPageSize(nextPageSize);
    },
    rows,
    total,
    loading,
  };
}
