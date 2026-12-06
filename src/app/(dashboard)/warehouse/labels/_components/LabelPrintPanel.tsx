"use client";

import { Alert, Button, Card, InputNumber, Segmented, Switch } from "antd";
import { Printer } from "lucide-react";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import {
  LABEL_FORMAT_OPTIONS,
  LABEL_FORMATS,
  labelsPerSheet,
  MAX_LABELS_PER_PRINT,
} from "@/lib/labels/labelFormats";
import { formatNumber } from "@/lib/utils";
import type {
  LabelFormatId,
  LabelPrintOptions,
  ScannedVariant,
} from "@/types/label";

import { LabelPreview } from "./LabelPreview";

interface LabelPrintPanelProps {
  options: LabelPrintOptions;
  onOptionsChange: (patch: Partial<LabelPrintOptions>) => void;
  previewVariant?: ScannedVariant;
  totalLabels: number;
  printing: boolean;
  onPrint: () => void;
}

export function LabelPrintPanel({
  options,
  onOptionsChange,
  previewVariant,
  totalLabels,
  printing,
  onPrint,
}: LabelPrintPanelProps) {
  const format = LABEL_FORMATS[options.format];
  const perSheet = labelsPerSheet(format);
  const sheets = format.sheet
    ? Math.ceil((totalLabels + options.startAt - 1) / perSheet)
    : 0;
  const tooMany = totalLabels > MAX_LABELS_PER_PRINT;

  return (
    <Card title="Cài đặt in" className="h-fit">
      <div className="flex flex-col gap-4">
        <FormItemLayout label="Khổ tem">
          <Segmented<LabelFormatId>
            block
            options={LABEL_FORMAT_OPTIONS}
            value={options.format}
            onChange={(value) => onOptionsChange({ format: value })}
          />
        </FormItemLayout>

        {format.sheet && (
          <FormItemLayout
            label="Bắt đầu từ ô số"
            helpText="Tờ đã dùng dở thì bỏ qua các ô đã bóc"
          >
            <InputNumber
              min={1}
              max={perSheet}
              precision={0}
              value={options.startAt}
              onChange={(value) => onOptionsChange({ startAt: value ?? 1 })}
              className="w-full"
            />
          </FormItemLayout>
        )}

        <div className="flex items-center justify-between gap-3">
          <span>In giá (税込)</span>
          <Switch
            checked={options.showPrice}
            onChange={(checked) => onOptionsChange({ showPrice: checked })}
          />
        </div>

        <Alert type="info" showIcon message={format.hint} />

        {previewVariant && (
          <div className="flex flex-col gap-2">
            <span className="text-muted text-sm">
              Xem trước (phóng to, chữ tự co để in đủ tên)
            </span>
            <LabelPreview variant={previewVariant} options={options} />
          </div>
        )}

        {tooMany && (
          <Alert
            type="warning"
            showIcon
            message={`Tối đa ${formatNumber(MAX_LABELS_PER_PRINT)} tem mỗi lần in — chia thành nhiều lần.`}
          />
        )}

        <Button
          type="primary"
          size="large"
          icon={<Printer size={18} />}
          disabled={totalLabels === 0 || tooMany}
          loading={printing}
          onClick={onPrint}
        >
          In {formatNumber(totalLabels)} tem
          {sheets > 0 && ` (${formatNumber(sheets)} tờ A4)`}
        </Button>
      </div>
    </Card>
  );
}
