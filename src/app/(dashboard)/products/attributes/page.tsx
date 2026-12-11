"use client";

import { useCallback, useEffect, useState } from "react";
import { App, Empty, Tabs } from "antd";

import { PageHeader } from "@/components/common/PageHeader";
import routes from "@/config/routes";
import { deleteAttribute, listAttributes } from "@/lib/api/attributes";
import type { ProductAttribute } from "@/types/attribute";

import { AttributeDetailPanel } from "./_components/AttributeDetailPanel";
import { AttributeFormModal } from "./_components/AttributeFormModal";
import { AttributeListPanel } from "./_components/AttributeListPanel";
import { CategoryRefinementsPanel } from "./_components/CategoryRefinementsPanel";

/** Chiều cao vùng master-detail: hai cột tự cuộn bên trong, nút thao tác luôn trong tầm nhìn */
const PANEL_HEIGHT = "h-[calc(100vh-260px)] min-h-[480px]";

/**
 * Thuộc tính lọc (kiểu refinement của SFCC): định nghĩa một lần, nhiều danh mục
 * dùng chung, sản phẩm chọn giá trị từ danh sách chuẩn thay vì gõ tự do.
 * Tab 1: danh sách thuộc tính (trái) + chi tiết / giá trị (phải).
 * Tab 2: danh mục nào dùng thuộc tính nào làm bộ lọc.
 */
export default function AttributesPage() {
  const { message } = App.useApp();
  const [attributes, setAttributes] = useState<ProductAttribute[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>();
  const [formTarget, setFormTarget] = useState<{ attribute?: ProductAttribute }>();

  const load = useCallback(async () => {
    try {
      setAttributes(await listAttributes());
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải được thuộc tính");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  // Chưa chọn / thuộc tính đang chọn vừa bị xoá thì mở thuộc tính đầu tiên
  const selected = attributes.find((item) => item.id === selectedId) ?? attributes[0];

  const remove = async (attribute: ProductAttribute) => {
    try {
      await deleteAttribute(attribute.id);
      message.success("Đã xoá thuộc tính");
      setSelectedId(undefined);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không xoá được thuộc tính");
    }
  };

  const attributesTab = (
    <div className={`grid gap-4 md:grid-cols-[320px_minmax(0,1fr)] ${PANEL_HEIGHT}`}>
      <AttributeListPanel
        attributes={attributes}
        loading={loading}
        selectedId={selected?.id}
        onSelect={setSelectedId}
        onCreate={() => setFormTarget({})}
      />
      {selected ? (
        <AttributeDetailPanel
          key={selected.id}
          attribute={selected}
          onEdit={() => setFormTarget({ attribute: selected })}
          onDelete={() => void remove(selected)}
          onChanged={load}
        />
      ) : (
        <section className="bg-card border-line shadow-card flex items-center justify-center rounded-lg border">
          <Empty description={loading ? "Đang tải…" : "Chưa có thuộc tính"} />
        </section>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Thuộc tính lọc"
        description="Thuộc tính và giá trị chuẩn dùng làm bộ lọc ở storefront và màn Build PC"
        breadcrumb={[
          { label: "Sản phẩm", href: routes.products.index },
          { label: "Thuộc tính lọc" },
        ]}
      />

      <Tabs
        destroyOnHidden={false}
        items={[
          { key: "attributes", label: "Thuộc tính & giá trị", children: attributesTab },
          {
            key: "refinements",
            label: "Bộ lọc theo danh mục",
            children: <CategoryRefinementsPanel attributes={attributes} />,
          },
        ]}
      />

      <AttributeFormModal
        open={!!formTarget}
        attribute={formTarget?.attribute}
        onClose={() => setFormTarget(undefined)}
        onSaved={() => void load()}
      />
    </div>
  );
}
