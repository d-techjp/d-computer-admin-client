/** Gợi ý SKU chuẩn và kiểm tra SKU còn trống (`/variants/sku-*`). */
import { apiFetch } from "./client";
import { asBoolean, asOptionalString, asRecord, asString } from "./parse";

export interface SkuSuggestion {
  sku: string;
  /** `{DANH MỤC}-{HÃNG}-` — SKU gõ tay khác tiền tố này thì nhắc nhẹ */
  prefix: string;
  categoryCode: string;
  brandCode?: string;
}

export interface SkuAvailability {
  sku: string;
  validFormat: boolean;
  available: boolean;
}

export function suggestSku(categoryId: string, brandId?: string) {
  return apiFetch<unknown>("/variants/sku-suggestion", { query: { categoryId, brandId } }).then(
    (payload): SkuSuggestion => {
      const record = asRecord(payload);
      return {
        sku: asString(record.sku),
        prefix: asString(record.prefix),
        categoryCode: asString(record.categoryCode),
        brandCode: asOptionalString(record.brandCode),
      };
    },
  );
}

export function checkSkuAvailability(sku: string) {
  return apiFetch<unknown>("/variants/sku-availability", { query: { sku } }).then(
    (payload): SkuAvailability => {
      const record = asRecord(payload);
      return {
        sku: asString(record.sku),
        validFormat: asBoolean(record.validFormat),
        available: asBoolean(record.available),
      };
    },
  );
}
