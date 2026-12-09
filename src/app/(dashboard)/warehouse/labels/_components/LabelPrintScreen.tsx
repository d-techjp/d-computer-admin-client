"use client";

import { useRef, useState } from "react";
import { App, Button, Card, Input, type InputRef, Space } from "antd";
import { ScanLine, Search } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import routes from "@/config/routes";
import { printLabels } from "@/lib/labels/printLabels";
import type { LabelPrintOptions } from "@/types/label";

import { LabelPrintPanel } from "./LabelPrintPanel";
import { LabelQueueTable } from "./LabelQueueTable";
import { useLabelQueue } from "./useLabelQueue";

const DEFAULT_OPTIONS: LabelPrintOptions = {
  format: "roll-50x30",
  showPrice: true,
  startAt: 1,
};

/**
 * In tem QR theo SKU. Ô nhập nhận cả máy quét USB (máy "gõ" mã rồi Enter) lẫn gõ
 * tay; QR trên tem chứa đúng SKU nên quét lại tem cũ cũng thêm được để in bù.
 */
export function LabelPrintScreen() {
  const { message } = App.useApp();
  const queue = useLabelQueue();
  const [code, setCode] = useState("");
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [printing, setPrinting] = useState(false);
  const inputRef = useRef<InputRef>(null);

  const submitCode = async () => {
    if (await queue.addByCode(code)) setCode("");
    // Giữ focus ở ô quét để quét liên tục món tiếp theo
    inputRef.current?.focus();
  };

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

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card
          title="Danh sách tem"
          extra={
            queue.lines.length > 0 && (
              <Button type="text" onClick={queue.clear}>
                Xoá hết
              </Button>
            )
          }
        >
          <div className="flex flex-col gap-4">
            <Space.Compact size="large" className="w-full">
              <Input
                ref={inputRef}
                autoFocus
                allowClear
                prefix={<ScanLine size={18} className="text-muted" />}
                placeholder="Quét mã hoặc gõ SKU rồi nhấn Enter / Tìm"
                value={code}
                disabled={queue.adding}
                onChange={(event) => setCode(event.target.value)}
                onPressEnter={() => void submitCode()}
              />
              <Button
                type="primary"
                icon={<Search size={18} />}
                loading={queue.adding}
                disabled={!code.trim()}
                onClick={() => void submitCode()}
              >
                Tìm
              </Button>
            </Space.Compact>
            <LabelQueueTable
              lines={queue.lines}
              onCopiesChange={queue.setCopies}
              onRemove={queue.remove}
            />
          </div>
        </Card>

        <LabelPrintPanel
          options={options}
          onOptionsChange={(patch) =>
            setOptions((prev) => ({ ...prev, ...patch }))
          }
          previewVariant={queue.lines[0]?.variant}
          totalLabels={queue.totalLabels}
          printing={printing}
          onPrint={() => void onPrint()}
        />
      </div>
    </div>
  );
}
