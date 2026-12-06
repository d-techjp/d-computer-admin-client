/**
 * Dựng trang in tem mã sản phẩm: QR chứa đúng SKU (máy quét 2D / camera đọc ra
 * SKU, POS tra bằng `GET /variants/lookup`), kèm tên đầy đủ, SKU dạng chữ và giá 税込.
 *
 * QR sinh ra dạng SVG để in nét ở mọi độ phân giải máy in nhiệt (203/300 dpi).
 */
import QRCode from "qrcode";

import type {
  LabelLine,
  LabelPrintOptions,
  ScannedVariant,
} from "@/types/label";

import { escapeHtml, printHtml } from "../printFrame";
import {
  LABEL_FORMATS,
  type LabelFormat,
  labelsPerSheet,
} from "./labelFormats";

const yen = new Intl.NumberFormat("ja-JP");

/** Cỡ chữ tên lúc đầu và mức nhỏ nhất khi tự co cho vừa tem (pt) */
const NAME_PT = 7.5;
const MIN_NAME_PT = 4;
const VARIANT_PT_GAP = 1;

/**
 * In đủ tên sản phẩm (không cắt "…"): tên dài thì giảm dần cỡ chữ tới khi khối
 * chữ lọt trong tem. Chạy sau `fonts.ready` vì đo bằng font dự phòng sẽ lệch;
 * `printHtml` cũng chờ cùng promise đó nhưng đăng ký sau, nên co chữ xong mới in.
 * Cache theo tên vì in nhiều bản của cùng một biến thể thì kết quả như nhau.
 */
const FIT_SCRIPT = `<script>
(function () {
  function fit() {
    var cache = {};
    document.querySelectorAll(".info").forEach(function (info) {
      var name = info.querySelector(".name");
      var variant = info.querySelector(".variant");
      var key = info.textContent;
      var size = cache[key] || ${NAME_PT};
      var apply = function () {
        name.style.fontSize = size + "pt";
        if (variant) variant.style.fontSize = Math.max(size - ${VARIANT_PT_GAP}, ${MIN_NAME_PT}) + "pt";
      };
      apply();
      while (!cache[key] && info.scrollHeight > info.clientHeight + 0.5 && size > ${MIN_NAME_PT}) {
        size = Math.max(size - 0.25, ${MIN_NAME_PT});
        apply();
      }
      cache[key] = size;
    });
  }
  document.fonts.ready.then(fit);
})();
</script>`;

async function buildQrSvgs(skus: string[]) {
  const unique = [...new Set(skus)];
  const svgs = await Promise.all(
    // Mức M (~15% chịu lỗi) đủ cho tem bị xước nhẹ mà mã vẫn nhỏ gọn
    unique.map((sku) =>
      QRCode.toString(sku, {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "M",
      }),
    ),
  );
  return new Map(unique.map((sku, index) => [sku, svgs[index]]));
}

function labelHtml(variant: ScannedVariant, qrSvg: string, showPrice: boolean) {
  return `<div class="label">
  <div class="qr">${qrSvg}</div>
  <div class="info">
    <div>
      <div class="name">${escapeHtml(variant.productName)}</div>
      ${variant.variantName ? `<div class="variant">${escapeHtml(variant.variantName)}</div>` : ""}
    </div>
    <div>
      <div class="sku">${escapeHtml(variant.sku)}</div>
      ${showPrice ? `<div class="price">¥${yen.format(Math.round(variant.price))}<span class="tax">（税込）</span></div>` : ""}
    </div>
  </div>
</div>`;
}

function styles(format: LabelFormat) {
  const { labelWidth: w, labelHeight: h, qrSize, sheet } = format;
  const page = sheet
    ? `@page { size: A4; margin: 0; }
  .sheet { width: 210mm; height: 297mm; padding: ${sheet.paddingTop}mm 0 0 ${sheet.paddingLeft}mm;
    display: grid; grid-template-columns: repeat(${sheet.columns}, ${w}mm);
    grid-auto-rows: ${h}mm; break-after: page; overflow: hidden; }`
    : `@page { size: ${w}mm ${h}mm; margin: 0; }
  .label { break-after: page; }`;

  return `${page}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", Meiryo, sans-serif; color: #000; }
  .label { width: ${w}mm; height: ${h}mm; padding: 2mm; display: flex; gap: 2mm; align-items: center; overflow: hidden; }
  .qr { width: ${qrSize}mm; height: ${qrSize}mm; flex: none; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .info { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: space-between; }
  .name { font-size: ${NAME_PT}pt; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
  .variant { font-size: ${NAME_PT - VARIANT_PT_GAP}pt; line-height: 1.15; margin-top: 0.3mm; overflow-wrap: anywhere; }
  .sku { font-family: Menlo, Consolas, monospace; font-size: 6.5pt; line-height: 1.2; word-break: break-all; }
  .price { font-size: 10pt; font-weight: 700; line-height: 1.2; white-space: nowrap; }
  .tax { font-size: 6pt; font-weight: 400; }
  .blank { width: ${w}mm; height: ${h}mm; }`;
}

function htmlDocument(title: string, css: string, body: string) {
  return `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${css}</style></head>
<body>${body}${FIT_SCRIPT}</body>
</html>`;
}

/** Trải danh sách (biến thể × số tem) thành từng tem, theo đúng thứ tự trong bảng */
function expand(lines: LabelLine[]) {
  return lines.flatMap((line) =>
    Array.from({ length: line.copies }, () => line.variant),
  );
}

export async function buildLabelsHtml(
  lines: LabelLine[],
  options: LabelPrintOptions,
) {
  const format = LABEL_FORMATS[options.format];
  const variants = expand(lines);
  const qr = await buildQrSvgs(variants.map((variant) => variant.sku));
  const cells = variants.map((variant) =>
    labelHtml(variant, qr.get(variant.sku) ?? "", options.showPrice),
  );

  if (!format.sheet) {
    return htmlDocument("Tem mã sản phẩm", styles(format), cells.join(""));
  }

  // Ô trống ở đầu để in tiếp trên tờ đã bóc dở
  const perSheet = labelsPerSheet(format);
  const skip = Math.min(Math.max(options.startAt, 1), perSheet) - 1;
  const all = [
    ...Array.from({ length: skip }, () => `<div class="blank"></div>`),
    ...cells,
  ];
  const sheets: string[] = [];
  for (let index = 0; index < all.length; index += perSheet) {
    sheets.push(
      `<div class="sheet">${all.slice(index, index + perSheet).join("")}</div>`,
    );
  }
  return htmlDocument("Tem mã sản phẩm", styles(format), sheets.join(""));
}

/** Một tem mẫu (không phân trang) để xem trước ngay trên màn hình */
export async function buildLabelPreviewHtml(
  variant: ScannedVariant,
  options: LabelPrintOptions,
) {
  const format = LABEL_FORMATS[options.format];
  const qr = await buildQrSvgs([variant.sku]);
  const css = `${styles({ ...format, sheet: undefined })}
  @page { size: auto; } .label { break-after: auto; outline: 1px dashed #999; }`;
  return htmlDocument(
    "Xem trước",
    css,
    labelHtml(variant, qr.get(variant.sku) ?? "", options.showPrice),
  );
}

export async function printLabels(
  lines: LabelLine[],
  options: LabelPrintOptions,
) {
  printHtml(await buildLabelsHtml(lines, options));
}
