/**
 * Tra biến thể theo mã quét được — QR trên tem (SKU) hoặc mã vạch JAN trên hộp.
 * Backend khớp chính xác và tự chuẩn hoá hoa/thường, khoảng trắng.
 */
import type { ScannedVariant } from "@/types/label";

import { apiFetch } from "./client";
import { asBoolean, asNumber, asOptionalString, asRecord, asString } from "./parse";

function toScannedVariant(value: unknown): ScannedVariant {
  const record = asRecord(value);
  const product = asRecord(record.product);
  const productName = asString(product.name);
  const variantName = asString(record.name);

  return {
    variantId: asString(record.id),
    sku: asString(record.sku),
    productName,
    variantName: variantName && variantName !== productName ? variantName : undefined,
    price: asNumber(record.price),
    stock: asNumber(record.stock),
    trackInventory: asBoolean(record.trackInventory, true),
    thumbnail: asOptionalString(record.thumbnail) ?? asOptionalString(product.thumbnail),
    sellable: asBoolean(record.isActive, true) && asString(product.status) === "active",
  };
}

export function lookupVariant(code: string) {
  return apiFetch<unknown>("/variants/lookup", { query: { code } }).then(toScannedVariant);
}
