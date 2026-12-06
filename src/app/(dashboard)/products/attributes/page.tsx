"use client";

import { useCallback, useEffect, useState } from "react";
import { App, Button, Popconfirm, Space, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ListOrdered, Pencil, Plus, Trash2 } from "lucide-react";

import { DataTable } from "@/components/common/DataTable";
import { PageHeader } from "@/components/common/PageHeader";
import routes from "@/config/routes";
import { deleteAttribute, listAttributes } from "@/lib/api/attributes";
import type { ProductAttribute } from "@/types/attribute";

import { AttributeFormModal } from "./_components/AttributeFormModal";
import { AttributeValuesModal } from "./_components/AttributeValuesModal";
import { CategoryRefinementsPanel } from "./_components/CategoryRefinementsPanel";

/** Số giá trị hiện trong cột trước khi gộp thành "+n" */
const VISIBLE_VALUES = 8;

/**
 * Thuộc tính lọc (kiểu refinement của SFCC): định nghĩa một lần, nhiều danh mục
 * dùng chung, sản phẩm chọn giá trị từ danh sách chuẩn thay vì gõ tự do.
 */
export default function AttributesPage() {
  const { message } = App.useApp();
  const [attributes, setAttributes] = useState<ProductAttribute[]>([]);
  const [loading, setLoading] = useState(true);
  const [formTarget, setFormTarget] = useState<{
    attribute?: ProductAttribute;
  }>();
  const [valuesTargetId, setValuesTargetId] = useState<string>();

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

  const remove = async (attribute: ProductAttribute) => {
    try {
      await deleteAttribute(attribute.id);
      message.success("Đã xoá thuộc tính");
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không xoá được thuộc tính");
    }
  };

  const columns: ColumnsType<ProductAttribute> = [
    {
      title: "Thuộc tính",
      key: "name",
      width: 220,
      render: (_, row) => (
        <div>
          <div className="font-medium">{row.name}</div>
          <div className="text-muted text-xs">{row.code}</div>
        </div>
      ),
    },
    {
      title: "Kiểu",
      key: "multiple",
      width: 120,
      render: (_, row) =>
        row.allowMultiple ? <Tag color="blue">Nhiều giá trị</Tag> : <Tag>Một giá trị</Tag>,
    },
    {
      title: "Giá trị",
      key: "values",
      render: (_, row) => (
        <div className="flex flex-wrap gap-1">
          {row.values.slice(0, VISIBLE_VALUES).map((value) => (
            <Tag key={value.id} bordered={false}>
              {value.value}
            </Tag>
          ))}
          {row.values.length > VISIBLE_VALUES && (
            <Tag bordered={false}>+{row.values.length - VISIBLE_VALUES}</Tag>
          )}
        </div>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 140,
      align: "right",
      render: (_, row) => (
        <Space size={4}>
          <Tooltip title="Sửa giá trị">
            <Button icon={<ListOrdered size={16} />} onClick={() => setValuesTargetId(row.id)} />
          </Tooltip>
          <Tooltip title="Sửa thuộc tính">
            <Button icon={<Pencil size={16} />} onClick={() => setFormTarget({ attribute: row })} />
          </Tooltip>
          <Popconfirm
            title={`Xoá thuộc tính "${row.name}"?`}
            description="Xoá luôn mọi giá trị, bộ lọc ở danh mục và gán trên sản phẩm."
            okText="Xoá"
            okButtonProps={{ danger: true }}
            onConfirm={() => remove(row)}
          >
            <Button danger icon={<Trash2 size={16} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Thuộc tính lọc"
        description="Thuộc tính và giá trị chuẩn dùng để lọc linh kiện ở màn Build PC"
        breadcrumb={[
          { label: "Sản phẩm", href: routes.products.index },
          { label: "Thuộc tính lọc" },
        ]}
        extra={
          <Button type="primary" icon={<Plus size={16} />} onClick={() => setFormTarget({})}>
            Thêm thuộc tính
          </Button>
        }
      />

      <DataTable<ProductAttribute>
        rowKey="id"
        columns={columns}
        dataSource={attributes}
        loading={loading}
        pagination={false}
      />

      <CategoryRefinementsPanel attributes={attributes} />

      <AttributeFormModal
        open={!!formTarget}
        attribute={formTarget?.attribute}
        onClose={() => setFormTarget(undefined)}
        onSaved={() => void load()}
      />
      <AttributeValuesModal
        attribute={attributes.find((item) => item.id === valuesTargetId)}
        onClose={() => setValuesTargetId(undefined)}
        onChanged={load}
      />
    </div>
  );
}
