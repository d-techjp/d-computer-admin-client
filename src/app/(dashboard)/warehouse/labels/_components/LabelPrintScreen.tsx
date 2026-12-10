"use client";

import { useState } from "react";
import { App } from "antd";

import { PageHeader } from "@/components/common/PageHeader";
import routes from "@/config/routes";
import { printLabels } from "@/lib/labels/printLabels";

import { LabelPrintPanel } from "./LabelPrintPanel";
import { LabelProductPicker } from "./LabelProductPicker";
import { LabelQueueList } from "./LabelQueueList";
import { useLabelPrintOptions } from "./useLabelPrintOptions";
import { useLabelQueue } from "./useLabelQueue";

/**
 * In tem QR theo SKU. Trái: tìm / quét / lọc danh mục để thêm hàng; phải: cài đặt
 * in + danh sách tem xem trước. QR trên tem chứa đúng SKU nên quét lại tem cũ cũng
 * thêm được để in bù.
 */
export function LabelPrintScreen() {
  const { message } = App.useApp();
  const queue = useLabelQueue();
  const [options, updateOptions] = useLabelPrintOptions();
  const [printing, setPrinting] = useState(false);

  const onPrint = async () => {
    setPrinting(true);
    try {
      await printLabels(queue.lines, options);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Không mở được hộp thoại in",
      );
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="In tem mã sản phẩm"
        description="Tem QR chứa SKU — dán lên hàng để quét ở quầy POS và khi kiểm kho"
        breadcrumb={[
          { label: "Quản lý kho", href: routes.warehouse.index },
          { label: "In tem" },
        ]}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <LabelProductPicker
            lines={queue.lines}
            adding={queue.adding}
            onAddByCode={(code) => queue.addByCode(code, { quiet: true })}
            onAddItems={queue.addStockItems}
            onCopiesChange={queue.setCopies}
            onRemove={queue.remove}
          />
        </div>

        {/* Cột phải: cài đặt in + danh sách tem dạng xem trước */}
        <div className="flex flex-col gap-4">
          <LabelPrintPanel
            options={options}
            onOptionsChange={updateOptions}
            totalLabels={queue.totalLabels}
            printing={printing}
            onPrint={() => void onPrint()}
          />
          <LabelQueueList
            lines={queue.lines}
            options={options}
            totalLabels={queue.totalLabels}
            onCopiesChange={queue.setCopies}
            onRemove={queue.remove}
            onClear={queue.clear}
            onCopiesPreset={queue.applyCopiesPreset}
          />
        </div>
      </div>
    </div>
  );
}
