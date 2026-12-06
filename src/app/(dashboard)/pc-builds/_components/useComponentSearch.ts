"use client";

import { useEffect, useState } from "react";
import { App } from "antd";

import { searchPcBuildComponents } from "@/lib/api/pcBuildComponents";
import type {
  ComponentSort,
  PcBuildComponentQuery,
  PcBuildComponentSearchResult,
  PcBuildSlot,
} from "@/types/pcBuild";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const EMPTY: PcBuildComponentSearchResult = {
  items: [],
  total: 0,
  brands: [],
  attributes: [],
};

type Filters = Omit<PcBuildComponentQuery, "slot" | "limit" | "search">;
const INITIAL_FILTERS: Filters = {
  brandIds: [],
  valueIds: [],
  inStock: false,
  sort: "createdAt:DESC",
  page: 1,
};

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

/**
 * Trạng thái + gọi API của màn chọn linh kiện. Mọi lần đổi bộ lọc đều về trang 1;
 * request cũ bị huỷ để kết quả chậm không đè lên kết quả mới.
 */
export function useComponentSearch(slot: PcBuildSlot | undefined) {
  const { message } = App.useApp();
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [result, setResult] = useState<PcBuildComponentSearchResult>(EMPTY);
  const [loading, setLoading] = useState(false);

  // Đổi nhóm (hoặc mở lại modal) thì làm sạch toàn bộ, ngay trong lúc render
  const [prevSlot, setPrevSlot] = useState(slot);
  if (slot !== prevSlot) {
    setPrevSlot(slot);
    setKeyword("");
    setSearch("");
    setFilters(INITIAL_FILTERS);
    setResult(EMPTY);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(keyword.trim());
      setFilters((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    if (!slot) return;
    const controller = new AbortController();
    queueMicrotask(() => setLoading(true));
    searchPcBuildComponents(
      { slot, search: search || undefined, limit: PAGE_SIZE, ...filters },
      controller.signal,
    )
      .then(setResult)
      .catch((error: Error) => {
        if (!controller.signal.aborted) message.error(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slot, search, filters, message]);

  const update = (patch: Partial<Filters>) =>
    setFilters((prev) => ({ ...prev, page: 1, ...patch }));

  return {
    keyword,
    setKeyword,
    filters,
    result,
    loading,
    pageSize: PAGE_SIZE,
    hasFilters:
      filters.brandIds.length > 0 || filters.valueIds.length > 0 || filters.inStock || !!search,
    toggleBrand: (id: string) => update({ brandIds: toggle(filters.brandIds, id) }),
    toggleValue: (id: string) => update({ valueIds: toggle(filters.valueIds, id) }),
    setInStock: (inStock: boolean) => update({ inStock }),
    setSort: (sort: ComponentSort) => update({ sort }),
    setPage: (page: number) => setFilters((prev) => ({ ...prev, page })),
    clear: () => {
      setKeyword("");
      setSearch("");
      setFilters((prev) => ({ ...INITIAL_FILTERS, sort: prev.sort }));
    },
  };
}
