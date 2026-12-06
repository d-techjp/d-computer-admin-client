import { normalizeSku, variantSkuSuffix } from "@/lib/sku";

export interface SkuRow {
  name?: string;
  sku?: string;
}

/**
 * Tính SKU cần điền cho từng dòng từ SKU gợi ý `base`:
 * - Một phiên bản: dòng đầu nhận đúng `base`.
 * - Nhiều phiên bản: `base` + hậu tố từ tên phiên bản (`…-0001-16GB-512GB`).
 *
 * Chỉ đụng dòng đang trống hoặc đang giữ giá trị do chính máy điền (`auto`) —
 * SKU người dùng tự gõ thì để yên. Trả về những dòng cần đổi.
 */
export function planSkus(base: string, rows: SkuRow[], multi: boolean, auto: Set<string>) {
  const targetRows = multi ? rows : rows.slice(0, 1);
  const isManual = (sku: string) => !!sku && !auto.has(sku);
  const used = new Set(targetRows.map((row) => normalizeSku(row.sku ?? "")).filter(isManual));
  const changes: { index: number; sku: string }[] = [];

  targetRows.forEach((row, index) => {
    const current = normalizeSku(row.sku ?? "");
    if (isManual(current)) return;

    const root = multi ? `${base}-${variantSkuSuffix(row.name, index)}` : base;
    let next = root;
    for (let n = 2; used.has(next); n += 1) next = `${root}-${n}`;
    used.add(next);
    if (next !== current) changes.push({ index, sku: next });
  });
  return changes;
}
