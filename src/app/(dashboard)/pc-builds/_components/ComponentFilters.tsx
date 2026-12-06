"use client";

import { Checkbox, Empty } from "antd";

import type { AttributeFacet, FacetOption } from "@/types/pcBuild";

/**
 * Cột bộ lọc bên trái: Hãng + các thuộc tính của danh mục. Số trong ngoặc là số
 * sản phẩm sẽ ra nếu tích thêm (backend đã tính theo quy tắc HOẶC/VÀ).
 */
export function ComponentFilters({
  brands,
  attributes,
  onToggleBrand,
  onToggleValue,
}: {
  brands: FacetOption[];
  attributes: AttributeFacet[];
  onToggleBrand: (id: string) => void;
  onToggleValue: (id: string) => void;
}) {
  if (brands.length === 0 && attributes.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có bộ lọc" />;
  }

  return (
    <div className="space-y-5">
      {brands.length > 0 && (
        <FacetGroup title="Hãng sản xuất" options={brands} onToggle={onToggleBrand} />
      )}
      {attributes.map((facet) => (
        <FacetGroup
          key={facet.id}
          title={facet.name}
          options={facet.values}
          onToggle={onToggleValue}
        />
      ))}
    </div>
  );
}

function FacetGroup({
  title,
  options,
  onToggle,
}: {
  title: string;
  options: FacetOption[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <div className="text-fg mb-2 text-sm font-semibold uppercase">{title}</div>
      <div className="grid grid-cols-1 gap-x-3 gap-y-1.5">
        {options.map((option) => (
          <Checkbox key={option.id} checked={option.selected} onChange={() => onToggle(option.id)}>
            {option.label} <span className="text-muted">({option.count})</span>
          </Checkbox>
        ))}
      </div>
    </div>
  );
}
