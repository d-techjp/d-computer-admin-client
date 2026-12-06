"use client";

import { useRef, useState } from "react";
import { Button, Card, Input, type InputRef, Skeleton, Space } from "antd";
import { ScanLine, Search } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import routes from "@/config/routes";

import { CustomerSection } from "./CustomerSection";
import { InvoicePreviewModal } from "./InvoicePreviewModal";
import { PcBuildSummary } from "./PcBuildSummary";
import { SlotTable } from "./SlotTable";
import { usePcBuildEditor } from "./usePcBuildEditor";

/** Màn soạn / sửa một cấu hình Build PC (`/pc-builds/new`, `/pc-builds/[id]`) */
export function PcBuildEditor({ buildId }: { buildId?: string }) {
  const editor = usePcBuildEditor(buildId);
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const inputRef = useRef<InputRef>(null);

  // Không disable ô quét lúc đang tra: input bị disable sẽ mất focus, máy quét
  // "gõ" mã tiếp theo vào hư không
  const submitCode = async () => {
    if (scanning) return;
    setScanning(true);
    const submitted = code;
    // Chỉ xoá ô nếu chưa có mã mới được gõ/quét vào trong lúc chờ
    if (await editor.addByCode(submitted)) {
      setCode((current) => (current === submitted ? "" : current));
    }
    setScanning(false);
    // Giữ focus ở ô quét để quét liên tục linh kiện tiếp theo
    inputRef.current?.focus();
  };

  const title = editor.build ? `${editor.build.code} · ${editor.build.name}` : "Tạo cấu hình";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={title}
        description="Chọn linh kiện theo nhóm, nhập phí lắp ráp, lưu rồi in 請求書 cho khách"
        breadcrumb={[{ label: "Build PC", href: routes.pcBuilds.index }, { label: title }]}
      />

      {editor.loading ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            <Card title="Linh kiện">
              <div className="flex flex-col gap-4">
                <Space.Compact className="w-full">
                  <Input
                    ref={inputRef}
                    allowClear
                    prefix={<ScanLine size={18} className="text-muted" />}
                    placeholder="Quét mã hoặc gõ SKU rồi nhấn Enter / Tìm — tự vào đúng nhóm"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    onPressEnter={() => void submitCode()}
                  />
                  <Button
                    type="primary"
                    icon={<Search size={16} />}
                    loading={scanning}
                    disabled={!code.trim()}
                    onClick={() => void submitCode()}
                  >
                    Tìm
                  </Button>
                </Space.Compact>
                <SlotTable
                  slots={editor.slots}
                  lines={editor.lines}
                  onChange={editor.changeLines}
                />
              </div>
            </Card>

            <Card title="Khách hàng">
              <CustomerSection value={editor.form} onChange={editor.updateForm} />
            </Card>
          </div>

          <PcBuildSummary editor={editor} onPreview={() => setPreviewOpen(true)} />
        </div>
      )}

      <InvoicePreviewModal
        buildId={editor.build?.id}
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
