"use client";

import { useEffect, useRef, useState } from "react";

import { LABEL_FORMATS } from "@/lib/labels/labelFormats";
import { buildLabelPreviewHtml } from "@/lib/labels/printLabels";
import type { LabelPrintOptions, ScannedVariant } from "@/types/label";

/** Tem thật chỉ cỡ ngón tay: phóng to tối đa ×2 cho dễ nhìn, nhưng không vượt khung */
const MAX_ZOOM = 2;
const PX_PER_MM = 96 / 25.4;
/** Viền iframe + padding body + outline nét đứt của tem */
const FRAME_EXTRA_PX = 8;

interface LabelPreviewProps {
  variant: ScannedVariant;
  options: LabelPrintOptions;
}

/**
 * Xem trước bằng đúng HTML/CSS sẽ in (qua iframe `srcDoc`), nên thấy được tên
 * dài xuống dòng / co chữ ra sao trước khi tốn tem thật. Tỉ lệ phóng tính theo
 * bề ngang khung chứa để luôn thấy trọn tem, không phải cuộn ngang.
 * Nền trắng cố ý: đây là "tờ giấy".
 */
export function LabelPreview({ variant, options }: LabelPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [html, setHtml] = useState("");
  const format = LABEL_FORMATS[options.format];

  const labelWidthPx = format.labelWidth * PX_PER_MM;
  const zoom =
    containerWidth > 0
      ? Math.min(MAX_ZOOM, (containerWidth - FRAME_EXTRA_PX) / labelWidthPx)
      : 1;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setContainerWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    void buildLabelPreviewHtml(variant, options).then((value) => {
      if (!cancelled)
        setHtml(
          value.replace(
            "</style>",
            `body{zoom:${zoom};padding:1px;overflow:hidden}</style>`,
          ),
        );
    });
    return () => {
      cancelled = true;
    };
  }, [variant, options, zoom]);

  return (
    <div ref={containerRef} className="w-full">
      {containerWidth > 0 && (
        <iframe
          title="Xem trước tem"
          srcDoc={html}
          className="border-line block rounded-md border bg-white"
          style={{
            width: labelWidthPx * zoom + FRAME_EXTRA_PX,
            height: format.labelHeight * PX_PER_MM * zoom + FRAME_EXTRA_PX,
          }}
        />
      )}
    </div>
  );
}
