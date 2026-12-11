"use client";

import { useMemo, useState } from "react";
import { App, Button, Empty, Select, Spin, Tag, Tooltip } from "antd";
import { Lock, X } from "lucide-react";

import { CategoryTreeSingleSelect } from "@/components/common/CategoryTreeSelect";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import { fetchCategoryRefinements, setCategoryRefinements } from "@/lib/api/attributes";
import type { EffectiveRefinement, ProductAttribute } from "@/types/attribute";

import { SortableList } from "./SortableList";

/** Số giá trị xem trước dưới tên thuộc tính */
const PREVIEW_VALUES = 6;

const arrayMove = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

function ValuesPreview({ attribute }: { attribute?: ProductAttribute }) {
  if (!attribute) return null;
  const names = attribute.values.slice(0, PREVIEW_VALUES).map((v) => v.value);
  const more = attribute.values.length - names.length;
  return (
    <div className="text-muted truncate text-xs">
      {names.join(" · ")}
      {more > 0 && ` · +${more}`}
    </div>
  );
}

/**
 * Danh mục nào hiện thuộc tính nào làm bộ lọc. Danh mục con thừa kế bộ lọc của
 * cha (khoá, sửa ở danh mục cha); ở đây chỉ sửa phần RIÊNG của danh mục, kéo thả
 * đổi thứ tự rồi bấm Lưu (gửi nguyên danh sách một lần).
 */
export function CategoryRefinementsPanel({ attributes }: { attributes: ProductAttribute[] }) {
  const { message, modal } = App.useApp();
  const [categoryId, setCategoryId] = useState<string>();
  const [inherited, setInherited] = useState<EffectiveRefinement[]>([]);
  const [own, setOwn] = useState<string[]>([]);
  const [savedOwn, setSavedOwn] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const byId = useMemo(() => new Map(attributes.map((a) => [a.id, a])), [attributes]);
  const taken = new Set([...own, ...inherited.map((r) => r.attribute.id)]);
  const addable = attributes
    .filter((a) => !taken.has(a.id))
    .map((a) => ({ value: a.id, label: `${a.name} (${a.code})` }));
  const dirty = own.join() !== savedOwn.join();

  const apply = (refinements: EffectiveRefinement[]) => {
    const ownIds = refinements.filter((r) => !r.inheritedFrom).map((r) => r.attribute.id);
    setInherited(refinements.filter((r) => r.inheritedFrom));
    setOwn(ownIds);
    setSavedOwn(ownIds);
  };

  const load = async (id: string) => {
    setCategoryId(id);
    setLoading(true);
    try {
      apply(await fetchCategoryRefinements(id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải được bộ lọc");
    } finally {
      setLoading(false);
    }
  };

  // Đổi danh mục khi còn thay đổi chưa lưu thì hỏi trước, tránh mất công kéo thả
  const selectCategory = (id: string) => {
    if (id === categoryId) return;
    if (!dirty) return void load(id);
    modal.confirm({
      title: "Bỏ thay đổi chưa lưu?",
      content: "Bộ lọc của danh mục hiện tại chưa được lưu.",
      okText: "Bỏ thay đổi",
      cancelText: "Ở lại",
      onOk: () => load(id),
    });
  };

  const save = async () => {
    if (!categoryId) return;
    setSaving(true);
    try {
      apply(await setCategoryRefinements(categoryId, own));
      message.success("Đã lưu bộ lọc của danh mục");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được bộ lọc");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-end gap-3">
        <FormItemLayout label="Danh mục" className="w-full max-w-md">
          <CategoryTreeSingleSelect value={categoryId} onChange={selectCategory} />
        </FormItemLayout>
        <div className="flex-1" />
        {categoryId && (
          <>
            <Button disabled={!dirty || saving} onClick={() => setOwn(savedOwn)}>
              Khôi phục
            </Button>
            <Button type="primary" loading={saving} disabled={!dirty} onClick={save}>
              Lưu bộ lọc
            </Button>
          </>
        )}
      </div>
      <p className="text-muted -mt-2 mb-0 text-sm">
        Thứ tự ở đây là thứ tự nhóm lọc trên storefront và màn Build PC. Hãng và khoảng giá luôn
        có sẵn, không cần thêm. Danh mục con thừa kế bộ lọc của danh mục cha.
      </p>

      {!categoryId ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chọn danh mục để cấu hình bộ lọc" />
      ) : loading ? (
        <div className="flex justify-center py-8">
          <Spin />
        </div>
      ) : (
        <div className="space-y-1.5">
          {inherited.map(({ attribute, inheritedFrom }) => (
            <div
              key={attribute.id}
              className="bg-subtle border-line flex items-center gap-2 rounded-md border px-2 py-1.5"
            >
              <Tooltip title="Thừa kế — sửa ở danh mục cha">
                <Lock size={14} className="text-muted m-1 shrink-0" />
              </Tooltip>
              <div className="min-w-0 flex-1">
                <div className="text-fg">{attribute.name}</div>
                <ValuesPreview attribute={attribute} />
              </div>
              <Tag bordered={false}>từ {inheritedFrom?.name}</Tag>
            </div>
          ))}

          {own.length === 0 && inherited.length === 0 && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có bộ lọc" />
          )}

          <SortableList
            items={own}
            getId={(id) => id}
            disabled={saving}
            onReorder={(from, to) => setOwn((prev) => arrayMove(prev, from, to))}
            renderItem={(id) => (
              <>
                <div className="min-w-0 flex-1">
                  <div className="text-fg">{byId.get(id)?.name ?? id}</div>
                  <ValuesPreview attribute={byId.get(id)} />
                </div>
                <Tooltip title="Bỏ khỏi bộ lọc">
                  <Button
                    type="text"
                    size="small"
                    icon={<X size={14} />}
                    onClick={() => setOwn((prev) => prev.filter((item) => item !== id))}
                  />
                </Tooltip>
              </>
            )}
          />

          <Select
            className="mt-2 w-full max-w-md"
            placeholder="+ Thêm thuộc tính làm bộ lọc"
            options={addable}
            value={null}
            showSearch
            optionFilterProp="label"
            onChange={(id: string) => setOwn((prev) => [...prev, id])}
          />
        </div>
      )}
    </section>
  );
}
