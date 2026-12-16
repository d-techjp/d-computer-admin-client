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
const PRICE_PT = 10;
const MIN_PRICE_PT = 6;

/**
 * In đủ tên sản phẩm (không cắt "…"): chữ tràn khung thì giảm dần cỡ tới khi lọt.
 * Chạy sau `fonts.ready` vì đo bằng font dự phòng sẽ lệch; `printHtml` cũng chờ
 * cùng promise đó nhưng đăng ký sau, nên co chữ xong mới in. Cache theo nội dung
 * tem vì in nhiều bản của cùng một biến thể thì kết quả như nhau.
 *
 * - Kiểu `side`: tên + mô tả co cùng nhau trong cột chữ bên phải QR.
 * - Kiểu `stacked`: dải tên co riêng trong khung cố định ở trên, mô tả co trong
 *   cột bên phải QR.
 * Cuối cùng co dòng giá nếu tem hẹp không đủ ngang cho giá 6 chữ số + （税込）.
 */
const FIT_SCRIPT = `<script>
(function () {
  function overflows(box, horizontal) {
    return horizontal
      ? box.scrollWidth > box.clientWidth + 0.5
      : box.scrollHeight > box.clientHeight + 0.5;
  }
  function shrink(box, from, min, apply, horizontal) {
    var size = from;
    apply(size);
    while (box && overflows(box, horizontal) && size > min) {
      size = Math.max(size - 0.25, min);
      apply(size);
    }
    return size;
  }
  // Cỡ bắt đầu lấy từ CSS (px → pt) để mỗi khổ tem tự đặt cỡ chữ riêng
  function cssPt(el) {
    return el ? parseFloat(getComputedStyle(el).fontSize) * 0.75 : 0;
  }
  function px(el) {
    return function (size) { if (el) el.style.fontSize = size + "pt"; };
  }
  function fitLabel(label, cached) {
    var name = label.querySelector(".name");
    var variant = label.querySelector(".variant");
    var info = label.querySelector(".info");
    var sizes = cached || {};
    if (label.classList.contains("stacked")) {
      sizes.name = shrink(name, sizes.name || cssPt(name), ${MIN_NAME_PT}, px(name));
      sizes.variant = shrink(info, sizes.variant || cssPt(variant), ${MIN_NAME_PT}, px(variant));
    } else {
      sizes.name = shrink(info, sizes.name || ${NAME_PT}, ${MIN_NAME_PT}, function (size) {
        px(name)(size);
        px(variant)(Math.max(size - ${VARIANT_PT_GAP}, ${MIN_NAME_PT}));
      });
    }
    var price = label.querySelector(".price");
    sizes.price = shrink(price, sizes.price || cssPt(price), ${MIN_PRICE_PT}, px(price), true);
    return sizes;
  }
  function fit() {
    var cache = {};
    document.querySelectorAll(".label").forEach(function (label) {
      var key = label.textContent;
      cache[key] = fitLabel(label, cache[key]);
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

function labelHtml(
  variant: ScannedVariant,
  qrSvg: string,
  showPrice: boolean,
  layout: LabelFormat["layout"],
) {
  const name = `<div class="name">${escapeHtml(variant.productName)}</div>`;
  const description = variant.variantName
    ? `<div class="variant">${escapeHtml(variant.variantName)}</div>`
    : "";
  const codeAndPrice = `<div>
      <div class="sku">${escapeHtml(variant.sku)}</div>
      ${showPrice ? `<div class="price">¥${yen.format(Math.round(variant.price))}<span class="tax">（税込）</span></div>` : ""}
    </div>`;

  if (layout === "stacked") {
    return `<div class="label stacked">
  ${name}
  <div class="body">
    <div class="qr">${qrSvg}</div>
    <div class="info">${description}${codeAndPrice}</div>
  </div>
</div>`;
  }
  return `<div class="label">
  <div class="qr">${qrSvg}</div>
  <div class="info">
    <div>${name}${description}</div>
    ${codeAndPrice}
  </div>
</div>`;
}

function styles(format: LabelFormat) {
  const { labelWidth: w, labelHeight: h, qrSize, sheet } = format;
  const sheetPage = sheet?.page ?? { width: 210, height: 297 };
  const page = sheet
    ? `@page { size: ${sheetPage.width}mm ${sheetPage.height}mm; margin: 0; }
  .sheet { width: ${sheetPage.width}mm; height: ${sheetPage.height}mm; padding: ${sheet.paddingTop}mm 0 0 ${sheet.paddingLeft}mm;
    display: grid; grid-template-columns: repeat(${sheet.columns}, ${w}mm); column-gap: ${sheet.columnGap ?? 0}mm;
    grid-auto-rows: ${h}mm; break-after: page; overflow: hidden; }
  ${sheet.firstPageShiftY ? `.sheet:first-of-type > .label { transform: translateY(${sheet.firstPageShiftY}mm); }` : ""}`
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
  .price { font-size: ${PRICE_PT}pt; font-weight: 700; line-height: 1.2; white-space: nowrap; }
  .tax { font-size: 0.6em; font-weight: 400; }
  .blank { width: ${w}mm; height: ${h}mm; }
  ${stackedStyles(format)}`;
}

/**
 * Kiểu `stacked`: dải tên cao cố định = phần còn lại phía trên QR (≈ 1/3 tem),
 * để script co chữ biết khung cần lọt vào. Tem `compact` (linh kiện nhỏ) lề hẹp,
 * chữ nhỏ hơn và bỏ mô tả vì không còn chỗ đọc được.
 */
function stackedStyles({ labelHeight: h, qrSize, compact }: LabelFormat) {
  // Tem nhỏ: lề ngang 1mm cho đủ chỗ chữ, lề trên/dưới 1.5mm — máy in nhiệt hay
  // lệch dọc ~1mm ở tem đầu lượt in (in thật trên XP-428 bị lẹm đáy QR với lề 1mm)
  const padding = compact ? 1 : 1.5;
  const paddingY = compact ? 1.5 : padding;
  const gap = compact ? 0.6 : 1;
  const nameHeight = h - paddingY * 2 - gap - qrSize;
  const compactCss = compact
    ? `.stacked .name { font-size: 5.5pt; line-height: 1.1; }
  .stacked .variant { display: none; }
  .stacked .sku { font-size: 5pt; }
  .stacked .price { font-size: 8pt; }`
    : "";
  return `.label.stacked { padding: ${paddingY}mm ${padding}mm; flex-direction: column; align-items: stretch; gap: ${gap}mm; }
  .stacked .name { flex: none; height: ${nameHeight}mm; overflow: hidden; }
  .stacked .body { flex: 1; min-height: 0; display: flex; gap: ${compact ? 1 : 1.5}mm; }
  .stacked .info { overflow: hidden; }
  /* Không có mô tả thì SKU + giá vẫn bám đáy, thẳng hàng với cạnh dưới QR */
  .stacked .info > :last-child { margin-top: auto; }
  .stacked .variant { margin-top: 0; }
  ${compactCss}`;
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
    labelHtml(
      variant,
      qr.get(variant.sku) ?? "",
      options.showPrice,
      format.layout,
    ),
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
    labelHtml(
      variant,
      qr.get(variant.sku) ?? "",
      options.showPrice,
      format.layout,
    ),
  );
}

export async function printLabels(
  lines: LabelLine[],
  options: LabelPrintOptions,
) {
  printHtml(await buildLabelsHtml(lines, options));
}
