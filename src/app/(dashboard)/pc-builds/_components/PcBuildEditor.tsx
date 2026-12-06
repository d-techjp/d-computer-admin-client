"use client";

import { useState } from "react";
import { Card, Skeleton } from "antd";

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
  const [previewOpen, setPreviewOpen] = useState(false);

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
            {/* Khách hàng lên đầu, gọn một hàng: đúng thứ tự làm việc tại quầy (hỏi
                khách rồi mới chọn linh kiện), không bị chìm dưới danh sách linh kiện,
                và cột tổng tiền bên phải vẫn thấy nút Lưu / In ngay */}
            <Card title="Khách hàng" size="small">
              <CustomerSection value={editor.form} onChange={editor.updateForm} />
            </Card>

            <Card title="Linh kiện">
              <SlotTable slots={editor.slots} lines={editor.lines} onChange={editor.changeLines} />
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
