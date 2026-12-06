/**
 * Màn chọn linh kiện Build PC — `GET /pc-builds/components`: danh sách biến thể
 * của một nhóm + bộ lọc hãng/thuộc tính kèm số đếm (tính ở backend).
 */
import type {
  AttributeFacet,
  FacetOption,
  PcBuildComponentQuery,
  PcBuildComponentRow,
  PcBuildComponentSearchResult,
} from "@/types/pcBuild";

import { apiFetch } from "./client";
import {
  asArray,
  asBoolean,
  asNumber,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
} from "./parse";

function toRow(value: unknown): PcBuildComponentRow {
  const record = asRecord(value);
  return {
    variantId: asString(record.variantId),
    productId: asString(record.productId),
    productName: asString(record.productName),
    variantName: asString(record.variantName),
    sku: asString(record.sku),
    thumbnail: asOptionalString(record.thumbnail),
    brandName: asOptionalString(record.brandName),
    price: asNumber(record.price),
    stock: asNumber(record.stock),
    trackInventory: asBoolean(record.trackInventory, true),
    warrantyMonths: asOptionalNumber(record.warrantyMonths),
    sellable: asBoolean(record.sellable, true),
  };
}

function toOption(value: unknown): FacetOption {
  const record = asRecord(value);
  return {
    id: asString(record.id),
    label: asString(record.label),
    count: asNumber(record.count),
    selected: asBoolean(record.selected),
  };
}

function toAttributeFacet(value: unknown): AttributeFacet {
  const record = asRecord(value);
  return {
    id: asString(record.id),
    code: asString(record.code),
    name: asString(record.name),
    values: asArray(record.values).map(toOption),
  };
}

export function searchPcBuildComponents(
  query: PcBuildComponentQuery,
  signal?: AbortSignal,
): Promise<PcBuildComponentSearchResult> {
  const [sortBy, sortOrder] = query.sort.split(":");
  return apiFetch<unknown>("/pc-builds/components", {
    signal,
    query: {
      slot: query.slot,
      search: query.search,
      // Backend nhận cả "a,b" lẫn lặp tham số; gộp chuỗi cho URL gọn
      brandIds: query.brandIds.join(","),
      valueIds: query.valueIds.join(","),
      inStock: query.inStock || undefined,
      sortBy,
      sortOrder,
      page: query.page,
      limit: query.limit,
    },
  }).then((payload) => {
    const record = asRecord(payload);
    const facets = asRecord(record.facets);
    return {
      items: asArray(record.items).map(toRow),
      total: asNumber(asRecord(record.meta).total),
      brands: asArray(facets.brands).map(toOption),
      attributes: asArray(facets.attributes).map(toAttributeFacet),
    };
  });
}
