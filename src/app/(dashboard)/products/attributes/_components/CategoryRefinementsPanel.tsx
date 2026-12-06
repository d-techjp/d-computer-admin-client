"use client";

import { useEffect, useMemo, useState } from "react";
import { App, Button, Empty, Select, Spin, Tag, Tooltip } from "antd";
import { ArrowDown, ArrowUp, X } from "lucide-react";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import { fetchCategoryRefinements, setCategoryRefinements } from "@/lib/api/attributes";
import { loadCatalogOptions } from "@/lib/api/catalog";
import type { EffectiveRefinement, ProductAttribute } from "@/types/attribute";
import type { SelectOption } from "@/types/common";

/**
 * Danh mục nào hiện thuộc tính nào làm bộ lọc. Danh mục con thừa kế bộ lọc của
 * cha (hiện xám, sửa ở danh mục cha); ở đây chỉ sửa phần RIÊNG của danh mục.
 */
export function CategoryRefinementsPanel({ attributes }: { attributes: ProductAttribute[] }) {
  const { message } = App.useApp();
  const [categoryOptions, setCategoryOptions] = useState<SelectOption[]>([]);
  const [categoryId, setCategoryId] = useState<string>();
  const [inherited, setInherited] = useState<EffectiveRefinement[]>([]);
  const [own, setOwn] = useState<string[]>([]);
  const [savedOwn, setSavedOwn] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadCatalogOptions()
      .then(({ categoryOptions: options }) => setCategoryOptions(options))
      .catch(() => setCategoryOptions([]));
  }, []);

  const apply = (refinements: EffectiveRefinement[]) => {
    const ownIds = refinements.filter((r) => !r.inheritedFrom).map((r) => r.attribute.id);
    setInherited(refinements.filter((r) => r.inheritedFrom));
    setOwn(ownIds);
    setSavedOwn(ownIds);
  };

  const selectCategory = async (id: string) => {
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

  const byId = useMemo(() => new Map(attributes.map((a) => [a.id, a])), [attributes]);
  const taken = new Set([...own, ...inherited.map((r) => r.attribute.id)]);
  const addable = attributes
    .filter((a) => !taken.has(a.id))
    .map((a) => ({ value: a.id, label: `${a.name} (${a.code})` }));
  const dirty = own.join() !== savedOwn.join();

  const move = (index: number, offset: -1 | 1) =>
    setOwn((prev) => {
      const next = [...prev];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });

  return (
    <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
      <div>
        <h3 className="text-fg font-semibold">Bộ lọc theo danh mục</h3>
        <p className="text-muted text-sm">
          Thuộc tính làm bộ lọc ở màn chọn linh kiện Build PC, theo thứ tự hiển thị. Hãng luôn có
          sẵn, không cần thêm.
        </p>
      </div>
      <FormItemLayout label="Danh mục" htmlFor="refinement-category">
        <Select
          id="refinement-category"
          showSearch
          optionFilterProp="label"
          placeholder="Chọn danh mục"
          className="w-full max-w-md"
          options={categoryOptions}
          value={categoryId}
          onChange={selectCategory}
        />
      </FormItemLayout>

      {!categoryId ? null : loading ? (
        <Spin />
      ) : (
        <div className="space-y-2">
          {inherited.map(({ attribute, inheritedFrom }) => (
            <div key={attribute.id} className="flex items-center gap-2 opacity-70">
              <span className="flex-1">{attribute.name}</span>
              <Tag bordered={false}>thừa kế từ {inheritedFrom?.name}</Tag>
            </div>
          ))}
          {own.length === 0 && inherited.length === 0 && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có bộ lọc" />
          )}
          {own.map((id, index) => (
            <div key={id} className="flex items-center gap-2">
              <span className="flex-1">{byId.get(id)?.name ?? id}</span>
              <Tooltip title="Lên">
                <Button
                  size="small"
                  icon={<ArrowUp size={14} />}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                />
              </Tooltip>
              <Tooltip title="Xuống">
                <Button
                  size="small"
                  icon={<ArrowDown size={14} />}
                  disabled={index === own.length - 1}
                  onClick={() => move(index, 1)}
                />
              </Tooltip>
              <Tooltip title="Bỏ khỏi bộ lọc">
                <Button
                  size="small"
                  icon={<X size={14} />}
                  onClick={() => setOwn((prev) => prev.filter((item) => item !== id))}
                />
              </Tooltip>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Select
              className="min-w-64"
              placeholder="Thêm thuộc tính làm bộ lọc"
              options={addable}
              value={null}
              showSearch
              optionFilterProp="label"
              onChange={(id: string) => setOwn((prev) => [...prev, id])}
            />
            <div className="flex-1" />
            <Button disabled={!dirty || saving} onClick={() => setOwn(savedOwn)}>
              Khôi phục
            </Button>
            <Button type="primary" loading={saving} disabled={!dirty} onClick={save}>
              Lưu bộ lọc
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
