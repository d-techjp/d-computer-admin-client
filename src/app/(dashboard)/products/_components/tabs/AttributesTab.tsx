"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { App, Alert, Button, Empty, Select, Skeleton } from "antd";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import routes from "@/config/routes";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { fetchProductAttributes, setProductAttributes } from "@/lib/api/attributes";
import type { EffectiveRefinement, ProductAttributesView } from "@/types/attribute";
import type { Product } from "@/types/product";

/** value id đang chọn, gom theo thuộc tính để mỗi ô Select giữ phần của mình */
type Selection = Record<string, string[]>;

function toSelection(view: ProductAttributesView): Selection {
  const owned = new Set(view.valueIds);
  return Object.fromEntries(
    view.refinements.map(({ attribute }) => [
      attribute.id,
      attribute.values.filter((value) => owned.has(value.id)).map((value) => value.id),
    ]),
  );
}

const sameSelection = (a: Selection, b: Selection) =>
  Object.keys({ ...a, ...b }).every(
    (key) => (a[key] ?? []).slice().sort().join() === (b[key] ?? []).slice().sort().join(),
  );

/**
 * Giá trị thuộc tính lọc của sản phẩm — `PUT /products/{id}/attributes`, lưu
 * độc lập với tab Thông tin chung. Thuộc tính cần khai = bộ lọc của danh mục
 * (gồm phần thừa kế từ danh mục cha); màn chọn linh kiện Build PC lọc theo đây.
 */
export function AttributesTab({ product }: { product: Product }) {
  const { message } = App.useApp();
  const [view, setView] = useState<ProductAttributesView>();
  const [saved, setSaved] = useState<Selection>({});
  const [selection, setSelection] = useState<Selection>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const apply = useCallback((next: ProductAttributesView) => {
    const initial = toSelection(next);
    setView(next);
    setSaved(initial);
    setSelection(initial);
  }, []);

  // Tải lại khi đổi danh mục ở tab Thông tin chung: bộ thuộc tính phải khai đổi theo
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => setLoading(true));
    fetchProductAttributes(product.id)
      .then((next) => !cancelled && apply(next))
      .catch((error: Error) => !cancelled && message.error(error.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [product.id, product.categoryId, apply, message]);

  const dirty = useMemo(() => !sameSelection(saved, selection), [saved, selection]);
  useUnsavedChangesGuard(dirty && !saving);

  const save = async () => {
    setSaving(true);
    try {
      apply(await setProductAttributes(product.id, Object.values(selection).flat()));
      message.success("Đã lưu thuộc tính lọc");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được thuộc tính");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton active />;
  if (!view?.categoryId) {
    return <Empty description="Chọn danh mục ở tab Thông tin chung trước" />;
  }
  if (view.refinements.length === 0) {
    return (
      <Empty
        description={
          <span>
            Danh mục chưa có bộ lọc nào — cấu hình ở trang{" "}
            <Link href={routes.products.attributes}>Thuộc tính lọc</Link>
          </span>
        }
      />
    );
  }

  return (
    <div className="bg-card border-line shadow-card max-w-3xl space-y-4 rounded-lg border p-4">
      <Alert
        type="info"
        showIcon
        message="Chọn đúng giá trị để sản phẩm hiện khi lọc ở màn chọn linh kiện Build PC."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {view.refinements.map((refinement) => (
          <RefinementSelect
            key={refinement.attribute.id}
            refinement={refinement}
            value={selection[refinement.attribute.id] ?? []}
            disabled={saving}
            onChange={(ids) =>
              setSelection((prev) => ({
                ...prev,
                [refinement.attribute.id]: ids,
              }))
            }
          />
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button disabled={!dirty || saving} onClick={() => setSelection(saved)}>
          Khôi phục
        </Button>
        <Button type="primary" loading={saving} disabled={!dirty} onClick={save}>
          Lưu thuộc tính
        </Button>
      </div>
    </div>
  );
}

function RefinementSelect({
  refinement: { attribute, inheritedFrom },
  value,
  disabled,
  onChange,
}: {
  refinement: EffectiveRefinement;
  value: string[];
  disabled: boolean;
  onChange: (ids: string[]) => void;
}) {
  const options = attribute.values.map((item) => ({
    value: item.id,
    label: item.value,
  }));

  return (
    <FormItemLayout
      label={attribute.name}
      htmlFor={`attr-${attribute.id}`}
      helpText={inheritedFrom ? `Bộ lọc thừa kế từ danh mục ${inheritedFrom.name}` : undefined}
    >
      {attribute.allowMultiple ? (
        <Select
          id={`attr-${attribute.id}`}
          mode="multiple"
          allowClear
          value={value}
          options={options}
          disabled={disabled}
          placeholder="Chọn một hoặc nhiều"
          optionFilterProp="label"
          onChange={onChange}
        />
      ) : (
        <Select
          id={`attr-${attribute.id}`}
          allowClear
          showSearch
          value={value[0]}
          options={options}
          disabled={disabled}
          placeholder="Chọn"
          optionFilterProp="label"
          onChange={(id?: string) => onChange(id ? [id] : [])}
        />
      )}
    </FormItemLayout>
  );
}

export default AttributesTab;
