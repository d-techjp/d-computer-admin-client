/**
 * Quy tắc SKU phía admin — khớp `common/utils/sku-code.util.ts` của backend.
 * Cho gõ chữ thường rồi tự viết hoa khi gửi, nên pattern ở đây không phân biệt hoa thường.
 */
export const SKU_CODE_PATTERN = /^[A-Za-z0-9]{2,5}$/;

export const SKU_PATTERN = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;
export const SKU_FORMAT_MESSAGE = "Chỉ gồm A–Z, 0–9 và dấu gạch ngang giữa các cụm (không dấu cách)";

export const normalizeSku = (value: string) => value.trim().toUpperCase();

/** Hậu tố biến thể từ tên: "16GB / 512GB" → "16GB-512GB"; tên rỗng/tiếng Nhật → "01", "02"… */
export function variantSkuSuffix(name: string | undefined, index: number) {
  const suffix = (name ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24)
    .replace(/-+$/, "");
  return suffix || String(index + 1).padStart(2, "0");
}
